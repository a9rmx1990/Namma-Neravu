import { db, requireUser, getOrThrow, snapData, audit, FieldValue } from './db.js';
import { AppError, ensure } from './lib/errors.js';
import { hoursFor } from './lib/claims.js';
import { computePassport } from './lib/passport.js';

const HELPED_FROM = ['checked_in', 'checked_out'];
const ABSENT_FROM = ['booked', 'checked_in', 'checked_out'];

/**
 * NGO marks who helped. Sets capped hours (S8), recomputes passports server-side,
 * closes the post and marks the linked request done if anyone helped.
 */
export async function confirmAttendance({ postId, outcomes }, ctx) {
  ensure(Array.isArray(outcomes) && outcomes.length > 0, 'INVALID_INPUT', { fields: ['outcomes'] });
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    const claims = await Promise.all(outcomes.map((o) => getOrThrow(`claims/${o.claimId}`, 'CLAIM_NOT_FOUND', tx)));
    const updates = claims.map((claim, i) => {
      const outcome = outcomes[i].outcome;
      ensure(claim.postId === postId, 'CLAIM_NOT_FOUND');
      if (outcome === 'helped' && HELPED_FROM.includes(claim.status)) {
        return { claim, change: { status: 'confirmed', hours: hoursFor(claim, post), confirmedAt: ctx.now, confirmedBy: ctx.uid } };
      }
      if (outcome === 'absent' && ABSENT_FROM.includes(claim.status)) return { claim, change: { status: 'no_show' } };
      throw new AppError('INVALID_TRANSITION', { claimId: claim.id });
    });

    // Passports: each volunteer's other confirmed claims + this batch's results.
    const uids = [...new Set(updates.map((u) => u.claim.uid))];
    const history = await Promise.all(uids.map((uid) => tx.get(db.collection('claims').where('uid', '==', uid).where('status', '==', 'confirmed'))));
    const req = post.requestId ? snapData(await tx.get(db.doc(`requests/${post.requestId}`))) : null;

    const changed = new Map(updates.map((u) => [u.claim.id, { ...u.claim, ...u.change }]));
    uids.forEach((uid, i) => {
      const all = history[i].docs.map(snapData).filter((c) => !changed.has(c.id));
      const mine = [...all, ...[...changed.values()].filter((c) => c.uid === uid)];
      tx.update(db.doc(`users/${uid}`), { passport: computePassport(mine, ctx.now) });
    });
    for (const { claim, change } of updates) {
      tx.update(db.doc(`claims/${claim.id}`), change);
      if (change.status === 'no_show') tx.update(db.doc(`users/${claim.uid}`), { 'reliability.events': FieldValue.arrayUnion({ type: 'no_show', at: ctx.now }) });
      audit(tx, 'attendance_confirmed', { actorUid: ctx.uid, subjectId: claim.id, ngoId: post.ngoId, meta: { outcome: change.status } }, ctx.now);
    }
    const confirmed = updates.filter((u) => u.change.status === 'confirmed').length;
    tx.update(db.doc(`posts/${postId}`), { status: 'closed', updatedAt: ctx.now });
    if (req && confirmed > 0 && req.status !== 'done') {
      tx.update(db.doc(`requests/${req.id}`), { status: 'done', updatedAt: ctx.now });
      audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: req.id, ngoId: post.ngoId, meta: { to: 'done' } }, ctx.now);
    }
    return { confirmed, noShows: updates.length - confirmed };
  });
}
