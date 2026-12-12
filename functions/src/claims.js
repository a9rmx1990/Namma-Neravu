import { db, requireUser, getOrThrow, snapData, audit, FieldValue } from './db.js';
import { assertCanClaim, cancelType, HOLDING_CLAIM } from './lib/claims.js';
import { allocate, windowFor, overCap, ALLOCATED } from './lib/staffing.js';
import { AppError, ensure } from './lib/errors.js';
import { notify } from './notify.js';
import { reliabilityWeight } from './lib/reliability.js';

const firstName = (n) => String(n ?? '').trim().split(/\s+/)[0] || 'Volunteer';

const TX = { maxAttempts: 25 }; // many volunteers may apply at once; Firestore retries conflicting transactions
export const postClaimsQuery = (postId) => db.collection('claims').where('postId', '==', postId).where('status', 'in', ['waitlisted', ...ALLOCATED]);
const toDate = (v) => (v == null || v === '' ? null : new Date(v));

/**
 * Write an allocation result (D-019) inside a transaction: promotions, waitlist positions, and the post's
 * headcount recomputed from the claims themselves. `skipId` = a claim this transaction is creating.
 */
export function writeAllocation(tx, post, claims, now, skipId) {
  const r = allocate(post, claims);
  for (const id of r.promote) if (id !== skipId) tx.update(db.doc(`claims/${id}`), { status: 'booked', ...r.windows[id], queuePosition: FieldValue.delete(), promotedAt: now });
  r.waitlist.forEach((id, i) => id !== skipId && tx.update(db.doc(`claims/${id}`), { queuePosition: i + 1 }));
  const open = ['published', 'full'].includes(post.status);
  tx.update(db.doc(`posts/${post.id}`), { slotsTaken: r.allocated, ...(open ? { status: r.gaps.length ? 'published' : 'full' } : {}) });
  return r;
}

/** Tell volunteers promoted from the waitlist (after the transaction commits). */
export async function notifyPromoted(promoted, now) {
  for (const c of promoted) await notify(c.uid, 'promoted', { postId: c.postId, type: c.type, area: c.area, title: c.title }, now);
}

/**
 * Apply for an activity. FIFO: a server sequence number from the post's counter, serialized by the transaction.
 * Allocated (`booked`) while the headcount cap and coverage allow, else `waitlisted` with a queue position.
 * Shift posts take `availableFrom`/`availableTo` (ISO); the volunteer is allocated the whole slots inside it.
 */
export async function claimSlot({ postId, availableFrom, availableTo }, ctx) {
  const from = toDate(availableFrom);
  const to = toDate(availableTo);
  ensure((from == null) === (to == null) && !Number.isNaN(+from) && !Number.isNaN(+to), 'INVALID_INPUT', { fields: ['availability'] });
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['volunteer'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    const window = windowFor(post, from, to);
    ensure(window, 'INVALID_INPUT', { fields: ['availability'] });
    const active = await tx.get(db.collection('claims').where('uid', '==', ctx.uid).where('status', 'in', HOLDING_CLAIM));
    const others = (await tx.get(postClaimsQuery(postId))).docs.map(snapData);
    const req = post.requestId ? snapData(await tx.get(db.doc(`requests/${post.requestId}`))) : null;
    const events = (user.reliability?.events ?? []).map((e) => ({ ...e, at: e.at.toDate ? e.at.toDate() : e.at }));
    assertCanClaim({ post, window, activeClaims: active.docs.map(snapData), weight: reliabilityWeight(events, ctx.now), now: ctx.now });

    const ref = db.collection('claims').doc();
    const seq = (post.appSeq ?? 0) + 1;
    const r = writeAllocation(tx, post, [...others, { id: ref.id, seq, status: 'waitlisted', ...window }], ctx.now, ref.id);
    const status = r.promote.includes(ref.id) ? 'booked' : 'waitlisted';
    const queuePosition = status === 'waitlisted' ? r.waitlist.indexOf(ref.id) + 1 : null;
    const hours = r.windows[ref.id] ?? window; // allocated: only the hours still short (D-021)
    tx.set(ref, {
      postId, ngoId: post.ngoId, uid: ctx.uid, volunteerName: firstName(user.displayName), status, seq,
      ...(queuePosition ? { queuePosition } : {}), bookedAt: ctx.now, startAt: hours.startAt, endAt: hours.endAt,
      area: post.area, type: post.type, title: post.title,
    });
    tx.update(db.doc(`posts/${postId}`), { appSeq: seq });
    if (status === 'booked' && req?.status === 'posted') {
      tx.update(db.doc(`requests/${req.id}`), { status: 'volunteers_found', updatedAt: ctx.now });
      audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: req.id, ngoId: post.ngoId, meta: { to: 'volunteers_found' } }, ctx.now);
    }
    audit(tx, status === 'booked' ? 'claim_booked' : 'claim_waitlisted', { actorUid: ctx.uid, subjectId: ref.id, ngoId: post.ngoId, meta: { postId, seq } }, ctx.now);
    return { claimId: ref.id, status, seq, queuePosition };
  }, TX);
}

/** Cancel a booked or waitlisted claim; a freed place goes to the earliest waitlisted volunteer who fits (D-019). */
export async function cancelClaim({ claimId }, ctx) {
  const { result, promoted } = await db.runTransaction(async (tx) => {
    await requireUser(ctx, null, tx);
    const claim = await getOrThrow(`claims/${claimId}`, 'CLAIM_NOT_FOUND', tx);
    ensure(claim.uid === ctx.uid, 'CLAIM_NOT_FOUND');
    ensure(['booked', 'waitlisted'].includes(claim.status), 'INVALID_TRANSITION');
    const post = await getOrThrow(`posts/${claim.postId}`, 'POST_NOT_FOUND', tx);
    const others = (await tx.get(postClaimsQuery(post.id))).docs.map(snapData).filter((c) => c.id !== claimId);
    const type = claim.status === 'waitlisted' ? 'free' : cancelType(post.startAt, ctx.now); // leaving a waitlist is never penalised
    tx.update(db.doc(`claims/${claimId}`), { status: 'cancelled', cancelType: type, queuePosition: FieldValue.delete() });
    const r = writeAllocation(tx, post, others, ctx.now);
    if (type === 'late') tx.update(db.doc(`users/${ctx.uid}`), { 'reliability.events': FieldValue.arrayUnion({ type: 'late_cancel', at: ctx.now }) });
    audit(tx, 'claim_cancelled', { actorUid: ctx.uid, subjectId: claimId, ngoId: claim.ngoId, meta: { cancelType: type, promoted: r.promote.length } }, ctx.now);
    return { result: { cancelType: type, promoted: r.promote.length }, promoted: others.filter((c) => r.promote.includes(c.id)) };
  }, TX);
  await notifyPromoted(promoted, ctx.now);
  return result;
}

/**
 * NGO staff explicitly change the requested headcount (never silent). Can't leave any hour with more allocated
 * volunteers than it needs, go below 2 (S2) or below the per-slot need; a raise promotes waitlisted volunteers in FIFO order.
 */
export async function updateCapacity({ postId, slots }, ctx) {
  const { result, promoted } = await db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['published', 'full'].includes(post.status), 'INVALID_TRANSITION');
    const claims = (await tx.get(postClaimsQuery(postId))).docs.map(snapData);
    const perSlot = post.staffing?.mode === 'shifts' ? post.staffing.perSlot : 2;
    if (!Number.isInteger(slots) || slots < Math.max(2, perSlot) || slots > 200 || overCap({ ...post, slots }, claims)) throw new AppError('INVALID_INPUT', { fields: ['slots'] });
    tx.update(db.doc(`posts/${postId}`), { slots, updatedAt: ctx.now });
    const r = writeAllocation(tx, { ...post, slots }, claims, ctx.now);
    audit(tx, 'capacity_changed', { actorUid: ctx.uid, subjectId: postId, ngoId: post.ngoId, meta: { from: post.slots, to: slots, promoted: r.promote.length } }, ctx.now);
    return { result: { slots, promoted: r.promote.length, gaps: r.gaps.length }, promoted: claims.filter((c) => r.promote.includes(c.id)) };
  }, TX);
  await notifyPromoted(promoted, ctx.now);
  return result;
}
