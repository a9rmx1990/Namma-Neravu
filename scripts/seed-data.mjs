// Fictional seed data (S9). Every NGO, user and request is labelled Sample. Dates are relative to `now`
// so the demo path (DEMO_SCRIPT §2) always has an upcoming Saturday.
import { geohashForLocation } from 'geofire-common';
import { AREAS } from '../functions/src/lib/areas.js';
import { computePassport } from '../functions/src/lib/passport.js';
import { aggregateNeeds, aggregateVolunteers, snapshotAreas, istDateKey } from '../functions/src/lib/communityMap.js';

export const TEST_PHONES = {
  user_vol_new: '+919000000001',
  user_vol_regular: '+919000000002',
  user_ngo_staff: '+919000000010',
  user_ngo_pending: '+919000000011',
  user_admin: '+919000000099',
};

const DAY = 86400000;

// Community map requests (D-030): [ngoId, category, area, description, status]. Fictional; no contact details (S13).
const MAP_REQUESTS = [
  ['ngo_demo_green', 'education', 'jayanagar', 'Reading corner at the ward library needs helpers', 'received'],
  ['ngo_demo_green', 'eldercare', 'jayanagar', 'Seniors\' day centre asked for a weekly games hour', 'received'],
  ['ngo_sample_kere', 'cleanup', 'whitefield', 'Plastic piling up along the lake path', 'received'],
  ['ngo_sample_kere', 'health', 'whitefield', 'Residents asked for a first-aid awareness session', 'received'],
  ['ngo_sample_kere', 'awareness', 'whitefield', 'Water-saving stall requested at the weekly market', 'received'],
  ['ngo_sample_kere', 'cleanup', 'whitefield', 'Storm drain near the school needs clearing', 'received'],
  ['ngo_sample_jeeva', 'education', 'koramangala', 'After-school maths help for a children\'s home', 'received'],
  ['ngo_sample_jeeva', 'other', 'koramangala', 'Community hall needs chairs set up for an event', 'received'],
  ['ngo_sample_jeeva', 'cleanup', 'koramangala', 'Park benches cleaned last month', 'closed'],
  ['ngo_sample_arogya', 'eldercare', 'malleshwaram', 'Phone skills session for seniors', 'received'],
  ['ngo_sample_hiriyara', 'cleanup', 'hsr_layout', 'Footpath litter near the bus depot', 'received'],
  ['ngo_sample_hiriyara', 'education', 'hsr_layout', 'Spoken English practice group for teenagers', 'received'],
  ['ngo_sample_hiriyara', 'health', 'hsr_layout', 'Blood pressure awareness talk requested', 'received'],
  ['ngo_sample_akshara', 'health', 'btm_layout', 'Hygiene awareness for a children\'s home', 'received'],
  ['ngo_sample_paschima', 'cleanup', 'kengeri', 'Saplings need watering after the planting drive', 'received'],
  ['ngo_sample_paschima', 'awareness', 'kengeri', 'Tree-care poster walk already held', 'closed'],
  ['ngo_sample_uttara', 'education', 'yelahanka', 'Homework club at the community centre', 'received'],
];

// Volunteers who opted in to be counted (D-030): [id, name, area, windows, days since they confirmed]. Some areas stay
// under 3 to show suppression; the last one has an expired opt-in.
const AVAILABLE_VOLUNTEERS = [
  ['user_avail_1', 'Nandini (Sample)', 'jayanagar', ['satMorning', 'evening']], ['user_avail_2', 'Kavya (Sample)', 'jayanagar', ['satMorning', 'evening']],
  ['user_avail_3', 'Rahul (Sample)', 'jayanagar', ['satMorning', 'evening']], ['user_avail_4', 'Meghana (Sample)', 'jayanagar', ['satMorning']],
  ['user_avail_5', 'Farhan (Sample)', 'koramangala', ['satMorning', 'evening']], ['user_avail_6', 'Sneha (Sample)', 'koramangala', ['satMorning']],
  ['user_avail_7', 'Prakash (Sample)', 'koramangala', ['sunMorning']],
  ['user_avail_8', 'Anitha (Sample)', 'malleshwaram', ['evening']], ['user_avail_9', 'Gopal (Sample)', 'malleshwaram', ['evening']],
  ['user_avail_10', 'Rekha (Sample)', 'malleshwaram', ['evening', 'sunMorning']], ['user_avail_11', 'Vinay (Sample)', 'malleshwaram', ['evening', 'sunMorning']],
  ['user_avail_12', 'Shalini (Sample)', 'malleshwaram', ['evening', 'sunMorning']],
  ['user_avail_13', 'Deepak (Sample)', 'btm_layout', ['satMorning']], ['user_avail_14', 'Pooja (Sample)', 'btm_layout', ['satMorning']],
  ['user_avail_15', 'Harish (Sample)', 'btm_layout', ['satMorning']],
  ['user_avail_16', 'Zoya (Sample)', 'hsr_layout', ['evening']], ['user_avail_17', 'Kiran B (Sample)', 'hsr_layout', ['evening']],
  ['user_avail_18', 'Mohan (Sample)', 'whitefield', ['sunMorning']],
  ['user_avail_19', 'Latha (Sample)', 'kengeri', ['satMorning']], ['user_avail_20', 'Naveen (Sample)', 'kengeri', ['satMorning']],
  ['user_avail_21', 'Usha (Sample)', 'kengeri', ['satMorning'], 20],
];
const IST = 5.5 * 3600000;
/** YYYY-MM-DD in IST for `now + days`. */
const istDate = (now, days = 0) => new Date(now.getTime() + IST + days * DAY).toISOString().slice(0, 10);
const at = (d, hm) => new Date(`${d}T${hm}:00+05:30`);
/**
 * Days from `now` to the demo Saturday: the Saturday "I'm free now" calls Saturday morning (src/lib/time.js), so seeding
 * early on a Saturday uses today. Only before 06:00 IST, so no seeded activity starts in the past; later on a Saturday,
 * next week's.
 */
export function daysToSaturday(now) {
  const dow = new Date(now.getTime() + IST).getUTCDay();
  if (dow === 6) return now < at(istDate(now), '06:00') ? 0 : 7;
  return (6 - dow + 7) % 7;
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
    ngo_sample_uttara: ngo('Uttara Seva Samiti (Sample)', 'yelahanka', 'verified', 'Community service in north Bengaluru.'),
    ngo_sample_paschima: ngo('Paschima Hasiru Balaga (Sample)', 'kengeri', 'verified', 'Tree planting and clean-ups in the west.'),
  };
  for (const n of Object.values(ngos)) n.verifiedAt = n.status === 'verified' ? new Date(now.getTime() - 30 * DAY) : null;
  const ngoPrivate = Object.fromEntries(Object.keys(ngos).map((id, i) => [`ngos/${id}/private/details`, {
    pan: `SMPLE${String(1000 + i)}X`.slice(0, 10), darpanId: `KA/2026/${String(i + 1).padStart(7, '0')}`, documents: [],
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
  const history = buildHistory(post, now, at);
  const historyPosts = history.posts;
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
    ...morePosts(post, (k) => istDate(now, daysToSaturday(now) + k), at),
    ...hasiruPosts(post, (k) => istDate(now, daysToSaturday(now) + k), at),
    ...pastPosts,
    ...historyPosts,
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
    // Community map (D-030): spread across areas so every map view has something to show.
    ...Object.fromEntries(MAP_REQUESTS.map(([ngoId, category, area, description, status], i) => [`req_map_${i + 1}`,
      req(ngoId, category, area, `${description} (Sample)`, status, `sample-track-map-${String(i + 1).padStart(4, '0')}`)])),
  };

  const regularClaims = pastPosts.map(([postId, p], i) => [`claim_regular_${i + 1}`, {
    postId, ngoId: p.ngoId, uid: 'user_vol_regular', volunteerName: 'Ravi', status: 'confirmed', bookedAt: new Date(p.startAt.getTime() - 3 * DAY),
    checkedInAt: p.startAt, checkedOutAt: p.endAt, confirmedAt: p.endAt, confirmedBy: 'user_ngo_staff', hours: 3,
    startAt: p.startAt, endAt: p.endAt, area: p.area, type: p.type, title: p.title,
  }]);
  const claims = Object.fromEntries([...regularClaims, ...history.claims]);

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
    user_ngo_pending: user('Kiran (Sample)', 'volunteer', 'koramangala', { ngoId: 'ngo_demo_pending' }),
    user_admin: user('Admin (Sample)', 'admin', null),
    ...Object.fromEntries(HISTORY_VOLUNTEERS.map(([id, name, area]) => [id, user(name, 'volunteer', area, {
      notifyOptIn: false, // history only: they never log in, so new-post notifications would be wasted writes
      passport: computePassport(history.claims.map(([, c]) => c).filter((c) => c.uid === id), now),
    })])),
    ...Object.fromEntries(AVAILABLE_VOLUNTEERS.map(([id, name, area, windows, daysAgo = 2]) => [id, user(name, 'volunteer', area, {
      notifyOptIn: false, availability: { optIn: true, windows, confirmedAt: new Date(now.getTime() - daysAgo * DAY) },
    })])),
  };

  // Aggregates as the jobs would write them, plus 8 days of fictional history so the weekly trend has something to show.
  const needs = aggregateNeeds(Object.values(requests));
  const vols = aggregateVolunteers(Object.values(users), now);
  const needMap = Object.fromEntries(Object.entries(needs).map(([id, a]) => [id, { areaId: id, ...a, updatedAt: now }]));
  const volunteerMap = Object.fromEntries(Object.entries(vols).map(([id, a]) => [id, { areaId: id, ...a, updatedAt: now }]));
  const current = snapshotAreas(needs, vols);
  const communityMapSnapshots = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((d) => [istDateKey(now, -d), {
    day: istDateKey(now, -d), createdAt: new Date(now.getTime() - d * DAY), sample: true,
    areas: Object.fromEntries(Object.entries(current).map(([id, a], i) => [id, {
      openRequests: Math.max(0, a.openRequests + ((i + d) % 3) - 1),
      availableVolunteers: a.availableVolunteers === null ? null : Math.max(0, a.availableVolunteers - ((i + d) % 2)),
    }])),
  }]));

  const areas = Object.fromEntries(Object.entries(AREAS).map(([id, a]) => [id, { ...a, geohash5: geohashForLocation([a.lat, a.lng], 5) }]));

  const flat = { ...ngoPrivate };
  for (const [col, docs] of Object.entries({ ngos, posts, requests, claims, users, areas, needMap, volunteerMap, communityMapSnapshots })) {
    for (const [id, data] of Object.entries(docs)) flat[`${col}/${id}`] = data;
  }
  return flat;
}

/** Delete demo collections and write the seed with any firebase-admin Firestore instance. */
export async function writeSeed(db, now) {
  // Flat collections: plain batch deletes. recursiveDelete took ~5 s for 70 posts on the emulator (bulk-writer throttling).
  for (const col of ['posts', 'requests', 'claims', 'areas', 'auditLog', 'needMap', 'volunteerMap', 'communityMapSnapshots', 'communityInsights', 'insightUsage', 'draftUsage', 'posterUsage']) {
    const docs = (await db.collection(col).get()).docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = db.batch();
      docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  for (const col of ['ngos', 'users']) { // these have subcollections (private details, notifications)
    // The emulator sometimes cancels bulk deletes while the Functions emulator is busy with triggers: retry.
    for (let attempt = 1; ; attempt += 1) {
      try {
        await db.recursiveDelete(db.collection(col));
        break;
      } catch (e) {
        if (attempt >= 3) throw e;
      }
    }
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

/**
 * 20 extra upcoming sample activities so every area has something to find (k = days after the next Saturday).
 * Jayanagar's Saturday morning stays free so the demo clean-up remains the top "I'm free now" match.
 */
function morePosts(post, day, at) {
  const kids = { audience: 'children', staffPresent: true, venueType: 'ngo_premises', safetyChecklist: ['guardian_for_minors'] };
  const seniors = { audience: 'seniors', staffPresent: true, venueType: 'ngo_premises' };
  const blood = (centre) => ({ venueType: 'partner_facility', venueName: centre, partnerBloodCentre: centre });
  const clean = { skills: ['cleanup'], safetyChecklist: ['gloves', 'water', 'closed_shoes'] };
  const rows = [
    ['jayanagar_park', 'ngo_demo_green', 'cleanup_drive', 'Park walkway clean-up', 'ಉದ್ಯಾನ ನಡಿಗೆ ದಾರಿ ಸ್ವಚ್ಛತೆ', 'jayanagar', 1, '07:00', '09:30', 15, { ...clean, venueName: 'Neighbourhood park (Sample)' }],
    ['jayanagar_reading', 'ngo_sample_akshara', 'group_session', 'Weekend reading circle for children', 'ಮಕ್ಕಳ ವಾರಾಂತ್ಯ ಓದುವ ವೃತ್ತ', 'jayanagar', 4, '16:30', '18:00', 6, { ...kids, skills: ['teaching', 'english'], venueName: 'Learning centre (Sample)' }],
    ['basavanagudi_music', 'ngo_sample_hiriyara', 'group_session', 'Bhajan and music evening with seniors', 'ಹಿರಿಯರೊಂದಿಗೆ ಭಜನೆ ಮತ್ತು ಸಂಗೀತ ಸಂಜೆ', 'basavanagudi', 2, '17:00', '19:00', 8, { ...seniors, skills: ['music', 'kannada'], venueName: 'Seniors day centre (Sample)' }],
    ['jpnagar_trees', 'ngo_demo_green', 'cleanup_drive', 'Tree guard painting and litter pick', 'ಗಿಡ ರಕ್ಷಕ ಬಣ್ಣ ಮತ್ತು ಕಸ ಸಂಗ್ರಹ', 'jp_nagar', 0, '07:30', '10:30', 20, { ...clean, venueName: 'Ring Road median (Sample)' }],
    ['jpnagar_firstaid', 'ngo_sample_arogya', 'awareness_campaign', 'First aid basics stall', 'ಪ್ರಥಮ ಚಿಕಿತ್ಸೆ ಮೂಲಪಾಠ ಮಳಿಗೆ', 'jp_nagar', 5, '10:00', '13:00', 10, { skills: ['first_aid', 'public_speaking'], venueName: 'Market entrance (Sample)' }],
    ['koramangala_maths', 'ngo_sample_akshara', 'group_session', 'Maths homework help for children', 'ಮಕ್ಕಳಿಗೆ ಗಣಿತ ಮನೆಗೆಲಸ ಸಹಾಯ', 'koramangala', 3, '16:00', '17:30', 8, { ...kids, skills: ['teaching'], venueName: 'Community library (Sample)' }],
    ['koramangala_ewaste', 'ngo_sample_jeeva', 'awareness_campaign', 'E-waste drop-off awareness drive', 'ಇ-ತ್ಯಾಜ್ಯ ಸಂಗ್ರಹ ಜಾಗೃತಿ ಅಭಿಯಾನ', 'koramangala', 1, '11:00', '14:00', 12, { skills: ['logistics', 'public_speaking'], venueName: 'Apartment cluster gate (Sample)' }],
    ['hsr_blood', 'ngo_sample_jeeva', 'blood_camp', 'Weekend blood donation camp', 'ವಾರಾಂತ್ಯ ರಕ್ತದಾನ ಶಿಬಿರ', 'hsr_layout', 1, '09:00', '13:00', 25, { ...blood('Lakeside Blood Centre (Sample)'), slotsTaken: 9 }],
    ['btm_lake', 'ngo_sample_kere', 'cleanup_drive', 'Lake edge plastic clean-up', 'ಕೆರೆ ಅಂಚಿನ ಪ್ಲಾಸ್ಟಿಕ್ ಸ್ವಚ್ಛತೆ', 'btm_layout', 0, '06:30', '09:00', 30, { ...clean, venueName: 'Lake walking track (Sample)', slotsTaken: 12 }],
    ['btm_phones', 'ngo_sample_hiriyara', 'group_session', 'Phone banking safety for seniors', 'ಹಿರಿಯರಿಗೆ ಫೋನ್ ಬ್ಯಾಂಕಿಂಗ್ ಸುರಕ್ಷತೆ', 'btm_layout', 6, '15:00', '17:00', 6, { ...seniors, skills: ['smartphones'], venueName: 'Community hall (Sample)' }],
    ['indiranagar_sports', 'ngo_sample_akshara', 'group_session', 'Football coaching for children', 'ಮಕ್ಕಳಿಗೆ ಫುಟ್‌ಬಾಲ್ ತರಬೇತಿ', 'indiranagar', 0, '16:00', '18:00', 6, { ...kids, skills: ['sports'], venueName: 'School playground (Sample)', slotsTaken: 6, status: 'full' }],
    ['indiranagar_water', 'ngo_sample_arogya', 'awareness_campaign', 'Save water street campaign', 'ನೀರು ಉಳಿಸಿ ಬೀದಿ ಅಭಿಯಾನ', 'indiranagar', 1, '17:00', '19:00', 15, { skills: ['public_speaking', 'kannada'], venueName: 'Main street corner (Sample)' }],
    ['whitefield_art', 'ngo_sample_kere', 'group_session', 'Lake-themed art workshop for children', 'ಮಕ್ಕಳಿಗೆ ಕೆರೆ ವಿಷಯದ ಚಿತ್ರಕಲಾ ಕಾರ್ಯಾಗಾರ', 'whitefield', 1, '10:00', '12:00', 8, { ...kids, skills: ['art_craft'], venueName: 'Forum activity room (Sample)' }],
    ['malleshwaram_blood', 'ngo_sample_jeeva', 'blood_camp', 'Temple street blood donation camp', 'ದೇವಾಲಯ ಬೀದಿ ರಕ್ತದಾನ ಶಿಬಿರ', 'malleshwaram', 0, '09:00', '13:00', 30, blood('North City Blood Bank (Sample)')],
    ['rajajinagar_market', 'ngo_sample_uttara', 'cleanup_drive', 'Market lane clean-up', 'ಮಾರುಕಟ್ಟೆ ಓಣಿ ಸ್ವಚ್ಛತೆ', 'rajajinagar', 0, '07:00', '09:30', 20, { ...clean, venueName: 'Vegetable market lane (Sample)' }],
    ['rajajinagar_english', 'ngo_sample_akshara', 'group_session', 'Spoken English practice for teens', 'ಹದಿಹರೆಯದವರಿಗೆ ಇಂಗ್ಲಿಷ್ ಮಾತನಾಡುವ ಅಭ್ಯಾಸ', 'rajajinagar', 3, '17:30', '19:00', 8, { ...kids, skills: ['english', 'teaching'], venueName: 'Study centre (Sample)' }],
    ['yelahanka_trees', 'ngo_sample_uttara', 'cleanup_drive', 'Tree planting along the lake road', 'ಕೆರೆ ರಸ್ತೆಯಲ್ಲಿ ಗಿಡ ನೆಡುವುದು', 'yelahanka', 0, '07:00', '10:00', 25, { ...clean, venueName: 'Lake road stretch (Sample)' }],
    ['yelahanka_computers', 'ngo_sample_uttara', 'group_session', 'Computer basics for seniors', 'ಹಿರಿಯರಿಗೆ ಕಂಪ್ಯೂಟರ್ ಮೂಲಪಾಠ', 'yelahanka', 2, '10:00', '12:00', 6, { ...seniors, skills: ['computers', 'kannada'], venueName: 'Samiti hall (Sample)' }],
    ['kengeri_saplings', 'ngo_sample_paschima', 'cleanup_drive', 'Sapling care and watering drive', 'ಸಸಿ ಆರೈಕೆ ಮತ್ತು ನೀರುಣಿಸುವ ಅಭಿಯಾನ', 'kengeri', 1, '07:00', '09:00', 15, { ...clean, venueName: 'Satellite town grove (Sample)' }],
    ['kengeri_hygiene', 'ngo_sample_paschima', 'awareness_campaign', 'Hand-washing awareness at the bus stand', 'ಬಸ್ ನಿಲ್ದಾಣದಲ್ಲಿ ಕೈ ತೊಳೆಯುವ ಜಾಗೃತಿ', 'kengeri', 4, '10:00', '12:00', 10, { skills: ['public_speaking'], venueName: 'Bus stand (Sample)' }],
  ];
  return rows.map(([id, ngoId, type, en, kn, area, k, from, to, slots, o]) => post(`post_sample_${id}`, ngoId, {
    type, title: { en, kn }, area, address: `Main Road (Sample), ${area.replace('_', ' ')}`, venueName: 'Community hall (Sample)',
    startAt: at(day(k), from), endAt: at(day(k), to), slots, ...o,
  }));
}

/**
 * 41 Hasiru Haadi Trust (Sample) activities for the Explore filters: 14 days from the next Saturday, mornings,
 * afternoons and evenings, 1 to 6 hours. Jayanagar's Saturday morning stays clear so the demo clean-up stays #1.
 */
function hasiruPosts(post, day, at) {
  const clean = { skills: ['cleanup'], safetyChecklist: ['gloves', 'water', 'closed_shoes'] };
  const talk = { type: 'awareness_campaign', skills: ['public_speaking', 'kannada'] };
  const workshop = { type: 'group_session', venueType: 'ngo_premises' };
  const shifts = (perSlot) => ({ staffing: { mode: 'shifts', perSlot } });
  // [id, title en, title kn, area, day from Saturday, from, to, slots, extra]
  const rows = [
    ['jay_lake_sun', 'Lake shore plastic pick-up', 'ಕೆರೆ ದಡದ ಪ್ಲಾಸ್ಟಿಕ್ ಸಂಗ್ರಹ', 'jayanagar', 1, '06:30', '08:30', 15, { ...clean, venueName: 'Lake shore path (Sample)' }],
    ['jay_compost', 'Home composting workshop', 'ಮನೆ ಗೊಬ್ಬರ ತಯಾರಿಕೆ ಕಾರ್ಯಾಗಾರ', 'jayanagar', 1, '10:00', '11:30', 12, { ...workshop, skills: ['public_speaking'], venueName: 'Trust office hall (Sample)' }],
    ['jay_sat_eve', 'Evening market waste sorting', 'ಸಂಜೆ ಮಾರುಕಟ್ಟೆ ಕಸ ವಿಂಗಡಣೆ', 'jayanagar', 0, '17:30', '19:30', 10, { ...clean, venueName: '4th Block market (Sample)' }],
    ['jay_sat_noon', 'Seed ball making for families', 'ಕುಟುಂಬಗಳಿಗಾಗಿ ಬೀಜದ ಉಂಡೆ ತಯಾರಿಕೆ', 'jayanagar', 0, '14:00', '16:00', 20, { ...workshop, skills: ['art_craft'], venueName: 'Trust office hall (Sample)' }],
    ['jay_mon_park', 'Morning park litter sweep', 'ಬೆಳಗಿನ ಉದ್ಯಾನ ಕಸ ಗುಡಿಸುವಿಕೆ', 'jayanagar', 2, '06:30', '07:30', 8, { ...clean, venueName: 'Neighbourhood park (Sample)' }],
    ['jay_mon_saplings', 'Sapling care on the temple road', 'ದೇವಸ್ಥಾನ ರಸ್ತೆಯಲ್ಲಿ ಸಸಿ ಆರೈಕೆ', 'jayanagar', 2, '16:00', '18:00', 3, { ...clean, venueName: 'Temple road footpath (Sample)' }],
    ['jay_tue_talk', 'No single-use plastic talk at the bus stop', 'ಬಸ್ ನಿಲ್ದಾಣದಲ್ಲಿ ಏಕಬಳಕೆ ಪ್ಲಾಸ್ಟಿಕ್ ಬೇಡ ಜಾಗೃತಿ', 'jayanagar', 3, '17:00', '18:00', 6, { ...talk, venueName: 'Bus stop (Sample)' }],
    ['jay_wed_trees', 'Tree watering round', 'ಗಿಡಗಳಿಗೆ ನೀರುಣಿಸುವ ಸುತ್ತು', 'jayanagar', 4, '07:00', '09:00', 10, { ...clean, venueName: '9th Block avenue (Sample)' }],
    ['jay_thu_drain', 'Storm drain clearing before the rains', 'ಮಳೆಗೂ ಮುನ್ನ ಚರಂಡಿ ಸ್ವಚ್ಛತೆ', 'jayanagar', 5, '07:00', '10:00', 20, { ...clean, venueName: 'Main drain stretch (Sample)' }],
    ['jay_fri_mural', 'Wall mural on keeping streets clean', 'ಸ್ವಚ್ಛ ಬೀದಿ ಕುರಿತ ಗೋಡೆ ಚಿತ್ರ', 'jayanagar', 6, '15:00', '18:00', 8, { ...workshop, venueType: 'public_place', skills: ['art_craft'], venueName: 'Compound wall, 3rd Block (Sample)' }],
    ['jay_sat2_big', 'Big river stretch clean-up (shifts)', 'ದೊಡ್ಡ ನದಿ ತೀರ ಸ್ವಚ್ಛತೆ (ಪಾಳಿ)', 'jayanagar', 7, '07:00', '13:00', 12, { ...clean, ...shifts(6), venueName: 'River bank near Sample Layout' }],
    ['jay_sat2_eve', 'Saturday evening awareness walk', 'ಶನಿವಾರ ಸಂಜೆ ಜಾಗೃತಿ ನಡಿಗೆ', 'jayanagar', 7, '17:00', '18:30', 15, { ...talk, venueName: 'Shopping complex (Sample)' }],
    ['jay_sun2_garden', 'Community garden planting', 'ಸಮುದಾಯ ತೋಟದಲ್ಲಿ ಗಿಡ ನೆಡುವುದು', 'jayanagar', 8, '08:00', '11:00', 14, { ...clean, venueName: 'Community garden (Sample)' }],
    ['jay_sun2_noon', 'Cloth bag stitching circle', 'ಬಟ್ಟೆ ಚೀಲ ಹೊಲಿಯುವ ಕೂಟ', 'jayanagar', 8, '12:30', '15:30', 10, { ...workshop, skills: ['art_craft'], venueName: 'Trust office hall (Sample)' }],
    ['jay_tue2_school', 'Waste segregation talk at a school gate', 'ಶಾಲಾ ದ್ವಾರದಲ್ಲಿ ಕಸ ವಿಂಗಡಣೆ ಜಾಗೃತಿ', 'jayanagar', 10, '15:30', '16:30', 4, { ...talk, venueName: 'School gate (Sample)' }],
    ['jay_wed2_day', 'All-day lake festival stalls (shifts)', 'ಇಡೀ ದಿನದ ಕೆರೆ ಉತ್ಸವ ಮಳಿಗೆಗಳು (ಪಾಳಿ)', 'jayanagar', 11, '10:00', '16:00', 10, { ...talk, ...shifts(4), venueName: 'Lake front (Sample)' }],
    ['jay_fri2_night', 'Night street-light and litter survey', 'ರಾತ್ರಿ ಬೀದಿ ದೀಪ ಮತ್ತು ಕಸ ಸಮೀಕ್ಷೆ', 'jayanagar', 13, '18:30', '20:00', 6, { ...clean, venueName: 'Main road (Sample)' }],
    ['bas_temple', 'Temple tank clean-up', 'ದೇವಸ್ಥಾನದ ಕಲ್ಯಾಣಿ ಸ್ವಚ್ಛತೆ', 'basavanagudi', 0, '07:00', '10:00', 20, { ...clean, venueName: 'Temple tank (Sample)' }],
    ['bas_bugle', 'Hill rock garden weeding', 'ಬೆಟ್ಟದ ಕಲ್ಲು ತೋಟದ ಕಳೆ ಕೀಳುವಿಕೆ', 'basavanagudi', 3, '16:00', '18:00', 10, { ...clean, venueName: 'Rock garden (Sample)' }],
    ['bas_fair', 'Groundnut fair waste desk (shifts)', 'ಕಡಲೆಕಾಯಿ ಪರಿಷೆ ಕಸ ನಿರ್ವಹಣಾ ಕೌಂಟರ್ (ಪಾಳಿ)', 'basavanagudi', 9, '09:00', '15:00', 12, { ...talk, ...shifts(4), venueName: 'Fair grounds (Sample)' }],
    ['jpn_lake', 'Lake bund plastic clean-up', 'ಕೆರೆ ಏರಿ ಪ್ಲಾಸ್ಟಿಕ್ ಸ್ವಚ್ಛತೆ', 'jp_nagar', 1, '07:00', '09:00', 18, { ...clean, venueName: 'Lake bund (Sample)' }],
    ['jpn_talk', 'Wet and dry waste demo for apartments', 'ಅಪಾರ್ಟ್‌ಮೆಂಟ್‌ಗಳಿಗೆ ಹಸಿ-ಒಣ ಕಸ ಪ್ರಾತ್ಯಕ್ಷಿಕೆ', 'jp_nagar', 2, '18:00', '19:00', 5, { ...talk, venueName: 'Apartment clubhouse (Sample)' }],
    ['jpn_saplings', 'Sapling planting on the 100 ft road', '100 ಅಡಿ ರಸ್ತೆಯಲ್ಲಿ ಸಸಿ ನೆಡುವುದು', 'jp_nagar', 7, '07:30', '11:30', 25, { ...clean, venueName: '100 Feet Road median (Sample)' }],
    ['btm_lake2', 'Lake inlet silt and plastic removal', 'ಕೆರೆ ಒಳಹರಿವಿನ ಹೂಳು ಮತ್ತು ಪ್ಲಾಸ್ಟಿಕ್ ತೆರವು', 'btm_layout', 1, '06:30', '10:30', 20, { ...clean, venueName: 'Lake inlet (Sample)' }],
    ['btm_poster', 'Poster making on clean lakes', 'ಸ್ವಚ್ಛ ಕೆರೆ ಕುರಿತ ಭಿತ್ತಿಚಿತ್ರ ರಚನೆ', 'btm_layout', 5, '16:00', '17:30', 10, { ...workshop, skills: ['art_craft'], venueName: 'Community hall (Sample)' }],
    ['kor_ewaste', 'E-waste collection day (shifts)', 'ಇ-ತ್ಯಾಜ್ಯ ಸಂಗ್ರಹ ದಿನ (ಪಾಳಿ)', 'koramangala', 1, '10:00', '15:00', 10, { ...talk, ...shifts(3), skills: ['logistics'], venueName: 'Apartment cluster gate (Sample)' }],
    ['kor_park', 'Park clean-up after the weekend', 'ವಾರಾಂತ್ಯದ ನಂತರ ಉದ್ಯಾನ ಸ್ವಚ್ಛತೆ', 'koramangala', 2, '07:00', '08:30', 12, { ...clean, venueName: 'Block park (Sample)' }],
    ['kor_cafe', 'Zero-waste talk at a coworking space', 'ಸಹಕಾರಿ ಕಚೇರಿಯಲ್ಲಿ ಶೂನ್ಯ ತ್ಯಾಜ್ಯ ಮಾತುಕತೆ', 'koramangala', 4, '13:00', '14:00', 4, { ...talk, venueType: 'partner_facility', venueName: 'Coworking space (Sample)' }],
    ['hsr_lake', 'Lake walking track clean-up', 'ಕೆರೆ ನಡಿಗೆ ದಾರಿ ಸ್ವಚ್ಛತೆ', 'hsr_layout', 0, '06:30', '09:00', 20, { ...clean, venueName: 'Lake walking track (Sample)' }],
    ['hsr_compost', 'Apartment compost pit setup', 'ಅಪಾರ್ಟ್‌ಮೆಂಟ್ ಗೊಬ್ಬರ ಗುಂಡಿ ಸ್ಥಾಪನೆ', 'hsr_layout', 6, '09:00', '13:00', 8, { ...workshop, venueType: 'partner_facility', skills: ['logistics'], venueName: 'Apartment grounds (Sample)' }],
    ['ind_street', '100 ft road evening clean-up', '100 ಅಡಿ ರಸ್ತೆ ಸಂಜೆ ಸ್ವಚ್ಛತೆ', 'indiranagar', 0, '17:00', '19:00', 16, { ...clean, venueName: '100 Feet Road (Sample)' }],
    ['ind_trees', 'Tree census walk', 'ಮರ ಗಣತಿ ನಡಿಗೆ', 'indiranagar', 8, '07:00', '10:00', 12, { ...clean, skills: ['computers'], venueName: 'Double Road (Sample)' }],
    ['wfd_lake', 'Lake bund planting', 'ಕೆರೆ ಏರಿಯಲ್ಲಿ ಗಿಡ ನೆಡುವುದು', 'whitefield', 1, '07:00', '12:00', 30, { ...clean, ...shifts(10), venueName: 'Lake bund (Sample)' }],
    ['wfd_office', 'Lunchtime waste audit at a tech park', 'ತಂತ್ರಜ್ಞಾನ ಉದ್ಯಾನದಲ್ಲಿ ಮಧ್ಯಾಹ್ನ ಕಸ ಪರಿಶೀಲನೆ', 'whitefield', 3, '12:30', '14:00', 6, { ...talk, venueType: 'partner_facility', venueName: 'Tech park food court (Sample)' }],
    ['mal_market', 'Flower market waste clean-up', 'ಹೂವಿನ ಮಾರುಕಟ್ಟೆ ಕಸ ಸ್ವಚ್ಛತೆ', 'malleshwaram', 1, '06:00', '08:00', 15, { ...clean, venueName: '8th Cross market (Sample)' }],
    ['mal_talk', 'Clean streets street play', 'ಸ್ವಚ್ಛ ಬೀದಿ ಬೀದಿ ನಾಟಕ', 'malleshwaram', 9, '17:30', '19:00', 10, { ...talk, venueName: 'Market square (Sample)' }],
    ['raj_park', 'Park pathway repair and clean-up', 'ಉದ್ಯಾನ ದಾರಿ ದುರಸ್ತಿ ಮತ್ತು ಸ್ವಚ್ಛತೆ', 'rajajinagar', 7, '08:00', '12:00', 14, { ...clean, venueName: 'Block park (Sample)' }],
    ['yel_lake', 'Lake bird-count and litter walk', 'ಕೆರೆ ಪಕ್ಷಿ ಗಣತಿ ಮತ್ತು ಕಸ ನಡಿಗೆ', 'yelahanka', 1, '06:30', '09:30', 12, { ...clean, venueName: 'Lake road stretch (Sample)' }],
    ['yel_school', 'Garden day with a school', 'ಶಾಲೆಯೊಂದಿಗೆ ತೋಟದ ದಿನ', 'yelahanka', 12, '09:30', '15:30', 10, { ...workshop, venueType: 'partner_facility', skills: ['teaching'], venueName: 'School garden (Sample)' }],
    ['ken_grove', 'Grove mulching drive', 'ತೋಪಿನಲ್ಲಿ ಹೊದಿಕೆ ಹಾಕುವ ಅಭಿಯಾನ', 'kengeri', 2, '07:00', '09:30', 15, { ...clean, venueName: 'Satellite town grove (Sample)' }],
    ['ken_talk', 'Water saving talk at the bus stand', 'ಬಸ್ ನಿಲ್ದಾಣದಲ್ಲಿ ನೀರು ಉಳಿತಾಯ ಜಾಗೃತಿ', 'kengeri', 10, '17:00', '18:00', 6, { ...talk, venueName: 'Bus stand (Sample)' }],
  ];
  return rows.map(([id, en, kn, area, k, from, to, slots, o]) => post(`post_hasiru_${id}`, 'ngo_demo_green', {
    type: 'cleanup_drive', title: { en, kn }, area, address: `Main Road (Sample), ${area.replace('_', ' ')}`,
    startAt: at(day(k), from), endAt: at(day(k), to), slots, ...o,
  }));
}

/** Fictional volunteers who only appear in past activities (no test phone: they never log in). */
const HISTORY_VOLUNTEERS = [
  ['user_sample_vol_1', 'Divya (Sample)', 'jayanagar'], ['user_sample_vol_2', 'Imran (Sample)', 'koramangala'],
  ['user_sample_vol_3', 'Lakshmi (Sample)', 'malleshwaram'], ['user_sample_vol_4', 'Arjun (Sample)', 'whitefield'],
  ['user_sample_vol_5', 'Fathima (Sample)', 'hsr_layout'], ['user_sample_vol_6', 'Suresh (Sample)', 'kengeri'],
];

/**
 * 22 closed activities over the last 11 weeks with confirmed and no-show claims, so the admin charts (D-024) have
 * something to show. Deterministic: everything derives from the row index.
 */
function buildHistory(post, now, at) {
  const rows = [ // [ngoId, type, area, startHm, endHm]
    ['ngo_demo_green', 'cleanup_drive', 'jayanagar', '07:00', '10:00'], ['ngo_sample_jeeva', 'blood_camp', 'koramangala', '09:00', '13:00'],
    ['ngo_sample_arogya', 'awareness_campaign', 'malleshwaram', '10:00', '12:00'], ['ngo_sample_kere', 'cleanup_drive', 'whitefield', '06:30', '09:30'],
    ['ngo_sample_hiriyara', 'group_session', 'hsr_layout', '15:00', '17:00'], ['ngo_sample_paschima', 'cleanup_drive', 'kengeri', '07:00', '11:00'],
  ];
  const posts = [];
  const claims = [];
  for (let i = 0; i < 22; i += 1) {
    const [ngoId, type, area, s, e] = rows[i % rows.length];
    const day = new Date(now.getTime() + 5.5 * 3600000 - (3 + i * 3.5) * 86400000).toISOString().slice(0, 10); // every 3–4 days, newest 3 days ago
    const startAt = at(day, s);
    const endAt = at(day, e);
    const hours = (endAt - startAt) / 3600000;
    const extra = type === 'blood_camp' ? { venueType: 'partner_facility', venueName: 'Lakeside Blood Centre (Sample)', partnerBloodCentre: 'Lakeside Blood Centre (Sample)' }
      : type === 'group_session' ? { audience: 'seniors', staffPresent: true, venueType: 'ngo_premises', venueName: 'Seniors day centre (Sample)' }
        : { venueName: 'Community ground (Sample)' };
    const n = 2 + ((i * 3) % 5); // 2–6 volunteers
    const id = `post_history_${i + 1}`;
    posts.push(post(id, ngoId, {
      type, title: { en: `Past ${type.replace('_', ' ')} ${i + 1} (Sample)` }, address: 'Main Road (Sample)', area,
      startAt, endAt, slots: 10, slotsTaken: n, status: 'closed', createdAt: new Date(startAt.getTime() - 10 * 86400000), ...extra,
    }));
    for (let k = 0; k < n; k += 1) {
      const [uid, name] = HISTORY_VOLUNTEERS[(i + k) % HISTORY_VOLUNTEERS.length];
      const noShow = (i + k) % 7 === 0;
      claims.push([`claim_history_${i + 1}_${k + 1}`, {
        postId: id, ngoId, uid, volunteerName: name.replace(' (Sample)', ''), status: noShow ? 'no_show' : 'confirmed',
        bookedAt: new Date(startAt.getTime() - (2 + k) * 86400000), startAt, endAt, area, type, title: posts.at(-1)[1].title,
        ...(noShow ? { decidedAt: endAt } : { checkedInAt: startAt, checkedOutAt: endAt, confirmedAt: endAt, decidedAt: endAt, confirmedBy: 'user_ngo_staff', hours }),
      }]);
    }
  }
  return { posts, claims };
}
