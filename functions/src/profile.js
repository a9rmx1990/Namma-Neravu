import { geohashForLocation } from 'geofire-common';
import { db, requireUser, snapData } from './db.js';
import { AREAS } from './lib/areas.js';
import { ensure } from './lib/errors.js';
import { SKILLS, LANGUAGES } from './lib/validation.js';
import { AVAILABILITY_WINDOWS } from './lib/communityMap.js';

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

/**
 * Update profile fields. S11: store area + geohash(5) only, never raw coordinates.
 * `availability` (optional, D-030): explicit opt-in to be counted in the area's volunteer total; each save while opted in
 * re-confirms it (confirmedAt = now). Omitted → left as it is.
 */
export async function updateProfile(data, ctx) {
  await requireUser(ctx);
  const { displayName, homeArea, lat, lng, skills = [], languages = ['en'], notifyOptIn = true } = data;
  const name = String(displayName ?? '').trim();
  ensure(name.length > 0 && name.length <= 40, 'INVALID_INPUT', { fields: ['displayName'] });
  ensure(AREAS[homeArea], 'INVALID_INPUT', { fields: ['homeArea'] });
  ensure(skills.every((s) => SKILLS.includes(s)), 'INVALID_INPUT', { fields: ['skills'] });
  ensure(languages.every((l) => LANGUAGES.includes(l)), 'INVALID_INPUT', { fields: ['languages'] });
  const { availability } = data;
  if (availability !== undefined) {
    const windows = availability?.windows ?? [];
    ensure(typeof availability?.optIn === 'boolean' && Array.isArray(windows) && windows.every((w) => AVAILABILITY_WINDOWS.includes(w))
      && (!availability.optIn || windows.length > 0), 'INVALID_INPUT', { fields: ['availability'] });
  }
  const point = Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : [AREAS[homeArea].lat, AREAS[homeArea].lng];
  await db.doc(`users/${ctx.uid}`).update({
    displayName: name, homeArea, homeGeohash: geohashForLocation(point, 5), skills, languages, notifyOptIn: Boolean(notifyOptIn),
    ...(availability === undefined ? {} : {
      availability: availability.optIn ? { optIn: true, windows: [...new Set(availability.windows)], confirmedAt: ctx.now } : { optIn: false, windows: [], confirmedAt: null },
    }),
  });
  return { ok: true };
}
