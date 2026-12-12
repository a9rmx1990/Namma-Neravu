import { geohashForLocation } from 'geofire-common';
import { db, requireUser, getOrThrow, snapData, audit } from './db.js';
import { AREAS } from './lib/areas.js';
import { ensure } from './lib/errors.js';
import { validateNgo } from './lib/validation.js';
import { cancelPostsTx, notifyCancelled } from './posts.js';
import { notify } from './notify.js';

/** Admin decisions allowed from each NGO status (D-024). A rejected NGO goes back to pending only by resubmitting. */
export const NGO_TRANSITIONS = { pending: ['verified', 'rejected'], verified: ['suspended'], suspended: ['verified'] };
const NOTE_KIND = { verified: 'ngoVerified', rejected: 'ngoRejected', suspended: 'ngoSuspended' };

/**
 * NGO onboarding: public fields on ngos/{id}; PAN, Darpan ID, documents in ngos/{id}/private/details.
 * Staff of a rejected NGO may resubmit: the same NGO goes back to pending with the new details.
 * The applicant stays a volunteer (linked by ngoId) until an admin verifies the NGO (D-028).
 */
export async function submitNgo(data, ctx) {
  return db.runTransaction(async (tx) => {
    const user = await requireUser(ctx, ['volunteer', 'ngo_staff'], tx);
    const bad = validateNgo(data);
    ensure(bad.length === 0, 'INVALID_INPUT', { fields: bad });
    const old = user.ngoId ? snapData(await tx.get(db.doc(`ngos/${user.ngoId}`))) : null;
    ensure(!user.ngoId || old?.status === 'rejected', 'INVALID_TRANSITION');
    const area = AREAS[data.area];
    const ref = old ? db.doc(`ngos/${old.id}`) : db.collection('ngos').doc();
    const fields = {
      name: data.name.trim(), about: { en: String(data.about ?? '').trim() }, address: data.address.trim(), area: data.area,
      lat: area.lat, lng: area.lng, geohash: geohashForLocation([area.lat, area.lng], 9), status: 'pending',
    };
    if (old) tx.update(ref, { ...fields, resubmittedAt: ctx.now });
    else tx.set(ref, { ...fields, staffUids: [ctx.uid], sample: false, createdAt: ctx.now });
    tx.set(ref.collection('private').doc('details'), { pan: data.pan, darpanId: data.darpanId.trim(), documents: data.documentPaths ?? [] });
    if (!old) tx.update(db.doc(`users/${ctx.uid}`), { ngoId: ref.id });
    audit(tx, 'ngo_submitted', { actorUid: ctx.uid, subjectId: ref.id, ngoId: ref.id, meta: { resubmitted: !!old } }, ctx.now);
    return { ngoId: ref.id, status: 'pending' };
  });
}

/**
 * Admin decision on an NGO, in one transaction. `expectedStatus` is the status the admin saw: if another admin acted
 * first it no longer matches → NGO_CHANGED. Rejecting or suspending needs a note (shown to the NGO). Suspending cancels the
 * NGO's draft/published/full posts and releases their volunteers in the same transaction (T7). Staff and released
 * volunteers are told after commit. Verifying makes the NGO's applicants (still volunteers) NGO staff (D-028).
 */
export async function verifyNgo({ ngoId, decision, note = '', expectedStatus }, ctx) {
  const reason = String(note ?? '').trim().slice(0, 500);
  ensure(Object.keys(NOTE_KIND).includes(decision), 'INVALID_INPUT', { fields: ['decision'] });
  ensure(decision === 'verified' || reason, 'INVALID_INPUT', { fields: ['note'] });
  const out = await db.runTransaction(async (tx) => {
    await requireUser(ctx, ['admin'], tx);
    const ngo = await getOrThrow(`ngos/${ngoId}`, 'NGO_NOT_FOUND', tx);
    ensure(expectedStatus === undefined || ngo.status === expectedStatus, 'NGO_CHANGED', { status: ngo.status });
    ensure(NGO_TRANSITIONS[ngo.status]?.includes(decision), 'INVALID_TRANSITION', { status: ngo.status });
    const posts = decision === 'suspended'
      ? (await tx.get(db.collection('posts').where('ngoId', '==', ngoId).where('status', 'in', ['draft', 'published', 'full']))).docs.map(snapData)
      : [];
    const applicants = decision === 'verified'
      ? (await Promise.all((ngo.staffUids ?? []).map((uid) => tx.get(db.doc(`users/${uid}`))))).filter((s) => s.get('role') === 'volunteer')
      : [];
    const released = await cancelPostsTx(tx, posts, ctx.uid, ctx.now, 'ngo_suspended');
    for (const s of applicants) tx.update(s.ref, { role: 'ngo_staff' });
    tx.update(db.doc(`ngos/${ngoId}`), {
      status: decision, reviewNote: reason, reviewedAt: ctx.now, reviewedBy: ctx.uid,
      ...(decision === 'verified' ? { verifiedAt: ctx.now, verifiedBy: ctx.uid } : {}),
    });
    audit(tx, 'ngo_verified', { actorUid: ctx.uid, subjectId: ngoId, ngoId, meta: { from: ngo.status, decision, note: reason, postsCancelled: posts.length } }, ctx.now);
    return { released, staffUids: ngo.staffUids ?? [], postsCancelled: posts.length };
  });
  for (const uid of out.staffUids) await notify(uid, NOTE_KIND[decision], { note: reason }, ctx.now);
  await notifyCancelled(out.released, ctx.now);
  return { status: decision, postsCancelled: out.postsCancelled };
}
