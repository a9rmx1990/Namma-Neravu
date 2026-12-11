import { geohashForLocation } from 'geofire-common';
import { db, requireUser, getOrThrow, snapData, audit } from './db.js';
import { AREAS } from './lib/areas.js';
import { AppError, ensure } from './lib/errors.js';
import { validatePost, SAFETY_ITEMS, SKILLS, LANGUAGES } from './lib/validation.js';

const pickText = (t) => ({ en: String(t?.en ?? '').trim(), ...(t?.kn ? { kn: String(t.kn).trim() } : {}) });

/**
 * Create a post. Enforces S1–S4; with `saveAsDraft` an invariant failure saves a draft instead.
 * shortcut: geocodes to the area centroid (geoApprox: true); add Nominatim lookup when real venues matter.
 */
export async function createPost(data, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const ngo = user.ngoId ? snapData(await tx.get(db.doc(`ngos/${user.ngoId}`))) : null;
    const req = data.requestId ? await getOrThrow(`requests/${data.requestId}`, 'REQUEST_NOT_FOUND', tx) : null;
    const { fieldErrors, invariantErrors } = validatePost(data, ngo);
    if (fieldErrors.length) throw new AppError('INVALID_INPUT', { fields: fieldErrors });
    const hard = invariantErrors.filter((c) => c === 'CONTACT_DETAILS_NOT_ALLOWED');
    if (hard.length || (invariantErrors.length && !data.saveAsDraft)) throw new AppError(invariantErrors[0]);
    if (req) ensure(req.ngoId === user.ngoId && req.status === 'received', 'INVALID_TRANSITION');

    const status = invariantErrors.length ? 'draft' : 'published';
    const area = AREAS[data.area];
    const ref = db.collection('posts').doc();
    tx.set(ref, {
      ngoId: user.ngoId, ngoName: ngo?.name ?? '', type: data.type, title: pickText(data.title), description: pickText(data.description),
      audience: data.audience, staffPresent: data.staffPresent === true, venueType: data.venueType,
      venueName: data.venueName.trim(), address: data.address.trim(), area: data.area,
      lat: area.lat, lng: area.lng, geohash: geohashForLocation([area.lat, area.lng], 9), geoApprox: true,
      startAt: new Date(data.startAt), endAt: new Date(data.endAt), slots: data.slots, slotsTaken: 0,
      skills: (data.skills ?? []).filter((s) => SKILLS.includes(s)),
      languages: (data.languages ?? ['en']).filter((l) => LANGUAGES.includes(l)),
      partnerBloodCentre: data.partnerBloodCentre?.trim() || null,
      safetyChecklist: (data.safetyChecklist ?? []).filter((s) => SAFETY_ITEMS.includes(s)),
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

/** Cancel a post: booked volunteers' claims are cancelled without penalty; linked request → closed. */
export async function cancelPost({ postId }, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['draft', 'published', 'full'].includes(post.status), 'INVALID_TRANSITION');
    const claims = await tx.get(db.collection('claims').where('postId', '==', postId).where('status', '==', 'booked'));
    claims.forEach((c) => tx.update(c.ref, { status: 'cancelled', cancelType: 'free' }));
    tx.update(db.doc(`posts/${postId}`), { status: 'cancelled', updatedAt: ctx.now });
    if (post.requestId) tx.update(db.doc(`requests/${post.requestId}`), { status: 'closed', updatedAt: ctx.now });
    return { status: 'cancelled' };
  });
}
