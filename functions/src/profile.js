import { geohashForLocation } from 'geofire-common';
import { db, requireUser, snapData } from './db.js';
import { AREAS } from './lib/areas.js';
import { ensure } from './lib/errors.js';
import { SKILLS, LANGUAGES } from './lib/validation.js';

const EMPTY_PASSPORT = { confirmedHours: 0, activities: 0, areas: [], badges: [] };

/** Create users/{uid} on first login with role volunteer. Role is never client-written. */
export async function ensureUser(_data, ctx) {
  ensure(ctx.uid, 'UNAUTHENTICATED');
  const ref = db.doc(`users/${ctx.uid}`);
  return db.runTransaction(async (tx) => {
    const existing = snapData(await tx.get(ref));
    if (existing) return { role: existing.role, created: false };
    tx.set(ref, {
      displayName: '', role: 'volunteer', homeArea: null, homeGeohash: null, skills: [], languages: ['en'],
      notifyOptIn: true, fcmTokens: [], passport: { ...EMPTY_PASSPORT, updatedAt: ctx.now },
      reliability: { events: [] }, createdAt: ctx.now,
    });
    return { role: 'volunteer', created: true };
  });
}

/** Update profile fields. S11: store area + geohash(5) only, never raw coordinates. */
export async function updateProfile(data, ctx) {
  await requireUser(ctx);
  const { displayName, homeArea, lat, lng, skills = [], languages = ['en'], notifyOptIn = true } = data;
  const name = String(displayName ?? '').trim();
  ensure(name.length > 0 && name.length <= 40, 'INVALID_INPUT', { fields: ['displayName'] });
  ensure(AREAS[homeArea], 'INVALID_INPUT', { fields: ['homeArea'] });
  ensure(skills.every((s) => SKILLS.includes(s)), 'INVALID_INPUT', { fields: ['skills'] });
  ensure(languages.every((l) => LANGUAGES.includes(l)), 'INVALID_INPUT', { fields: ['languages'] });
  const point = Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : [AREAS[homeArea].lat, AREAS[homeArea].lng];
  await db.doc(`users/${ctx.uid}`).update({
    displayName: name, homeArea, homeGeohash: geohashForLocation(point, 5), skills, languages, notifyOptIn: Boolean(notifyOptIn),
  });
  return { ok: true };
}
