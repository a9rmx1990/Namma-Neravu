import { randomBytes } from 'node:crypto';
import { db, requireUser, requireActiveNgo, getOrThrow, audit } from './db.js';
import { ensure } from './lib/errors.js';
import { validateRequest } from './lib/validation.js';

/** NGO staff log a community request; returns an unguessable tracking link (S13). */
export async function createRequest(data, ctx) {
  const user = await requireUser(ctx, ['ngo_staff']);
  await requireActiveNgo(user);
  const { category, area, description } = data;
  const code = validateRequest({ category, area, description });
  ensure(!code, code, { fields: ['description'] });
  const trackingToken = randomBytes(16).toString('base64url');
  const ref = db.collection('requests').doc();
  const batch = db.batch();
  batch.set(ref, {
    ngoId: user.ngoId, category, area, description: description.trim(), status: 'received', postId: null,
    trackingToken, createdAt: ctx.now, updatedAt: ctx.now, sample: false,
  });
  audit(batch, 'request_status_changed', { actorUid: ctx.uid, subjectId: ref.id, ngoId: user.ngoId, meta: { to: 'received' } }, ctx.now);
  await batch.commit();
  return { requestId: ref.id, trackingUrl: `/track/${trackingToken}` };
}

/** Link a received request to a post of the same NGO → `posted`. */
export async function linkRequestToPost({ requestId, postId }, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    await requireActiveNgo(user, tx);
    const req = await getOrThrow(`requests/${requestId}`, 'REQUEST_NOT_FOUND', tx);
    const post = await getOrThrow(`posts/${postId}`, 'POST_NOT_FOUND', tx);
    ensure(req.ngoId === user.ngoId && post.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['published', 'full'].includes(post.status), 'POST_NOT_OPEN'); // a cancelled post would leave the request "posted" forever
    ensure(req.status === 'received', 'INVALID_TRANSITION');
    tx.update(db.doc(`requests/${requestId}`), { status: 'posted', postId, updatedAt: ctx.now });
    tx.update(db.doc(`posts/${postId}`), { requestId });
    audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: requestId, ngoId: user.ngoId, meta: { to: 'posted' } }, ctx.now);
    return { status: 'posted' };
  });
}

/** Close a request that won't be served (duplicate / not feasible). */
export async function closeRequest({ requestId }, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['ngo_staff'], tx);
    const req = await getOrThrow(`requests/${requestId}`, 'REQUEST_NOT_FOUND', tx);
    ensure(req.ngoId === user.ngoId, 'FORBIDDEN_ROLE');
    ensure(['received', 'posted'].includes(req.status), 'INVALID_TRANSITION');
    tx.update(db.doc(`requests/${requestId}`), { status: 'closed', updatedAt: ctx.now });
    audit(tx, 'request_status_changed', { actorUid: ctx.uid, subjectId: requestId, ngoId: user.ngoId, meta: { to: 'closed' } }, ctx.now);
    return { status: 'closed' };
  });
}

/** Public: minimal tracking shape only (S13). */
export async function trackRequest({ token }) {
  ensure(typeof token === 'string' && token.length >= 16, 'REQUEST_NOT_FOUND');
  const snap = await db.collection('requests').where('trackingToken', '==', token).limit(1).get();
  ensure(!snap.empty, 'REQUEST_NOT_FOUND');
  const r = snap.docs[0].data();
  return { category: r.category, area: r.area, status: r.status, updatedAt: r.updatedAt.toDate().toISOString() };
}
