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
  ensure(Array.isArray(outcomes), 'INVALID_INPUT', { fields: ['outcomes'] }); // empty = everyone was confirmed one by one: just close
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['published', 'full'].includes(post.status), 'INVALID_TRANSITION'); // already closed or cancelled
    // Concurrency: someone may have booked, checked in or cancelled since the NGO's list loaded. Re-read the open
    // claims in this transaction; if they differ from the outcomes, reject so nobody is left un-confirmed on a closed post.
    // The activity is over after this: anyone still waitlisted is released (no penalty).
    const waiting = await tx.get(db.collection('claims').where('postId', '==', postId).where('status', '==', 'waitlisted'));
    const openSnap = await tx.get(db.collection('claims').where('postId', '==', postId).where('status', 'in', ABSENT_FROM));
    const asked = new Set(outcomes.map((o) => o.claimId));
    ensure(openSnap.size === asked.size && openSnap.docs.every((d) => asked.has(d.id)), 'ATTENDANCE_CHANGED');
    const claims = openSnap.docs.map(snapData).sort((a, b) => outcomes.findIndex((o) => o.claimId === a.id) - outcomes.findIndex((o) => o.claimId === b.id));
    const updates = claims.map((claim, i) => {
      ensure(claim.postId === postId, 'CLAIM_NOT_FOUND');
      return { claim, change: outcomeChange(claim, outcomes[i].outcome, ctx) };
    });

    await writeOutcomes(tx, post, updates, ctx);
    const confirmed = updates.filter((u) => u.change.status === 'confirmed').length;
    tx.update(db.doc(`posts/${postId}`), { status: 'closed', updatedAt: ctx.now });
    waiting.forEach((d) => tx.update(d.ref, { status: 'cancelled', cancelType: 'free', queuePosition: FieldValue.delete() }));
    return { confirmed, noShows: updates.length - confirmed };
  });
}

/** The claim update for an outcome; `decidedAt` lets the volunteer's app show the result once (live popup). */
function outcomeChange(claim, outcome, ctx) {
  if (outcome === 'helped' && HELPED_FROM.includes(claim.status)) {
    return { status: 'confirmed', hours: hoursFor(claim, claim), confirmedAt: ctx.now, confirmedBy: ctx.uid, decidedAt: ctx.now };
  }
  if (outcome === 'absent' && ABSENT_FROM.includes(claim.status)) return { status: 'no_show', decidedAt: ctx.now };
  throw new AppError('INVALID_TRANSITION', { claimId: claim.id });
}

/**
 * Write outcomes inside a transaction (after all reads it needs, which it does itself first): passports recomputed
 * server-side from confirmed claims (S8), no-shows recorded privately (S12), audit entries, and the linked request
 * marked done once anyone helped.
 */
async function writeOutcomes(tx, post, updates, ctx) {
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
  if (req && confirmed > 0 && req.status !== 'done') {
    tx.update(db.doc(`requests/${req.id}`), { status: 'done', updatedAt: ctx.now });
    audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: req.id, ngoId: post.ngoId, meta: { to: 'done' } }, ctx.now);
  }
}

/**
 * Confirm one volunteer right after they check out (the NGO's live popup). Same rules and effects as
 * confirmAttendance for that claim, but the activity stays open for the others.
 */
export async function confirmClaim({ claimId, outcome }, ctx) {
  ensure(['helped', 'absent'].includes(outcome), 'INVALID_INPUT', { fields: ['outcome'] });
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const claim = await getOrThrow(`claims/${claimId}`, 'CLAIM_NOT_FOUND', tx);
    const post = await getOrThrow(`posts/${claim.postId}`, 'POST_NOT_FOUND', tx);
    ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['published', 'full'].includes(post.status), 'INVALID_TRANSITION');
    const update = { claim, change: outcomeChange(claim, outcome, ctx) };
    await writeOutcomes(tx, post, [update], ctx);
    return { status: update.change.status, hours: update.change.hours ?? 0 };
  });
}
