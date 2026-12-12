import { db, requireUser, getOrThrow, snapData, audit } from './db.js';
import { AppError, ensure } from './lib/errors.js';
import { signCheckinToken, verifyCheckinToken, manualCode, inCheckinWindow } from './lib/tokens.js';

/**
 * Demo-only switch (D-018): check-in opens any time before the end. Needs BOTH the Functions emulator
 * (FUNCTIONS_EMULATOR, set by firebase-tools) and DEMO_ANYTIME_CHECKIN=true in functions/.env.local. Never in production.
 */
export const demoAnytimeCheckin = () => process.env.FUNCTIONS_EMULATOR === 'true' && process.env.DEMO_ANYTIME_CHECKIN === 'true';

function secret() {
  const s = process.env.CHECKIN_SECRET;
  if (!s) throw new Error('CHECKIN_SECRET is not configured');
  return s;
}

/** NGO staff get a signed QR token + manual code for their post. */
export async function issueCheckinToken({ postId }, ctx) {
  const user = await requireUser(ctx, ['ngo_staff']);
  const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND');
  ensure(post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
  ensure(['published', 'full'].includes(post.status), 'POST_NOT_OPEN');
  const token = signCheckinToken({ postId, startAt: post.startAt, endAt: post.endAt }, secret());
  return { url: `/checkin?t=${encodeURIComponent(token)}`, token, manualCode: manualCode(postId, secret()), expiresAt: post.endAt.toISOString() };
}

/** Volunteer checks in with a scanned token or the manual code. */
export async function checkIn({ token, postId: givenPostId, manualCode: code }, ctx) {
  let postId;
  const window = { anyTimeBeforeEnd: demoAnytimeCheckin() };
  if (token) {
    ({ postId } = verifyCheckinToken(token, secret(), ctx.now, window));
  } else {
    postId = givenPostId;
    ensure(typeof postId === 'string' && code && String(code).toUpperCase() === manualCode(postId, secret()), 'TOKEN_INVALID');
  }
  return db.runTransaction(async (tx) => {
    await requireUser(ctx, null, tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(inCheckinWindow(post, ctx.now, window), 'TOKEN_EXPIRED');
    const snap = await tx.get(db.collection('claims').where('postId', '==', postId).where('uid', '==', ctx.uid));
    const claims = snap.docs.map(snapData);
    if (claims.some((c) => ['checked_in', 'checked_out', 'confirmed'].includes(c.status))) throw new AppError('ALREADY_CHECKED_IN');
    const claim = claims.find((c) => c.status === 'booked');
    ensure(claim, 'NOT_BOOKED');
    // Demo early check-in is recorded as arriving at the start, so hours stay the planned time (S8).
    tx.update(db.doc(`claims/${claim.id}`), { status: 'checked_in', checkedInAt: ctx.now < post.startAt ? post.startAt : ctx.now });
    audit(tx, 'checked_in', { actorUid: ctx.uid, subjectId: claim.id, ngoId: post.ngoId, meta: { postId } }, ctx.now);
    return { claimId: claim.id, status: 'checked_in', postTitle: post.title };
  });
}

/** Volunteer checks out. */
export async function checkOut({ claimId }, ctx) {
  return db.runTransaction(async (tx) => {
    await requireUser(ctx, null, tx);
    const claim = await getOrThrow(`claims/${claimId}`, 'CLAIM_NOT_FOUND', tx);
    ensure(claim.uid === ctx.uid, 'CLAIM_NOT_FOUND');
    ensure(claim.status === 'checked_in', 'INVALID_TRANSITION');
    tx.update(db.doc(`claims/${claimId}`), { status: 'checked_out', checkedOutAt: ctx.now });
    audit(tx, 'checked_out', { actorUid: ctx.uid, subjectId: claimId, ngoId: claim.ngoId }, ctx.now);
    return { status: 'checked_out', minutes: Math.round((ctx.now - claim.checkedInAt) / 60000) };
  });
}
