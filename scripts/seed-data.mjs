// Fictional seed data (S9). Every NGO, user and request is labelled Sample. Dates are relative to `now`
// so the demo path (DEMO_SCRIPT §2) always has an upcoming Saturday.
import { geohashForLocation } from 'geofire-common';
import { AREAS } from '../functions/src/lib/areas.js';
import { computePassport } from '../functions/src/lib/passport.js';

export const TEST_PHONES = {
  user_vol_new: '+919000000001',
  user_vol_regular: '+919000000002',
  user_ngo_staff: '+919000000010',
  user_ngo_pending: '+919000000011',
  user_admin: '+919000000099',
};

const DAY = 86400000;
const IST = 5.5 * 3600000;
/** YYYY-MM-DD in IST for `now + days`. */
const istDate = (now, days = 0) => new Date(now.getTime() + IST + days * DAY).toISOString().slice(0, 10);
const at = (d, hm) => new Date(`${d}T${hm}:00+05:30`);
/** Days from `now` to the next Saturday (always ≥ 1). */
function daysToSaturday(now) {
  const dow = new Date(now.getTime() + IST).getUTCDay();
  return ((6 - dow + 7) % 7) || 7;
}

const ngo = (name, area, status, about) => ({
  name, about: { en: about }, address: `${10 + name.length}, 4th Cross (Sample), ${AREAS[area].name.en}`, area,
  lat: AREAS[area].lat, lng: AREAS[area].lng, geohash: geohashForLocation([AREAS[area].lat, AREAS[area].lng], 9),
  status, staffUids: [], sample: true,
});

/** @param {Date} now @returns {Record<string, Record<string, object>>} collection → id → doc */
export function buildSeed(now) {
  const sat = istDate(now, daysToSaturday(now));
  const sun = istDate(now, daysToSaturday(now) + 1);
  const nextWed = istDate(now, daysToSaturday(now) + 4);

  const ngos = {
    ngo_demo_green: { ...ngo('Hasiru Haadi Trust (Sample)', 'jayanagar', 'verified', 'Neighbourhood clean-ups and green spaces.'), staffUids: ['user_ngo_staff'] },
    ngo_demo_pending: { ...ngo('Kiran Seva Collective (Sample)', 'koramangala', 'pending', 'Youth mentoring.'), staffUids: ['user_ngo_pending'] },
    ngo_sample_akshara: ngo('Akshara Belaku Foundation (Sample)', 'basavanagudi', 'verified', 'Learning support at children\'s homes.'),
    ngo_sample_jeeva: ngo('Jeevadhara Collective (Sample)', 'koramangala', 'verified', 'Blood donation awareness and camps.'),
    ngo_sample_arogya: ngo('Arogya Spandana Trust (Sample)', 'malleshwaram', 'verified', 'Community health awareness.'),
    ngo_sample_kere: ngo('Kere Kaavalu Forum (Sample)', 'whitefield', 'verified', 'Lake care volunteers.'),
    ngo_sample_hiriyara: ngo('Hiriyara Sneha Kendra (Sample)', 'hsr_layout', 'verified', 'Digital skills for seniors.'),
  };
  for (const n of Object.values(ngos)) n.verifiedAt = n.status === 'verified' ? new Date(now.getTime() - 30 * DAY) : null;
  const ngoPrivate = Object.fromEntries(Object.keys(ngos).map((id, i) => [`ngos/${id}/private/details`, {
    pan: `SMPLE${String(1000 + i)}X`.slice(0, 10), darpanId: `KA/2026/SAMPLE${i}`, documents: [],
  }]));

  const post = (id, ngoId, o) => [id, {
    ngoId, ngoName: ngos[ngoId].name, description: { en: '' }, audience: 'public', staffPresent: false,
    venueType: 'public_place', lat: AREAS[o.area].lat, lng: AREAS[o.area].lng,
    geohash: geohashForLocation([AREAS[o.area].lat, AREAS[o.area].lng], 9), geoApprox: true,
    slotsTaken: 0, skills: [], languages: ['en', 'kn'], partnerBloodCentre: null, safetyChecklist: [],
    requestId: null, status: 'published', createdBy: 'user_ngo_staff', createdAt: now, updatedAt: now, sample: true, ...o,
  }];
  const pastPosts = Array.from({ length: 4 }, (_, i) => post(`post_past_${i + 1}`, i % 2 ? 'ngo_sample_jeeva' : 'ngo_demo_green', {
    type: i % 2 ? 'awareness_campaign' : 'cleanup_drive', title: { en: `Past activity ${i + 1} (Sample)` },
    venueName: 'Community hall (Sample)', address: 'Main Road (Sample)', area: i % 2 ? 'koramangala' : 'jayanagar',
    startAt: at(istDate(now, -7 * (i + 1)), '08:00'), endAt: at(istDate(now, -7 * (i + 1)), '11:00'), slots: 10, slotsTaken: 1, status: 'closed',
  }));
  const posts = Object.fromEntries([
    post('post_demo_cleanup_seed', 'ngo_demo_green', {
      type: 'cleanup_drive', title: { en: 'River stretch clean-up (rehearsal)', kn: 'ನದಿ ತೀರ ಸ್ವಚ್ಛತಾ ಅಭಿಯಾನ (ಅಭ್ಯಾಸ)' },
      description: { en: 'Gloves and bags provided. Wear closed shoes.' }, venueName: 'River bank near Sample Layout',
      address: 'Ring Road service lane (Sample)', area: 'jayanagar', startAt: at(sat, '07:00'), endAt: at(sat, '10:00'),
      slots: 20, skills: ['cleanup'], safetyChecklist: ['gloves', 'water', 'closed_shoes'],
    }),
    post('post_demo_session', 'ngo_sample_akshara', {
      type: 'group_session', title: { en: 'Story and craft hour at a children\'s home', kn: 'ಮಕ್ಕಳ ಮನೆಯಲ್ಲಿ ಕಥೆ ಮತ್ತು ಕರಕುಶಲ' },
      audience: 'children', staffPresent: true, venueType: 'ngo_premises', venueName: 'Children\'s home (Sample)',
      address: '8, Temple Street (Sample)', area: 'basavanagudi', startAt: at(sun, '10:00'), endAt: at(sun, '12:00'),
      slots: 6, skills: ['teaching', 'art_craft'], safetyChecklist: ['guardian_for_minors'],
    }),
    post('post_demo_blood', 'ngo_sample_jeeva', {
      type: 'blood_camp', title: { en: 'Community blood donation camp', kn: 'ಸಮುದಾಯ ರಕ್ತದಾನ ಶಿಬಿರ' },
      venueType: 'partner_facility', venueName: 'City Blood Centre (Sample)', partnerBloodCentre: 'City Blood Centre (Sample)',
      address: '80 Feet Road (Sample)', area: 'koramangala', startAt: at(sat, '09:00'), endAt: at(sat, '13:00'), slots: 30, slotsTaken: 27,
    }),
    post('post_demo_awareness', 'ngo_sample_arogya', {
      type: 'awareness_campaign', title: { en: 'Dengue prevention street play', kn: 'ಡೆಂಗ್ಯೂ ತಡೆ ಬೀದಿ ನಾಟಕ' },
      venueName: 'Market square (Sample)', address: '15th Cross (Sample)', area: 'malleshwaram',
      startAt: at(sun, '17:00'), endAt: at(sun, '19:00'), slots: 12, skills: ['public_speaking'],
    }),
    post('post_sample_lake', 'ngo_sample_kere', {
      type: 'cleanup_drive', title: { en: 'Lake bund clean-up', kn: 'ಕೆರೆ ಏರಿ ಸ್ವಚ್ಛತೆ' }, venueName: 'Lake bund (Sample)',
      address: 'Lake Road (Sample)', area: 'whitefield', startAt: at(sat, '06:30'), endAt: at(sat, '09:30'), slots: 25,
      skills: ['cleanup'], safetyChecklist: ['gloves', 'water'],
    }),
    post('post_sample_seniors', 'ngo_sample_hiriyara', {
      type: 'group_session', title: { en: 'Smartphone basics for seniors', kn: 'ಹಿರಿಯರಿಗೆ ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಪಾಠ' },
      audience: 'seniors', staffPresent: true, venueType: 'ngo_premises', venueName: 'Sneha Kendra hall (Sample)',
      address: '27th Main (Sample)', area: 'hsr_layout', startAt: at(nextWed, '16:00'), endAt: at(nextWed, '18:00'),
      slots: 8, skills: ['smartphones', 'kannada'],
    }),
    ...pastPosts,
  ]);
  posts.post_demo_awareness.requestId = 'req_sample_posted';

  const req = (ngoId, category, area, description, status, trackingToken, postId = null) => ({
    ngoId, category, area, description, status, postId, trackingToken,
    createdAt: new Date(now.getTime() - 3 * DAY), updatedAt: new Date(now.getTime() - DAY), sample: true,
  });
  const requests = {
    req_demo_river: req('ngo_demo_green', 'cleanup', 'jayanagar', 'Waste along the river stretch near [Sample] Layout', 'received', 'demo-river-track-0001'),
    req_sample_posted: req('ngo_sample_arogya', 'awareness', 'malleshwaram', 'Residents asked for dengue awareness (Sample)', 'posted', 'sample-track-posted-0002', 'post_demo_awareness'),
    req_sample_found: req('ngo_demo_green', 'cleanup', 'jayanagar', 'Park corner needs clearing (Sample)', 'volunteers_found', 'sample-track-found-0003', 'post_past_1'),
    req_sample_done: req('ngo_demo_green', 'cleanup', 'jayanagar', 'Bus stop litter (Sample)', 'done', 'sample-track-done-0004', 'post_past_3'),
    req_sample_closed: req('ngo_demo_green', 'other', 'jayanagar', 'Duplicate of an earlier request (Sample)', 'closed', 'sample-track-closed-0005'),
  };

  const regularClaims = pastPosts.map(([postId, p], i) => [`claim_regular_${i + 1}`, {
    postId, ngoId: p.ngoId, uid: 'user_vol_regular', volunteerName: 'Ravi', status: 'confirmed', bookedAt: new Date(p.startAt.getTime() - 3 * DAY),
    checkedInAt: p.startAt, checkedOutAt: p.endAt, confirmedAt: p.endAt, confirmedBy: 'user_ngo_staff', hours: 3,
    startAt: p.startAt, endAt: p.endAt, area: p.area, type: p.type, title: p.title,
  }]);
  const claims = Object.fromEntries(regularClaims);

  const user = (displayName, role, homeArea, extra = {}) => ({
    displayName, role, homeArea, homeGeohash: homeArea ? geohashForLocation([AREAS[homeArea].lat, AREAS[homeArea].lng], 5) : null,
    skills: [], languages: ['en', 'kn'], notifyOptIn: true, fcmTokens: [],
    passport: computePassport([], now), reliability: { events: [] }, createdAt: now, sample: true, ...extra,
  });
  const users = {
    user_vol_new: user('Asha (Sample)', 'volunteer', 'jayanagar', { skills: ['cleanup', 'teaching'] }),
    user_vol_regular: user('Ravi (Sample)', 'volunteer', 'koramangala', {
      skills: ['first_aid', 'logistics'], passport: computePassport(Object.values(claims), now),
    }),
    user_ngo_staff: user('Meera (Sample)', 'ngo_staff', 'jayanagar', { ngoId: 'ngo_demo_green' }),
    user_ngo_pending: user('Kiran (Sample)', 'ngo_staff', 'koramangala', { ngoId: 'ngo_demo_pending' }),
    user_admin: user('Admin (Sample)', 'admin', null),
  };

  const areas = Object.fromEntries(Object.entries(AREAS).map(([id, a]) => [id, { ...a, geohash5: geohashForLocation([a.lat, a.lng], 5) }]));

  const flat = { ...ngoPrivate };
  for (const [col, docs] of Object.entries({ ngos, posts, requests, claims, users, areas })) {
    for (const [id, data] of Object.entries(docs)) flat[`${col}/${id}`] = data;
  }
  return flat;
}

/** Delete demo collections and write the seed with any firebase-admin Firestore instance. */
export async function writeSeed(db, now) {
  for (const col of ['ngos', 'posts', 'requests', 'claims', 'users', 'areas', 'auditLog', 'needMap']) {
    await db.recursiveDelete(db.collection(col));
  }
  const seed = buildSeed(now);
  const entries = Object.entries(seed);
  for (let i = 0; i < entries.length; i += 400) {
    const batch = db.batch();
    for (const [path, data] of entries.slice(i, i + 400)) batch.set(db.doc(path), data);
    await batch.commit();
  }
  return seed;
}
