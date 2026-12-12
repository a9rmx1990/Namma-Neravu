import { geohashForLocation } from 'geofire-common';
import { db, requireUser, getOrThrow, snapData, audit, FieldValue } from './db.js';
import { AREAS } from './lib/areas.js';
import { AppError, ensure } from './lib/errors.js';
import { validatePost, missingForPublish, SAFETY_ITEMS, SKILLS, LANGUAGES } from './lib/validation.js';
import { validateStaffing, rescheduleClaims, overCap } from './lib/staffing.js';
import { isPosterPath } from './lib/poster.js';
import { postClaimsQuery, writeAllocation, notifyPromoted } from './claims.js';
import { notify } from './notify.js';

const pickText = (t) => ({ en: String(t?.en ?? '').trim(), ...(t?.kn ? { kn: String(t.kn).trim() } : {}) });

/** Post fields an NGO controls, normalized. Shared by createPost and updatePost so both store the same shape. */
function postFields(data) {
  const area = AREAS[data.area];
  return {
    type: data.type, title: pickText(data.title), description: pickText(data.description),
    audience: data.audience, staffPresent: data.staffPresent === true, venueType: data.venueType,
    venueName: data.venueName.trim(), address: data.address.trim(), area: data.area,
    lat: area.lat, lng: area.lng, geohash: geohashForLocation([area.lat, area.lng], 9), geoApprox: true,
    startAt: new Date(data.startAt), endAt: new Date(data.endAt), slots: data.slots,
    staffing: data.staffing?.mode === 'shifts' ? { mode: 'shifts', perSlot: data.staffing.perSlot } : { mode: 'full' },
    skills: (data.skills ?? []).filter((s) => SKILLS.includes(s)),
    languages: (data.languages ?? ['en']).filter((l) => LANGUAGES.includes(l)),
    partnerBloodCentre: data.partnerBloodCentre?.trim() || null,
    safetyChecklist: (data.safetyChecklist ?? []).filter((s) => SAFETY_ITEMS.includes(s)),
    posterPath: data.posterPath ?? null, // checked by checkPoster
  };
}

/** A post may link only art that generatePoster saved for its own NGO (D-034). */
const checkPoster = (path, ngoId) => ensure(path == null || isPosterPath(path, ngoId), 'INVALID_INPUT', { fields: ['posterPath'] });

/** S1–S4 + field checks; returns the invariant codes that only block publishing. Throws on bad fields or contact details. */
function checkPost(data, ngo) {
  const { fieldErrors, invariantErrors } = validatePost(data, ngo);
  fieldErrors.push(...validateStaffing(data.staffing, data.slots));
  if (fieldErrors.length) throw new AppError('INVALID_INPUT', { fields: fieldErrors });
  if (invariantErrors.includes('CONTACT_DETAILS_NOT_ALLOWED')) throw new AppError('CONTACT_DETAILS_NOT_ALLOWED');
  return invariantErrors;
}

/**
 * Create a post. Enforces S1–S4; with `saveAsDraft` an invariant failure saves a draft instead.
 * shortcut: geocodes to the area centroid (geoApprox: true); add Nominatim lookup when real venues matter.
 */
export async function createPost(data, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const ngo = user.ngoId ? snapData(await tx.get(db.doc(`ngos/${user.ngoId}`))) : null;
    const req = data.requestId ? await getOrThrow(`requests/${data.requestId}`, 'REQUEST_NOT_FOUND', tx) : null;
    const invariantErrors = checkPost(data, ngo);
    checkPoster(data.posterPath, user.ngoId);
    if (invariantErrors.length && !data.saveAsDraft) throw new AppError(invariantErrors[0]);
    const missing = missingForPublish(data); // D-035: every field before publishing
    if (missing.length && !data.saveAsDraft) throw new AppError('INVALID_INPUT', { fields: missing });
    if (req) ensure(req.ngoId === user.ngoId && req.status === 'received', 'INVALID_TRANSITION');

    const status = invariantErrors.length || missing.length ? 'draft' : 'published';
    const ref = db.collection('posts').doc();
    tx.set(ref, {
      ...postFields(data), ngoId: user.ngoId, ngoName: ngo?.name ?? '', slotsTaken: 0, appSeq: 0,
      requestId: req && status === 'published' ? data.requestId : null,
      status, createdBy: ctx.uid, createdAt: ctx.now, updatedAt: ctx.now, sample: false,
    });
    if (req && status === 'published') {
      tx.update(db.doc(`requests/${data.requestId}`), { status: 'posted', postId: ref.id, updatedAt: ctx.now });
      audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: data.requestId, ngoId: user.ngoId, meta: { to: 'posted' } }, ctx.now);
    }
    if (status === 'published') audit(tx, 'post_published', { actorUid: ctx.uid, subjectId: ref.id, ngoId: user.ngoId }, ctx.now);
    return { postId: ref.id, status, blockedBy: invariantErrors };
  });
}

const EDITABLE = ['type', 'title', 'description', 'audience', 'staffPresent', 'venueType', 'venueName', 'address', 'area',
  'startAt', 'endAt', 'slots', 'staffing', 'skills', 'languages', 'partnerBloodCentre', 'safetyChecklist', 'posterPath'];

/**
 * Edit a post (T5). Same NGO, allowed fields only, before the activity starts. The merged post is re-validated (S1–S4);
 * a published post must stay valid, a draft may stay a draft (`saveAsDraft`) or publish. No hour may end up with more
 * allocated volunteers than it needs. A schedule or staffing change moves the claims' windows and re-runs allocate() in the
 * same transaction (D-019: hard headcount cap, FIFO); booked volunteers are told about the new time.
 */
export async function updatePost({ postId, changes = {}, saveAsDraft = false }, ctx) {
  const bad = Object.keys(changes).filter((k) => !EDITABLE.includes(k));
  if (bad.length) throw new AppError('INVALID_INPUT', { fields: bad });
  const out = await db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['draft', 'published', 'full'].includes(post.status) && ctx.now < post.startAt, 'INVALID_TRANSITION');
    const ngo = snapData(await tx.get(db.doc(`ngos/${user.ngoId}`)));
    const claims = (await tx.get(postClaimsQuery(postId))).docs.map(snapData);

    const merged = { ...post, ...changes };
    const invariantErrors = checkPost(merged, ngo);
    checkPoster(merged.posterPath, post.ngoId);
    const isDraft = post.status === 'draft';
    if (invariantErrors.length && !(isDraft && saveAsDraft)) throw new AppError(invariantErrors[0]);
    // D-035 on publishing a draft. shortcut: edits to already-published posts aren't held to it server-side (the form is),
    // because seed/demo posts predate the rule; enforce here too once seed posts carry every field.
    const missing = missingForPublish(merged);
    if (isDraft && !saveAsDraft && missing.length) throw new AppError('INVALID_INPUT', { fields: missing });

    const next = { ...post, ...postFields(merged) };
    const timeChanged = +next.startAt !== +post.startAt || +next.endAt !== +post.endAt
      || next.staffing.mode !== post.staffing?.mode || next.staffing.perSlot !== post.staffing?.perSlot;
    const status = isDraft ? (saveAsDraft || invariantErrors.length || missing.length ? 'draft' : 'published') : post.status;
    tx.update(db.doc(`posts/${postId}`), { ...postFields(merged), status, updatedAt: ctx.now });

    // Claims copy the post's time, area, type and title (reminders and check-in read them), so keep them in step.
    const moves = timeChanged ? rescheduleClaims(post, next, claims) : claims.map(({ id, startAt, endAt }) => ({ id, startAt, endAt }));
    const dropped = claims.filter((c) => moves.find((m) => m.id === c.id).drop);
    const kept = claims.filter((c) => !dropped.includes(c)).map((c) => ({ ...c, ...moves.find((m) => m.id === c.id) }));
    if (overCap(next, kept)) throw new AppError('INVALID_INPUT', { fields: [next.staffing.mode === 'shifts' ? 'staffing' : 'slots'] });
    for (const c of dropped) tx.update(db.doc(`claims/${c.id}`), { status: 'cancelled', cancelType: 'free', queuePosition: FieldValue.delete() });
    for (const c of kept) tx.update(db.doc(`claims/${c.id}`), { startAt: c.startAt, endAt: c.endAt, area: next.area, type: next.type, title: next.title });
    const r = isDraft ? { promote: [], gaps: [] } : writeAllocation(tx, next, kept, ctx.now);

    if (status === 'published' && isDraft) audit(tx, 'post_published', { actorUid: ctx.uid, subjectId: postId, ngoId: post.ngoId }, ctx.now);
    audit(tx, 'post_updated', { actorUid: ctx.uid, subjectId: postId, ngoId: post.ngoId, meta: { fields: Object.keys(changes), timeChanged, dropped: dropped.length, promoted: r.promote.length } }, ctx.now);
    return {
      result: { status: isDraft ? status : (r.gaps.length ? 'published' : 'full'), promoted: r.promote.length, dropped: dropped.length, gaps: r.gaps.length },
      next, timeChanged, dropped, promoted: kept.filter((c) => r.promote.includes(c.id)), stay: kept.filter((c) => !r.promote.includes(c.id)),
    };
  });
  const p = { postId, type: out.next.type, area: out.next.area, title: out.next.title, startAt: out.next.startAt };
  if (out.timeChanged) for (const c of out.stay) await notify(c.uid, 'postRescheduled', p, ctx.now);
  for (const c of out.dropped) await notify(c.uid, 'scheduleDropped', p, ctx.now);
  await notifyPromoted(out.promoted, ctx.now);
  return out.result;
}

/**
 * Cancel posts inside a transaction (cancelPost, NGO suspension): booked and waitlisted volunteers are released without
 * penalty; linked requests → closed. Reads every post's open claims before writing (Firestore: reads before writes).
 * Returns what to notify after commit.
 */
export async function cancelPostsTx(tx, posts, actorUid, now, reason = 'ngo') {
  const claimSnaps = await Promise.all(posts.map((p) => tx.get(db.collection('claims').where('postId', '==', p.id).where('status', 'in', ['booked', 'waitlisted']))));
  const out = [];
  posts.forEach((post, i) => {
    const claims = claimSnaps[i];
    claims.forEach((c) => tx.update(c.ref, { status: 'cancelled', cancelType: 'free', queuePosition: FieldValue.delete() }));
    tx.update(db.doc(`posts/${post.id}`), { status: 'cancelled', slotsTaken: 0, updatedAt: now });
    if (post.requestId) tx.update(db.doc(`requests/${post.requestId}`), { status: 'closed', updatedAt: now });
    audit(tx, 'post_cancelled', { actorUid, subjectId: post.id, ngoId: post.ngoId, meta: { released: claims.size, reason } }, now);
    for (const c of claims.docs) out.push({ uid: c.data().uid, params: { postId: post.id, type: post.type, area: post.area, title: post.title, startAt: post.startAt } });
  });
  return out;
}

/** Tell each released volunteer (after the transaction commits). */
export async function notifyCancelled(released, now) {
  for (const { uid, params } of released) await notify(uid, 'postCancelled', params, now);
}

/** Cancel a post: booked and waitlisted volunteers are released without penalty and told; linked request → closed. */
export async function cancelPost({ postId }, ctx) {
  const released = await db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['draft', 'published', 'full'].includes(post.status), 'INVALID_TRANSITION');
    return cancelPostsTx(tx, [post], ctx.uid, ctx.now);
  });
  await notifyCancelled(released, ctx.now);
  return { status: 'cancelled' };
}
