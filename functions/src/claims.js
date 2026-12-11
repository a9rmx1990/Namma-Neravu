import { db, requireUser, getOrThrow, snapData, audit, FieldValue } from './db.js';
import { ensure } from './lib/errors.js';
import { assertCanClaim, cancelType, ACTIVE_CLAIM } from './lib/claims.js';
import { reliabilityWeight } from './lib/reliability.js';

const firstName = (n) => String(n ?? '').trim().split(/\s+/)[0] || 'Volunteer';

/** One-tap claim, atomic: re-reads slotsTaken inside a transaction so the last slot goes to one person. */
export async function claimSlot({ postId }, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['volunteer'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    const active = await tx.get(db.collection('claims').where('uid', '==', ctx.uid).where('status', 'in', ACTIVE_CLAIM));
    const req = post.requestId ? snapData(await tx.get(db.doc(`requests/${post.requestId}`))) : null;
    const events = (user.reliability?.events ?? []).map((e) => ({ ...e, at: e.at.toDate ? e.at.toDate() : e.at }));
    assertCanClaim({ post, activeClaims: active.docs.map(snapData), weight: reliabilityWeight(events, ctx.now), now: ctx.now });

    const ref = db.collection('claims').doc();
    tx.set(ref, {
      postId, ngoId: post.ngoId, uid: ctx.uid, volunteerName: firstName(user.displayName), status: 'booked',
      bookedAt: ctx.now, startAt: post.startAt, endAt: post.endAt, area: post.area, type: post.type, title: post.title,
    });
    const slotsTaken = post.slotsTaken + 1;
    tx.update(db.doc(`posts/${postId}`), { slotsTaken, ...(slotsTaken >= post.slots ? { status: 'full' } : {}) });
    if (req?.status === 'posted') {
      tx.update(db.doc(`requests/${req.id}`), { status: 'volunteers_found', updatedAt: ctx.now });
      audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: req.id, ngoId: post.ngoId, meta: { to: 'volunteers_found' } }, ctx.now);
    }
    audit(tx, 'claim_booked', { actorUid: ctx.uid, subjectId: ref.id, ngoId: post.ngoId, meta: { postId } }, ctx.now);
    return { claimId: ref.id };
  });
}

/** Cancel a booked claim: free ≥ 3 h before start, late otherwise (private reliability event). */
export async function cancelClaim({ claimId }, ctx) {
  return db.runTransaction(async (tx) => {
    await requireUser(ctx, null, tx);
    const claim = await getOrThrow(`claims/${claimId}`, 'CLAIM_NOT_FOUND', tx);
    ensure(claim.uid === ctx.uid, 'CLAIM_NOT_FOUND');
    ensure(claim.status === 'booked', 'INVALID_TRANSITION');
    const post = await getOrThrow(`posts/${claim.postId}`, 'POST_NOT_FOUND', tx);
    const type = cancelType(post.startAt, ctx.now);
    tx.update(db.doc(`claims/${claimId}`), { status: 'cancelled', cancelType: type });
    tx.update(db.doc(`posts/${post.id}`), { slotsTaken: FieldValue.increment(-1), ...(post.status === 'full' ? { status: 'published' } : {}) });
    if (type === 'late') tx.update(db.doc(`users/${ctx.uid}`), { 'reliability.events': FieldValue.arrayUnion({ type: 'late_cancel', at: ctx.now }) });
    audit(tx, 'claim_cancelled', { actorUid: ctx.uid, subjectId: claimId, ngoId: claim.ngoId, meta: { cancelType: type } }, ctx.now);
    return { cancelType: type };
  });
}
