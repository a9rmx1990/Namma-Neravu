import { geohashForLocation } from 'geofire-common';
import { db, requireUser, getOrThrow, audit } from './db.js';
import { AREAS } from './lib/areas.js';
import { ensure } from './lib/errors.js';
import { validateNgo } from './lib/validation.js';

/** NGO onboarding: public fields on ngos/{id}; PAN, Darpan ID, documents in ngos/{id}/private/details. */
export async function submitNgo(data, ctx) {
  const user = await requireUser(ctx, ['volunteer', 'ngo_staff']);
  ensure(!user.ngoId, 'INVALID_TRANSITION');
  const bad = validateNgo(data);
  ensure(bad.length === 0, 'INVALID_INPUT', { fields: bad });
  const area = AREAS[data.area];
  const ref = db.collection('ngos').doc();
  const batch = db.batch();
  batch.set(ref, {
    name: data.name.trim(), about: { en: String(data.about ?? '').trim() }, address: data.address.trim(), area: data.area,
    lat: area.lat, lng: area.lng, geohash: geohashForLocation([area.lat, area.lng], 9),
    status: 'pending', staffUids: [ctx.uid], sample: false, createdAt: ctx.now,
  });
  batch.set(ref.collection('private').doc('details'), { pan: data.pan, darpanId: data.darpanId.trim(), documents: data.documentPaths ?? [] });
  batch.update(db.doc(`users/${ctx.uid}`), { role: 'ngo_staff', ngoId: ref.id });
  await batch.commit();
  return { ngoId: ref.id, status: 'pending' };
}

/** Admin decision on a pending NGO. */
export async function verifyNgo({ ngoId, decision, note = '' }, ctx) {
  await requireUser(ctx, ['admin']);
  ensure(['verified', 'rejected', 'suspended'].includes(decision), 'INVALID_INPUT', { fields: ['decision'] });
  const ngo = await getOrThrow(`ngos/${ngoId}`, 'INVALID_INPUT');
  const batch = db.batch();
  batch.update(db.doc(`ngos/${ngoId}`), { status: decision, verifiedAt: ctx.now, verifiedBy: ctx.uid, reviewNote: String(note).slice(0, 500) });
  audit(batch, 'ngo_verified', { actorUid: ctx.uid, subjectId: ngoId, ngoId, meta: { decision } }, ctx.now);
  await batch.commit();
  return { status: decision, staffUids: ngo.staffUids };
}
