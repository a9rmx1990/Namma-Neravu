// Integration: Cloud Function handlers against the Firestore emulator (run via `npm run test:integration`).
import { describe, it, expect, beforeEach } from 'vitest';

process.env.CHECKIN_SECRET = 'integration-secret';
const { db, snapData } = await import('../functions/src/db.js');
const { writeSeed } = await import('../scripts/seed-data.mjs');
const { createPost, updatePost, cancelPost } = await import('../functions/src/posts.js');
const { createRequest, linkRequestToPost, trackRequest } = await import('../functions/src/requests.js');
const { claimSlot, cancelClaim, updateCapacity } = await import('../functions/src/claims.js');
const { issueCheckinToken, checkIn, checkOut } = await import('../functions/src/checkin.js');
const { confirmAttendance, confirmClaim } = await import('../functions/src/confirm.js');
const { ensureUser, updateProfile } = await import('../functions/src/profile.js');
const { submitNgo, verifyNgo } = await import('../functions/src/ngos.js');
const { notify, markNotificationsRead, onPostPublished } = await import('../functions/src/notify.js');
const { sendReminders, autoCheckout, aggregateNeedMap, aggregateVolunteerMap, snapshotCommunityMap } = await import('../functions/src/jobs.js');
const { verifyCaller } = await import('../functions/src/verify.js');
const { narrateCommunityMap } = await import('../functions/src/narrate.js');
const { draftPost } = await import('../functions/src/draft.js');
const { generatePoster, posterBucket } = await import('../functions/src/poster.js');
const { getAuth } = await import('firebase-admin/auth');
const { initializeApp: initAdmin } = await import('firebase-admin/app'); // root copy: separate from functions/node_modules

const NOW = new Date('2026-12-11T18:00:00+05:30'); // Friday; demo Saturday is 2026-12-12
const SAT = (hm) => new Date(`2026-12-12T${hm}:00+05:30`);
const as = (uid, now = NOW) => ({ uid, now });
const staff = as('user_ngo_staff');
const vol = as('user_vol_new');
const get = async (path) => (await db.doc(path).get()).data();

const cleanup = {
  type: 'cleanup_drive', audience: 'public', title: { en: 'River clean-up', kn: 'ನದಿ ಸ್ವಚ್ಛತೆ' }, venueName: 'River bank (Sample)',
  description: { en: 'Pick plastic along the bank.', kn: 'ದಂಡೆಯ ಪ್ಲಾಸ್ಟಿಕ್ ತೆಗೆಯಿರಿ.' }, languages: ['en', 'kn'], safetyChecklist: ['gloves'],
  address: 'Ring Road (Sample)', area: 'jayanagar', venueType: 'public_place', slots: 20,
  startAt: '2026-12-12T07:00:00+05:30', endAt: '2026-12-12T10:00:00+05:30', skills: ['cleanup'],
};
const expectCode = (p, code) => expect(p).rejects.toMatchObject({ code });

beforeEach(async () => {
  await writeSeed(db, NOW);
});

describe('createPost (S1–S4)', () => {
  it('publishes a valid post from a request and moves the request to posted', async () => {
    const { postId, status } = await createPost({ ...cleanup, requestId: 'req_demo_river' }, staff);
    expect(status).toBe('published');
    expect(await get('requests/req_demo_river')).toMatchObject({ status: 'posted', postId });
    expect((await get(`posts/${postId}`)).slotsTaken).toBe(0);
  });
  it('S1: the applicant of an unverified NGO is still a volunteer: no publishing, no drafts (D-028)', async () => {
    await expectCode(createPost(cleanup, as('user_ngo_pending')), 'FORBIDDEN_ROLE');
    await expectCode(createPost({ ...cleanup, saveAsDraft: true }, as('user_ngo_pending')), 'FORBIDDEN_ROLE');
  });
  it('S2: slots < 2', () => expectCode(createPost({ ...cleanup, slots: 1 }, staff), 'GROUP_ONLY'));
  it('S3: children without staff', () => expectCode(createPost({ ...cleanup, audience: 'children' }, staff), 'STAFF_REQUIRED'));
  it('S4: blood camp without partner', () => expectCode(createPost({ ...cleanup, type: 'blood_camp' }, staff), 'BLOOD_PARTNER_REQUIRED'));
  it('volunteers cannot post', () => expectCode(createPost(cleanup, vol), 'FORBIDDEN_ROLE'));
  it('INVALID_INPUT lists bad fields', () => expect(createPost({ ...cleanup, area: 'mars' }, staff)).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { fields: ['area'] } }));
});

describe('claimSlot', () => {
  it('books a slot, increments slotsTaken and moves request to volunteers_found', async () => {
    const { postId } = await createPost({ ...cleanup, requestId: 'req_demo_river' }, staff);
    const { claimId } = await claimSlot({ postId }, vol);
    expect(await get(`claims/${claimId}`)).toMatchObject({ status: 'booked', uid: 'user_vol_new', volunteerName: 'Asha' });
    expect((await get(`posts/${postId}`)).slotsTaken).toBe(1);
    expect((await get('requests/req_demo_river')).status).toBe('volunteers_found');
  });
  it('last-slot race: two simultaneous claims → exactly one allocated, the other waitlisted (D-019)', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 2 }, staff);
    await claimSlot({ postId }, vol);
    await ensureUser({}, as('racer'));
    await db.doc('users/racer').update({ displayName: 'Racer' });
    const results = await Promise.allSettled([claimSlot({ postId }, as('user_vol_regular')), claimSlot({ postId }, as('racer'))]);
    expect(results.map((r) => r.value.status).sort()).toEqual(['booked', 'waitlisted']);
    expect(await get(`posts/${postId}`)).toMatchObject({ slotsTaken: 2, status: 'full' });
  });
  it('rejects duplicate, clash, limit and not-open', async () => {
    const { postId } = await createPost(cleanup, staff);
    await claimSlot({ postId }, vol);
    await expectCode(claimSlot({ postId }, vol), 'ALREADY_CLAIMED');
    await expectCode(claimSlot({ postId: 'post_demo_blood' }, vol), 'TIME_CLASH');
    await db.doc('users/user_vol_regular').update({ 'reliability.events': [{ type: 'no_show', at: NOW }, { type: 'no_show', at: NOW }, { type: 'no_show', at: NOW }] });
    await expectCode(claimSlot({ postId }, as('user_vol_regular')), 'CLAIM_LIMIT');
    const draft = await createPost({ ...cleanup, audience: 'children', saveAsDraft: true }, staff); // S3 fails → stays a draft
    await expectCode(claimSlot({ postId: draft.postId }, vol), 'POST_NOT_OPEN');
  });
  it('cancel ≥ 3 h is free and frees the slot; < 3 h is late and recorded privately', async () => {
    const { postId } = await createPost(cleanup, staff);
    const a = await claimSlot({ postId }, vol);
    expect(await cancelClaim({ claimId: a.claimId }, vol)).toEqual({ cancelType: 'free', promoted: 0 });
    expect((await get(`posts/${postId}`)).slotsTaken).toBe(0);
    const b = await claimSlot({ postId }, vol);
    expect(await cancelClaim({ claimId: b.claimId }, as('user_vol_new', SAT('05:00')))).toEqual({ cancelType: 'late', promoted: 0 });
    expect((await get('users/user_vol_new')).reliability.events).toHaveLength(1);
  });
});

describe('check-in → confirm → passport (demo path)', () => {
  it('runs the full demo path', async () => {
    const { postId } = await createPost({ ...cleanup, requestId: 'req_demo_river' }, staff);
    const { claimId } = await claimSlot({ postId }, vol);
    const { token, manualCode } = await issueCheckinToken({ postId }, staff);
    expect(manualCode).toMatch(/^[A-Z2-9]{6}$/);
    expect(await checkIn({ token }, as('user_vol_new', SAT('07:05')))).toMatchObject({ claimId, status: 'checked_in' });
    await expectCode(checkIn({ token }, as('user_vol_new', SAT('07:06'))), 'ALREADY_CHECKED_IN');
    expect(await checkOut({ claimId }, as('user_vol_new', SAT('10:05')))).toMatchObject({ status: 'checked_out', minutes: 180 });
    expect(await confirmAttendance({ postId, outcomes: [{ claimId, outcome: 'helped' }] }, as('user_ngo_staff', SAT('10:10')))).toEqual({ confirmed: 1, noShows: 0 });
    expect(await get(`claims/${claimId}`)).toMatchObject({ status: 'confirmed', hours: 3 });
    expect((await get('users/user_vol_new')).passport).toMatchObject({ confirmedHours: 3, activities: 1, badges: ['area:jayanagar', 'type:cleanup_drive'] });
    expect((await get(`posts/${postId}`)).status).toBe('closed');
    expect(await trackRequest({ token: 'demo-river-track-0001' })).toMatchObject({ status: 'done' });
  });
  it('checkIn rejects not booked, expired, tampered and wrong manual code', async () => {
    const { postId } = await createPost(cleanup, staff);
    const { token, manualCode } = await issueCheckinToken({ postId }, staff);
    await expectCode(checkIn({ token }, as('user_vol_new', SAT('07:05'))), 'NOT_BOOKED');
    await claimSlot({ postId }, vol);
    await expectCode(checkIn({ token }, as('user_vol_new', SAT('11:00'))), 'TOKEN_EXPIRED');
    await expectCode(checkIn({ token: `${token}x` }, as('user_vol_new', SAT('07:05'))), 'TOKEN_INVALID');
    await expectCode(checkIn({ postId, manualCode: 'AAAAAA' }, as('user_vol_new', SAT('07:05'))), 'TOKEN_INVALID');
    expect(await checkIn({ postId, manualCode: manualCode.toLowerCase() }, as('user_vol_new', SAT('07:05')))).toMatchObject({ status: 'checked_in' });
  });
  it('demo switch: early check-in only on the Functions emulator with DEMO_ANYTIME_CHECKIN, recorded at the start', async () => {
    const { postId } = await createPost(cleanup, staff); // Saturday 07:00–10:00, NOW is Friday 18:00
    const { claimId } = await claimSlot({ postId }, vol);
    const { token } = await issueCheckinToken({ postId }, staff);
    const env = { ...process.env };
    try {
      process.env.DEMO_ANYTIME_CHECKIN = 'true'; // flag alone (no emulator) does nothing
      delete process.env.FUNCTIONS_EMULATOR;
      await expectCode(checkIn({ token }, vol), 'TOKEN_EXPIRED');
      process.env.FUNCTIONS_EMULATOR = 'true';
      expect(await checkIn({ token }, vol)).toMatchObject({ status: 'checked_in' });
      expect((await get(`claims/${claimId}`)).checkedInAt.toDate()).toEqual(SAT('07:00'));
      await checkOut({ claimId }, vol); // still Friday: hours fall back to the planned 3
      expect(await confirmAttendance({ postId, outcomes: [{ claimId, outcome: 'helped' }] }, staff)).toEqual({ confirmed: 1, noShows: 0 });
      expect((await get(`claims/${claimId}`)).hours).toBe(3);
    } finally {
      process.env = env;
    }
  });
  it('confirmAttendance: only staff of that NGO; absent → no_show privately; hours capped at 8', async () => {
    const { postId } = await createPost({ ...cleanup, endAt: '2026-12-12T20:00:00+05:30' }, staff);
    const a = await claimSlot({ postId }, vol);
    const b = await claimSlot({ postId }, as('user_vol_regular'));
    const { token } = await issueCheckinToken({ postId }, staff);
    await checkIn({ token }, as('user_vol_new', SAT('07:00')));
    await expectCode(confirmAttendance({ postId, outcomes: [{ claimId: a.claimId, outcome: 'helped' }] }, as('user_ngo_pending')), 'FORBIDDEN_ROLE');
    await confirmAttendance({ postId, outcomes: [{ claimId: a.claimId, outcome: 'helped' }, { claimId: b.claimId, outcome: 'absent' }] }, staff);
    expect((await get(`claims/${a.claimId}`)).hours).toBe(8);
    expect((await get(`claims/${b.claimId}`)).status).toBe('no_show');
    const regular = await get('users/user_vol_regular');
    expect(regular.passport.confirmedHours).toBe(12); // seed history unchanged, no negative fields (S12)
    expect(regular.reliability.events).toHaveLength(1);
  });
});

describe('requests', () => {
  it('trackRequest returns only category, area, status, updatedAt (S13)', async () => {
    const r = await trackRequest({ token: 'demo-river-track-0001' });
    expect(Object.keys(r).sort()).toEqual(['area', 'category', 'status', 'updatedAt']);
    await expectCode(trackRequest({ token: 'no-such-token-000000' }), 'REQUEST_NOT_FOUND');
  });
  it('createRequest rejects phone numbers and returns an unguessable link', async () => {
    await expectCode(createRequest({ category: 'cleanup', area: 'jayanagar', description: 'Call 9876543210' }, staff), 'CONTACT_DETAILS_NOT_ALLOWED');
    const { requestId, trackingUrl } = await createRequest({ category: 'cleanup', area: 'jayanagar', description: 'Drain blocked' }, staff);
    expect(trackingUrl).toMatch(/^\/track\/[A-Za-z0-9_-]{22,}$/);
    expect((await get(`requests/${requestId}`)).status).toBe('received');
  });
  it('linkRequestToPost works only within the same NGO', async () => {
    const { postId } = await createPost(cleanup, staff);
    await expectCode(linkRequestToPost({ requestId: 'req_sample_posted', postId }, staff), 'FORBIDDEN_ROLE');
    expect(await linkRequestToPost({ requestId: 'req_demo_river', postId }, staff)).toEqual({ status: 'posted' });
  });
  it('cancelPost frees volunteers without penalty and closes the request', async () => {
    const { postId } = await createPost({ ...cleanup, requestId: 'req_demo_river' }, staff);
    const { claimId } = await claimSlot({ postId }, vol);
    await cancelPost({ postId }, staff);
    expect(await get(`claims/${claimId}`)).toMatchObject({ status: 'cancelled', cancelType: 'free' });
    expect((await get('requests/req_demo_river')).status).toBe('closed');
  });
});

describe('profile + NGO onboarding', () => {
  it('ensureUser creates a volunteer once; updateProfile stores geohash(5) only (S11)', async () => {
    expect(await ensureUser({}, as('newbie'))).toEqual({ role: 'volunteer', created: true });
    expect(await ensureUser({}, as('newbie'))).toEqual({ role: 'volunteer', created: false });
    await updateProfile({ displayName: 'Nisha', homeArea: 'jayanagar', lat: 12.9251234, lng: 77.5931234, skills: ['music'] }, as('newbie'));
    const u = await get('users/newbie');
    expect(u.homeGeohash).toHaveLength(5);
    expect(u).not.toHaveProperty('lat');
  });
  it('submitNgo → pending (applicant stays a volunteer), verifyNgo (admin only) → verified, applicant becomes staff and can publish (D-028)', async () => {
    await ensureUser({}, as('founder'));
    const { ngoId } = await submitNgo({ name: 'Test Trust (Sample)', pan: 'ABCDE1234F', darpanId: 'KA/2026/0000101', address: '1 Road (Sample)', area: 'kengeri' }, as('founder'));
    expect(await get('users/founder')).toMatchObject({ role: 'volunteer', ngoId });
    await expectCode(createPost({ ...cleanup, area: 'kengeri' }, as('founder')), 'FORBIDDEN_ROLE');
    await expectCode(createRequest({ category: 'cleanup', area: 'kengeri', description: 'Drain blocked' }, as('founder')), 'FORBIDDEN_ROLE');
    await expectCode(verifyNgo({ ngoId, decision: 'verified' }, staff), 'FORBIDDEN_ROLE');
    await verifyNgo({ ngoId, decision: 'verified' }, as('user_admin'));
    expect((await get('users/founder')).role).toBe('ngo_staff');
    expect(await createPost({ ...cleanup, area: 'kengeri' }, as('founder'))).toMatchObject({ status: 'published' });
    expect((await get(`ngos/${ngoId}`))).not.toHaveProperty('pan');
  });
});

describe('admin NGO decisions (verifyNgo state machine, D-024)', () => {
  const admin = as('user_admin');
  const pendingId = 'ngo_demo_pending';
  const ngoNotes = async (uid) => (await db.collection(`users/${uid}/notifications`).get()).docs.map((d) => d.data().kind);
  it('needs a reason to reject or suspend; only allowed transitions', async () => {
    await expect(verifyNgo({ ngoId: pendingId, decision: 'rejected', note: '  ' }, admin)).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { fields: ['note'] } });
    await expectCode(verifyNgo({ ngoId: pendingId, decision: 'suspended', note: 'x' }, admin), 'INVALID_TRANSITION');
    await expectCode(verifyNgo({ ngoId: 'ngo_demo_green', decision: 'verified' }, admin), 'INVALID_TRANSITION');
    await expectCode(verifyNgo({ ngoId: 'nope', decision: 'verified' }, admin), 'NGO_NOT_FOUND');
    await verifyNgo({ ngoId: pendingId, decision: 'rejected', note: 'Darpan ID does not match' }, admin);
    expect(await get(`ngos/${pendingId}`)).toMatchObject({ status: 'rejected', reviewNote: 'Darpan ID does not match', reviewedBy: 'user_admin' });
    await expectCode(verifyNgo({ ngoId: pendingId, decision: 'verified' }, admin), 'INVALID_TRANSITION');
    expect(await ngoNotes('user_ngo_pending')).toContain('ngoRejected');
  });
  it('two admins at once: approve vs reject on the same pending NGO → exactly one wins, the other gets NGO_CHANGED', async () => {
    await db.doc('users/admin2').set({ role: 'admin', displayName: 'Admin Two (Sample)' });
    const r = await Promise.allSettled([
      verifyNgo({ ngoId: pendingId, decision: 'verified', expectedStatus: 'pending' }, admin),
      verifyNgo({ ngoId: pendingId, decision: 'rejected', note: 'Documents unclear', expectedStatus: 'pending' }, as('admin2')),
    ]);
    const won = r.filter((x) => x.status === 'fulfilled');
    expect(won).toHaveLength(1);
    expect(r.find((x) => x.status === 'rejected').reason.code).toBe('NGO_CHANGED');
    expect((await get(`ngos/${pendingId}`)).status).toBe(won[0].value.status);
    expect((await db.collection('auditLog').where('event', '==', 'ngo_verified').where('subjectId', '==', pendingId).get()).size).toBe(1);
  });
  it('two admins both approving: one succeeds, the second sees NGO_CHANGED (no duplicate notification)', async () => {
    await db.doc('users/admin2').set({ role: 'admin', displayName: 'Admin Two (Sample)' });
    const r = await Promise.allSettled([admin, as('admin2')].map((c) => verifyNgo({ ngoId: pendingId, decision: 'verified', expectedStatus: 'pending' }, c)));
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((await ngoNotes('user_ngo_pending')).filter((k) => k === 'ngoVerified')).toHaveLength(1);
  });
  it('suspend cancels the NGO\'s open posts, releases claims, closes requests and notifies; reinstate restores posting', async () => {
    const { postId } = await createPost({ ...cleanup, requestId: 'req_demo_river' }, staff);
    const { postId: draftId } = await createPost({ ...cleanup, type: 'blood_camp', saveAsDraft: true }, staff);
    const { claimId } = await claimSlot({ postId }, vol);
    const res = await verifyNgo({ ngoId: 'ngo_demo_green', decision: 'suspended', note: 'Complaint under review', expectedStatus: 'verified' }, admin);
    expect(res.postsCancelled).toBeGreaterThanOrEqual(3); // new post, draft, seeded upcoming posts
    expect((await get(`posts/${postId}`)).status).toBe('cancelled');
    expect((await get(`posts/${draftId}`)).status).toBe('cancelled');
    expect((await get('posts/post_past_1')).status).not.toBe('cancelled'); // finished activities keep their history
    expect((await get(`claims/${claimId}`)).status).toBe('cancelled');
    expect((await get('requests/req_demo_river')).status).toBe('closed');
    expect(await ngoNotes('user_vol_new')).toContain('postCancelled');
    expect(await ngoNotes('user_ngo_staff')).toContain('ngoSuspended');
    await expectCode(createPost(cleanup, staff), 'NGO_NOT_VERIFIED');
    await verifyNgo({ ngoId: 'ngo_demo_green', decision: 'verified', expectedStatus: 'suspended' }, admin);
    expect(await createPost(cleanup, staff)).toMatchObject({ status: 'published' });
  });
  it('suspend vs createPost race: never leaves a published post for a suspended NGO', async () => {
    const r = await Promise.allSettled([
      createPost(cleanup, staff),
      verifyNgo({ ngoId: 'ngo_demo_green', decision: 'suspended', note: 'Complaint under review' }, admin),
    ]);
    expect(r[1].status).toBe('fulfilled');
    if (r[0].status === 'rejected') expect(r[0].reason.code).toBe('NGO_NOT_VERIFIED');
    const open = await db.collection('posts').where('ngoId', '==', 'ngo_demo_green').where('status', 'in', ['published', 'full', 'draft']).get();
    expect(open.size).toBe(0);
  });
  it('a suspended NGO cannot log or link requests, issue check-in QR codes or change capacity', async () => {
    const { postId } = await createPost(cleanup, staff);
    await verifyNgo({ ngoId: 'ngo_demo_green', decision: 'suspended', note: 'Complaint under review' }, admin);
    await expectCode(createRequest({ category: 'cleanup', area: 'jayanagar', description: 'Drain blocked' }, staff), 'NGO_NOT_VERIFIED');
    await expectCode(linkRequestToPost({ requestId: 'req_demo_river', postId }, staff), 'NGO_NOT_VERIFIED');
    await expectCode(issueCheckinToken({ postId }, staff), 'POST_NOT_OPEN');
    await expectCode(updateCapacity({ postId, slots: 10 }, staff), 'INVALID_TRANSITION');
    await expectCode(createRequest({ category: 'cleanup', area: 'koramangala', description: 'Park litter' }, as('user_ngo_pending')), 'FORBIDDEN_ROLE'); // applicant: still a volunteer (D-028)
  });
  it('a rejected NGO resubmits → same NGO back to pending; a pending or verified NGO cannot', async () => {
    const form = { name: 'Kiran Seva Collective (Sample)', pan: 'ABCDE1234F', darpanId: 'KA/2026/0000102', address: '2 Road (Sample)', area: 'koramangala' };
    await expectCode(submitNgo(form, as('user_ngo_pending')), 'INVALID_TRANSITION');
    await verifyNgo({ ngoId: pendingId, decision: 'rejected', note: 'Darpan ID missing' }, admin);
    expect(await submitNgo(form, as('user_ngo_pending'))).toEqual({ ngoId: pendingId, status: 'pending' });
    expect(await get(`ngos/${pendingId}`)).toMatchObject({ status: 'pending', staffUids: ['user_ngo_pending'] });
    expect((await get(`ngos/${pendingId}/private/details`)).darpanId).toBe('KA/2026/0000102');
    await expectCode(submitNgo(form, staff), 'INVALID_TRANSITION');
  });
});

const notes = async (uid) => (await db.collection(`users/${uid}/notifications`).get()).docs.map((d) => d.data());
const postDoc = async (id) => snapData(await db.doc(`posts/${id}`).get());

describe('notifications (T1–T2)', () => {
  it('notify writes an unread notification, caps at 3 a day, markNotificationsRead clears them', async () => {
    for (let i = 0; i < 4; i += 1) await notify('user_vol_new', 'newPost', { postId: `p${i}` }, NOW);
    const written = await notes('user_vol_new');
    expect(written).toHaveLength(3);
    expect(written[0]).toMatchObject({ kind: 'newPost', read: false });
    expect(await markNotificationsRead({}, vol)).toEqual({ marked: 3 });
    expect((await notes('user_vol_new')).every((n) => n.read)).toBe(true);
    await expectCode(markNotificationsRead({}, { now: NOW }), 'UNAUTHENTICATED');
  });
  it('onPostPublished notifies the Jayanagar volunteer, not Whitefield, never the poster; drafts never; opt-out respected', async () => {
    await db.doc('users/vol_far').set({ role: 'volunteer', displayName: 'Far (Sample)', homeArea: 'whitefield', homeGeohash: 'tdr4p', notifyOptIn: true });
    const { postId } = await createPost(cleanup, staff);
    const post = await postDoc(postId);
    expect(await onPostPublished(null, post, NOW)).toEqual({ notified: 1 });
    expect((await notes('user_vol_new'))[0]).toMatchObject({ kind: 'newPost', params: { postId, type: 'cleanup_drive', area: 'jayanagar' } });
    expect(await notes('vol_far')).toEqual([]);
    expect(await notes('user_ngo_staff')).toEqual([]);
    expect(JSON.stringify(await notes('user_vol_new'))).not.toMatch(/\+91|@/); // S6

    expect(await onPostPublished(null, { ...post, status: 'draft' }, NOW)).toEqual({ notified: 0 });
    expect(await onPostPublished({ status: 'full' }, post, NOW)).toEqual({ notified: 0 });
    await db.doc('users/user_vol_new').update({ notifyOptIn: false });
    expect(await onPostPublished(null, post, NOW)).toEqual({ notified: 0 });
  });
});

describe('scheduled jobs (T3–T4)', () => {
  it('sendReminders: one run → one notification per due reminder, second run → none', async () => {
    const { postId } = await createPost(cleanup, staff); // Saturday 07:00
    const { claimId } = await claimSlot({ postId }, vol);
    expect(await sendReminders(NOW)).toEqual({ sent: 1 });
    expect(await sendReminders(NOW)).toEqual({ sent: 0 });
    // Filter: with the dev Functions emulator running, the real onPostPublished trigger also adds a newPost note.
    expect((await notes('user_vol_new')).map((n) => n.kind).filter((k) => k.startsWith('reminder.'))).toEqual(['reminder.eveningBefore']);
    expect((await get(`claims/${claimId}`)).remindersSent).toEqual(['eveningBefore']);
    const early = SAT('06:00');
    expect(await sendReminders(early)).toEqual({ sent: 1 });
    expect(await sendReminders(early)).toEqual({ sent: 0 });
    expect((await get(`claims/${claimId}`)).remindersSent).toEqual(['eveningBefore', 'hourBefore']);
  });
  it('autoCheckout: checked-in claims past endAt → checked_out at endAt, audited with meta.auto', async () => {
    const { postId } = await createPost(cleanup, staff); // ends Saturday 10:00
    const { claimId } = await claimSlot({ postId }, vol);
    await db.doc(`claims/${claimId}`).update({ status: 'checked_in', checkedInAt: SAT('07:05') });
    expect(await autoCheckout(SAT('09:59'))).toEqual({ checkedOut: 0 });
    expect(await autoCheckout(SAT('10:15'))).toEqual({ checkedOut: 1 });
    const c = snapData(await db.doc(`claims/${claimId}`).get());
    expect(c).toMatchObject({ status: 'checked_out', checkedOutAt: SAT('10:00') });
    const log = await db.collection('auditLog').where('subjectId', '==', claimId).where('event', '==', 'checked_out').get();
    expect(log.docs.map((d) => d.data())).toEqual([expect.objectContaining({ actorUid: 'system', meta: { auto: true } })]);
    expect(await autoCheckout(SAT('10:30'))).toEqual({ checkedOut: 0 });
  });
});

describe('cross-role concurrency', () => {
  const live = () => ({ ...cleanup, startAt: '2026-12-11T18:20:00+05:30', endAt: '2026-12-11T20:00:00+05:30' }); // check-in window open at NOW
  it('confirmAttendance rejects a stale list (someone checked in after it loaded) instead of stranding them', async () => {
    const { postId } = await createPost(live(), staff);
    const { claimId: a } = await claimSlot({ postId }, vol);
    const { claimId: b } = await claimSlot({ postId }, as('user_vol_regular'));
    const { manualCode } = await issueCheckinToken({ postId }, staff);
    await checkIn({ postId, manualCode }, vol);
    // The NGO's screen showed only Asha; Ravi's open claim makes the list stale.
    await expectCode(confirmAttendance({ postId, outcomes: [{ claimId: a, outcome: 'helped' }] }, staff), 'ATTENDANCE_CHANGED');
    expect((await get(`posts/${postId}`)).status).toBe('published');
    await checkIn({ postId, manualCode }, as('user_vol_regular'));
    expect(await confirmAttendance({ postId, outcomes: [{ claimId: b, outcome: 'helped' }, { claimId: a, outcome: 'helped' }] }, staff)).toEqual({ confirmed: 2, noShows: 0 });
    await expectCode(confirmAttendance({ postId, outcomes: [{ claimId: a, outcome: 'helped' }] }, staff), 'INVALID_TRANSITION'); // closed now
  });
  it('autoCheckout never overwrites a claim confirmed after its query (per-claim transaction)', async () => {
    const { postId } = await createPost(cleanup, staff);
    const { claimId } = await claimSlot({ postId }, vol);
    await db.doc(`claims/${claimId}`).update({ status: 'checked_in', checkedInAt: SAT('07:05') });
    const confirmedMeanwhile = confirmAttendance({ postId, outcomes: [{ claimId, outcome: 'helped' }] }, as('user_ngo_staff', SAT('10:05')));
    const [r] = await Promise.all([autoCheckout(SAT('10:15')), confirmedMeanwhile]);
    const c = await get(`claims/${claimId}`);
    expect(['confirmed']).toContain(c.status); // confirm wins whichever ran first: checked_out is still confirmable
    expect(r.checkedOut).toBeLessThanOrEqual(1);
  });
});

// Many simultaneous transactions: the emulator serialises their retries, so these can pass the 20 s default on a busy machine.
describe('smart allocation (D-019)', { timeout: 60000 }, () => {
  const vols = async (n, prefix = 'v') => {
    const ids = Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
    await Promise.all(ids.map((id) => db.doc(`users/${id}`).set({ role: 'volunteer', displayName: `${id} (Sample)`, reliability: { events: [] } })));
    return ids;
  };
  const claimsOf = async (postId) => (await db.collection('claims').where('postId', '==', postId).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const five = { ...cleanup, slots: 5 };

  it('3+5: ten simultaneous applications for 5 places → exactly 5 allocated; seq 1–10 unique; FIFO = seq order', async () => {
    const { postId } = await createPost(five, staff);
    const ids = await vols(10);
    const res = await Promise.all(ids.map((id) => claimSlot({ postId }, as(id))));
    const claims = await claimsOf(postId);
    expect(claims.filter((c) => c.status === 'booked')).toHaveLength(5);
    expect(claims.map((c) => c.seq).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(claims.filter((c) => c.status === 'booked').every((c) => c.seq <= 5)).toBe(true); // first five serialized = allocated
    expect(claims.filter((c) => c.status === 'waitlisted').map((c) => [c.seq, c.queuePosition]).sort((a, b) => a[0] - b[0])).toEqual([[6, 1], [7, 2], [8, 3], [9, 4], [10, 5]]);
    expect(res.filter((r) => r.status === 'booked')).toHaveLength(5);
    expect(await get(`posts/${postId}`)).toMatchObject({ slotsTaken: 5, status: 'full', appSeq: 10 });
  });
  it('4: a duplicate application (even simultaneous) is rejected', async () => {
    const { postId } = await createPost(five, staff);
    const r = await Promise.allSettled([claimSlot({ postId }, vol), claimSlot({ postId }, vol)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(r.find((x) => x.status === 'rejected').reason.code).toBe('ALREADY_CLAIMED');
    expect(await claimsOf(postId)).toHaveLength(1);
  });
  it('D-021: 4 needed for 4 hours; the 4th can stay 2 hours → the first waitlisted gets only the other 2', async () => {
    const shift = { ...cleanup, slots: 4, startAt: '2026-12-12T10:00:00+05:30', endAt: '2026-12-12T14:00:00+05:30', staffing: { mode: 'shifts', perSlot: 4 } };
    const { postId } = await createPost(shift, staff);
    const ids = await vols(10);
    const avail = (to) => ({ availableFrom: '2026-12-12T10:00:00+05:30', availableTo: `2026-12-12T${to}:00+05:30` });
    for (const id of ids) await claimSlot({ postId, ...avail(id === 'v4' ? '12:00' : '14:00') }, as(id)); // FIFO = this order
    const c = Object.fromEntries((await claimsOf(postId)).map((x) => [x.uid, x]));
    expect(['v1', 'v2', 'v3', 'v4', 'v5'].map((id) => c[id].status)).toEqual(Array(5).fill('booked'));
    expect([c.v4.startAt.toDate(), c.v4.endAt.toDate()]).toEqual([SAT('10:00'), SAT('12:00')]);
    expect([c.v5.startAt.toDate(), c.v5.endAt.toDate()]).toEqual([SAT('12:00'), SAT('14:00')]);
    expect(['v6', 'v7', 'v8', 'v9', 'v10'].map((id) => [c[id].status, c[id].queuePosition])).toEqual([1, 2, 3, 4, 5].map((n) => ['waitlisted', n]));
    expect(await get(`posts/${postId}`)).toMatchObject({ status: 'full', slotsTaken: 5 });
    await cancelClaim({ claimId: c.v5.id }, as('v5')); // v6 is next in line and takes just those 2 hours
    const v6 = (await claimsOf(postId)).find((x) => x.uid === 'v6');
    expect([v6.status, v6.startAt.toDate(), v6.endAt.toDate()]).toEqual(['booked', SAT('12:00'), SAT('14:00')]);
    expect((await notes('v6')).map((n) => n.kind)).toContain('promoted');
  });
  it('D-021: ten simultaneous applications for a 4-per-hour shift post → exactly 4 allocated, the first four by seq', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 4, startAt: '2026-12-12T10:00:00+05:30', endAt: '2026-12-12T12:00:00+05:30', staffing: { mode: 'shifts', perSlot: 4 } }, staff);
    const ids = await vols(10, 's');
    await Promise.all(ids.map((id) => claimSlot({ postId, availableFrom: '2026-12-12T10:00:00+05:30', availableTo: '2026-12-12T12:00:00+05:30' }, as(id))));
    const c = await claimsOf(postId);
    expect(c.filter((x) => x.status === 'booked').map((x) => x.seq).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
    expect(c.filter((x) => x.status === 'waitlisted').map((x) => x.queuePosition).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('updateCapacity: never more people than needed; a raise promotes the next in line', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 3 }, staff);
    const ids = await vols(4, 'u');
    for (const id of ids) await claimSlot({ postId }, as(id));
    await expectCode(updateCapacity({ postId, slots: 2 }, staff), 'INVALID_INPUT'); // 3 already allocated
    await expectCode(updateCapacity({ postId, slots: 4 }, vol), 'FORBIDDEN_ROLE');
    expect(await updateCapacity({ postId, slots: 4 }, staff)).toEqual({ slots: 4, promoted: 1, gaps: 0 });
    expect((await claimsOf(postId)).find((c) => c.uid === 'u4')).toMatchObject({ status: 'booked' });
  });
  it('9: an allocated volunteer cancels → the earliest waitlisted volunteer is promoted; positions renumber', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 2 }, staff);
    const ids = await vols(4);
    const [a] = await Promise.all([claimSlot({ postId }, as(ids[0]))]);
    for (const id of ids.slice(1)) await claimSlot({ postId }, as(id));
    expect(await cancelClaim({ claimId: a.claimId }, as(ids[0]))).toEqual({ cancelType: 'free', promoted: 1 });
    const c = await claimsOf(postId);
    expect(c.find((x) => x.uid === 'v3')).toMatchObject({ status: 'booked' });
    expect(c.find((x) => x.uid === 'v4')).toMatchObject({ status: 'waitlisted', queuePosition: 1 });
    expect((await get(`posts/${postId}`)).slotsTaken).toBe(2);
  });
  it('10: two activities with independent capacities process concurrent applications independently', async () => {
    const [{ postId: p1 }, { postId: p2 }] = [await createPost({ ...cleanup, slots: 3 }, staff), await createPost({ ...cleanup, slots: 4, startAt: '2026-12-13T07:00:00+05:30', endAt: '2026-12-13T10:00:00+05:30' }, staff)];
    const ids = await vols(8, 'w');
    await Promise.all(ids.flatMap((id) => [claimSlot({ postId: p1 }, as(id)), claimSlot({ postId: p2 }, as(id))]));
    expect((await claimsOf(p1)).filter((c) => c.status === 'booked')).toHaveLength(3);
    expect((await claimsOf(p2)).filter((c) => c.status === 'booked')).toHaveLength(4);
  });
});

describe('updatePost + cancelPost (T5)', () => {
  const claimsOf = async (postId) => (await db.collection('claims').where('postId', '==', postId).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const vols = async (ids) => Promise.all(ids.map((id) => db.doc(`users/${id}`).set({ role: 'volunteer', displayName: `${id} (Sample)`, reliability: { events: [] } })));
  const avail = (from, to) => ({ availableFrom: `2026-12-12T${from}:00+05:30`, availableTo: `2026-12-12T${to}:00+05:30` });

  it('edits allowed fields; rejects other NGOs, unknown fields, broken invariants and slots below allocated', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 3 }, staff);
    await vols(['e1', 'e2', 'e3']);
    for (const id of ['e1', 'e2', 'e3']) await claimSlot({ postId }, as(id));
    expect(await updatePost({ postId, changes: { venueName: 'Lake bund (Sample)' } }, staff)).toMatchObject({ status: 'full' });
    expect((await get(`posts/${postId}`)).venueName).toBe('Lake bund (Sample)');
    await expectCode(updatePost({ postId, changes: { venueName: 'x' } }, as('user_ngo_pending')), 'FORBIDDEN_ROLE');
    await expectCode(updatePost({ postId, changes: { ngoId: 'ngo_demo_pending' } }, staff), 'INVALID_INPUT');
    await expectCode(updatePost({ postId, changes: { audience: 'children', staffPresent: false } }, staff), 'STAFF_REQUIRED');
    await expectCode(updatePost({ postId, changes: { slots: 2 } }, staff), 'INVALID_INPUT'); // below the 3 allocated
    await expectCode(updatePost({ postId, changes: { slots: 1 } }, staff), 'GROUP_ONLY'); // S2 re-checked
    await expectCode(updatePost({ postId, changes: { venueName: 'x' } }, as('user_ngo_staff', SAT('08:00'))), 'INVALID_TRANSITION'); // already started
  });
  it('a time change moves booked claims and tells the volunteers', async () => {
    const { postId } = await createPost(cleanup, staff);
    const { claimId } = await claimSlot({ postId }, vol);
    await updatePost({ postId, changes: { startAt: '2026-12-12T08:00:00+05:30', endAt: '2026-12-12T11:00:00+05:30' } }, staff);
    const c = snapData(await db.doc(`claims/${claimId}`).get());
    expect([c.status, c.startAt, c.endAt]).toEqual(['booked', SAT('08:00'), SAT('11:00')]);
    expect((await notes('user_vol_new')).map((n) => n.kind)).toContain('postRescheduled');
  });
  it('shrinking the schedule releases a claim whose hours no longer fit, without penalty', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 2, startAt: '2026-12-12T10:00:00+05:30', endAt: '2026-12-12T12:00:00+05:30', staffing: { mode: 'shifts', perSlot: 2 } }, staff);
    await vols(['g1', 'g2', 'g3']);
    await claimSlot({ postId, ...avail('10:00', '12:00') }, as('g1'));
    await claimSlot({ postId, ...avail('10:00', '11:00') }, as('g2'));
    expect(await claimSlot({ postId, ...avail('11:00', '12:00') }, as('g3'))).toMatchObject({ status: 'booked' }); // fills the 11–12 gap (D-021)
    expect(await updatePost({ postId, changes: { endAt: '2026-12-12T11:00:00+05:30' } }, staff)).toEqual({ status: 'full', promoted: 0, dropped: 1, gaps: 0 });
    const c = await claimsOf(postId);
    expect(c.find((x) => x.uid === 'g1')).toMatchObject({ status: 'booked' });
    expect(c.find((x) => x.uid === 'g3')).toMatchObject({ status: 'cancelled', cancelType: 'free' });
    expect((await notes('g3')).map((n) => n.kind)).toContain('scheduleDropped');
    expect((await get(`posts/${postId}`)).slotsTaken).toBe(2);
  });
  it('a staffing change re-runs allocation: waitlisted volunteers are promoted in FIFO order', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 4, startAt: '2026-12-12T10:00:00+05:30', endAt: '2026-12-12T12:00:00+05:30', staffing: { mode: 'shifts', perSlot: 2 } }, staff);
    await vols(['f1', 'f2', 'f3', 'f4']);
    for (const id of ['f1', 'f2', 'f3', 'f4']) await claimSlot({ postId, ...avail('10:00', '12:00') }, as(id));
    expect((await claimsOf(postId)).filter((x) => x.status === 'waitlisted')).toHaveLength(2); // per-slot need met
    expect(await updatePost({ postId, changes: { staffing: { mode: 'shifts', perSlot: 3 } } }, staff)).toMatchObject({ promoted: 1, gaps: 0 });
    const c = await claimsOf(postId);
    expect(c.find((x) => x.uid === 'f3')).toMatchObject({ status: 'booked' });
    expect(c.find((x) => x.uid === 'f4')).toMatchObject({ status: 'waitlisted', queuePosition: 1 });
  });
  it('a draft can be edited and then published', async () => {
    const { postId } = await createPost({ ...cleanup, type: 'blood_camp', saveAsDraft: true }, staff);
    expect(await updatePost({ postId, changes: { partnerBloodCentre: 'City blood centre (Sample)' }, saveAsDraft: true }, staff)).toMatchObject({ status: 'draft' });
    expect(await updatePost({ postId, changes: {} }, staff)).toMatchObject({ status: 'published' });
  });
  it('cancelPost tells booked and waitlisted volunteers and writes an audit entry', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 2 }, staff);
    await vols(['c1', 'c2', 'c3']);
    for (const id of ['c1', 'c2', 'c3']) await claimSlot({ postId }, as(id));
    await cancelPost({ postId }, staff);
    for (const id of ['c1', 'c3']) expect((await notes(id)).map((n) => n.kind)).toContain('postCancelled');
    expect((await db.collection('auditLog').where('event', '==', 'post_cancelled').where('subjectId', '==', postId).get()).size).toBe(1);
  });
});

describe('confirmClaim (live per-volunteer popup)', () => {
  const setup = async () => {
    const { postId } = await createPost({ ...cleanup, requestId: 'req_demo_river' }, staff);
    await db.doc('users/p2').set({ role: 'volunteer', displayName: 'P2 (Sample)', reliability: { events: [] } });
    const a = await claimSlot({ postId }, vol);
    const b = await claimSlot({ postId }, as('p2'));
    const { token } = await issueCheckinToken({ postId }, staff);
    for (const [c, uid] of [[a, 'user_vol_new'], [b, 'p2']]) {
      await checkIn({ token }, as(uid, SAT('07:05')));
      await checkOut({ claimId: c.claimId }, as(uid, SAT('10:00')));
    }
    return { postId, a: a.claimId, b: b.claimId };
  };
  const at10 = as('user_ngo_staff', SAT('10:01'));

  it('Present: confirms one volunteer with hours + passport, stamps decidedAt, keeps the activity open, request done', async () => {
    const { postId, a } = await setup();
    expect(await confirmClaim({ claimId: a, outcome: 'helped' }, at10)).toEqual({ status: 'confirmed', hours: 3 });
    const c = snapData(await db.doc(`claims/${a}`).get());
    expect(c).toMatchObject({ status: 'confirmed', hours: 3 });
    expect(c.decidedAt).toEqual(SAT('10:01'));
    expect((await get('users/user_vol_new')).passport.confirmedHours).toBe(3);
    expect((await get(`posts/${postId}`)).status).toBe('published');
    expect((await get('requests/req_demo_river')).status).toBe('done');
  });
  it('Absent: no_show recorded privately with decidedAt; no hours', async () => {
    const { b } = await setup();
    expect(await confirmClaim({ claimId: b, outcome: 'absent' }, at10)).toEqual({ status: 'no_show', hours: 0 });
    expect(snapData(await db.doc(`claims/${b}`).get())).toMatchObject({ status: 'no_show', decidedAt: SAT('10:01') });
    expect((await get('users/p2')).reliability.events.map((e) => e.type)).toContain('no_show');
  });
  it('rejects other NGOs, volunteers, bad outcomes and a second decision', async () => {
    const { a } = await setup();
    await expectCode(confirmClaim({ claimId: a, outcome: 'helped' }, as('user_ngo_pending')), 'FORBIDDEN_ROLE');
    await expectCode(confirmClaim({ claimId: a, outcome: 'helped' }, vol), 'FORBIDDEN_ROLE');
    await expectCode(confirmClaim({ claimId: a, outcome: 'maybe' }, at10), 'INVALID_INPUT');
    await confirmClaim({ claimId: a, outcome: 'helped' }, at10);
    await expectCode(confirmClaim({ claimId: a, outcome: 'absent' }, at10), 'INVALID_TRANSITION');
  });
  it('after one-by-one decisions the bulk confirm covers only the rest, and an empty list just closes the activity', async () => {
    const { postId, a, b } = await setup();
    await confirmClaim({ claimId: a, outcome: 'helped' }, at10);
    await expectCode(confirmAttendance({ postId, outcomes: [] }, at10), 'ATTENDANCE_CHANGED'); // b still open
    await confirmClaim({ claimId: b, outcome: 'helped' }, at10);
    expect(await confirmAttendance({ postId, outcomes: [] }, at10)).toEqual({ confirmed: 0, noShows: 0 });
    expect((await get(`posts/${postId}`)).status).toBe('closed');
  });
});

describe('verifyCaller: backend checks the ID token with the Admin SDK (D-025)', () => {
  const AUTH = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
  const PROJECT = process.env.GCLOUD_PROJECT || 'demo-namma-neravu';
  const idp = async (path, body) => (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:${path}?key=fake-api-key`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })).json();
  /** The real phone flow against the Auth emulator: send code → read it → sign in → ID token. */
  const phoneIdToken = async (phoneNumber) => {
    const { sessionInfo } = await idp('sendVerificationCode', { phoneNumber, recaptchaToken: 'emulator' });
    const { verificationCodes } = await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/verificationCodes`)).json();
    const { code } = verificationCodes.filter((v) => v.phoneNumber === phoneNumber).at(-1);
    return idp('signInWithPhoneNumber', { sessionInfo, code });
  };
  it('accepts a +91 phone sign-in and returns its uid and verified phone', async () => {
    const { idToken, localId } = await phoneIdToken('+919000000077');
    expect(await verifyCaller(idToken)).toEqual({ uid: localId, phone: '+919000000077' });
  });
  it('rejects a Google sign-in, even with a verified email (D-027)', async () => {
    const { idToken } = await idp('signInWithIdp', {
      postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub: 'google-user-1', email: 'google-user-1@example.com', email_verified: true }))}&providerId=google.com`,
      requestUri: 'http://localhost', returnSecureToken: true,
    });
    await expectCode(verifyCaller(idToken), 'UNAUTHENTICATED');
  });
  it('rejects a wrong code at sign-in (no token is issued)', async () => {
    const { sessionInfo } = await idp('sendVerificationCode', { phoneNumber: '+919000000078', recaptchaToken: 'emulator' });
    const res = await idp('signInWithPhoneNumber', { sessionInfo, code: '000000' });
    expect(res.error?.message).toMatch(/INVALID_CODE/);
  });
  it('rejects a non-Indian number, a non-phone sign-in, a garbage token; no token = anonymous', async () => {
    await expectCode(verifyCaller((await phoneIdToken('+14155550100')).idToken), 'UNAUTHENTICATED');
    const testAdmin = initAdmin({ projectId: PROJECT }, 'verify-test');
    const custom = await getAuth(testAdmin).createCustomToken('custom-user', { phoneVerified: true }); // a client-style flag is ignored
    const { idToken } = await idp('signInWithCustomToken', { token: custom, returnSecureToken: true });
    await expectCode(verifyCaller(idToken), 'UNAUTHENTICATED');
    await expectCode(verifyCaller('not-a-token'), 'UNAUTHENTICATED');
    expect(await verifyCaller(undefined)).toBeUndefined();
  });
});

describe('community map jobs (D-030)', () => {
  const docsOf = async (col) => Object.fromEntries((await db.collection(col).get()).docs.map((d) => [d.id, d.data()]));
  it('aggregateNeedMap writes all 12 areas from open requests, repeatably; a closed request drops out', async () => {
    await db.collection('needMap').doc('jayanagar').set({ openRequests: 99 }); // stale value must not survive
    expect(await aggregateNeedMap(NOW)).toEqual({ areas: 12, openRequests: 18 });
    const first = await docsOf('needMap');
    expect(Object.keys(first)).toHaveLength(12);
    expect(first.jayanagar).toMatchObject({ openRequests: 4, byCategory: { cleanup: 2, education: 1, eldercare: 1 } });
    expect(first.indiranagar.openRequests).toBe(0);
    await aggregateNeedMap(NOW);
    expect(await docsOf('needMap')).toEqual(first);
    await db.doc('requests/req_demo_river').update({ status: 'closed' });
    await aggregateNeedMap(NOW);
    expect((await get('needMap/jayanagar')).openRequests).toBe(3);
  });
  it('aggregateVolunteerMap stores no number for small groups and no ids at all', async () => {
    expect(await aggregateVolunteerMap(NOW)).toEqual({ areas: 12, suppressed: 3 });
    const m = await docsOf('volunteerMap');
    expect(m.jayanagar).toMatchObject({ availableVolunteers: 4, byWindow: { satMorning: 4, evening: 3, sunMorning: 0 } });
    expect(m.whitefield).toMatchObject({ suppressed: true, availableVolunteers: null, byWindow: null });
    expect(m.kengeri.suppressed).toBe(true); // one of the three opted in 20 days ago
    expect(JSON.stringify(m)).not.toMatch(/user_|Sample/);
  });
  it('updateProfile: opt-in needs a window, sets confirmedAt; opting out clears it; omitted leaves it', async () => {
    const base = { displayName: 'Asha', homeArea: 'jayanagar', skills: [], languages: ['en'] };
    await expectCode(updateProfile({ ...base, availability: { optIn: true, windows: [] } }, vol), 'INVALID_INPUT');
    await expectCode(updateProfile({ ...base, availability: { optIn: true, windows: ['midnight'] } }, vol), 'INVALID_INPUT');
    await updateProfile({ ...base, availability: { optIn: true, windows: ['satMorning', 'satMorning'] } }, vol);
    const on = (await get('users/user_vol_new')).availability;
    expect(on).toMatchObject({ optIn: true, windows: ['satMorning'] });
    expect(on.confirmedAt.toDate()).toEqual(NOW);
    await updateProfile(base, vol);
    expect((await get('users/user_vol_new')).availability.optIn).toBe(true);
    await updateProfile({ ...base, availability: { optIn: false } }, vol);
    expect((await get('users/user_vol_new')).availability).toEqual({ optIn: false, windows: [], confirmedAt: null });
  });
  it('snapshotCommunityMap writes today\'s totals and purges snapshots older than 90 days', async () => {
    await db.doc('communityMapSnapshots/2026-01-01').set({ day: '2026-01-01', areas: {} });
    expect(await snapshotCommunityMap(NOW)).toEqual({ day: '2026-12-11', purged: 1 });
    const snap = await get('communityMapSnapshots/2026-12-11');
    expect(snap.areas.jayanagar).toEqual({ openRequests: 4, availableVolunteers: 4 });
    expect(snap.areas.whitefield).toEqual({ openRequests: 4, availableVolunteers: null });
  });
});

describe('narrateCommunityMap (D-031)', () => {
  delete process.env.ANTHROPIC_API_KEY; // no key → the fixed mock; tests never reach the network
  it('staff get a checked, data-grounded answer; the same data is served from the cache', async () => {
    const first = await narrateCommunityMap({ view: 'needs' }, staff);
    expect(first).toMatchObject({ source: 'mock', cached: false, dataAsOf: NOW.toISOString() });
    expect(first.insight.summary).toBe('18 open requests across 8 of 12 areas.');
    expect(await narrateCommunityMap({ view: 'needs' }, staff)).toMatchObject({ cached: true, insight: first.insight });
    const { ngoId } = await get('users/user_ngo_staff');
    expect((await get(`insightUsage/${ngoId}_2026-12-11`)).count).toBe(1);
  });
  it('NGO staff and admin only; view and category are validated', async () => {
    await expectCode(narrateCommunityMap({ view: 'needs' }, vol), 'FORBIDDEN_ROLE');
    await expectCode(narrateCommunityMap({ view: 'needs' }, as('user_ngo_pending')), 'FORBIDDEN_ROLE');
    await expectCode(narrateCommunityMap({ view: 'people' }, staff), 'INVALID_INPUT');
    await expectCode(narrateCommunityMap({ view: 'needs', category: 'mars' }, staff), 'INVALID_INPUT');
    expect((await narrateCommunityMap({ view: 'demand' }, as('user_admin'))).insight.summary).toMatch(/^Indicative only/);
  });
  it('10 uncached calls per NGO per day, then RATE_LIMITED; cached answers stay free', async () => {
    const categories = ['all', 'cleanup', 'education', 'eldercare', 'health', 'awareness', 'other'];
    for (const category of categories) await narrateCommunityMap({ view: 'needs', category }, staff);
    await narrateCommunityMap({ view: 'volunteers' }, staff);
    await narrateCommunityMap({ view: 'demand' }, staff);
    await aggregateNeedMap(new Date(NOW.getTime() + 60000)); // new data version → cache miss
    await narrateCommunityMap({ view: 'needs' }, staff); // 10th
    await expectCode(narrateCommunityMap({ view: 'demand' }, staff), 'RATE_LIMITED');
    expect((await narrateCommunityMap({ view: 'needs' }, staff)).cached).toBe(true);
  });
  it('a provider failure gives "no insight", caches nothing and still counts the call', async () => {
    Object.assign(process.env, { ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' }); // nothing listens there
    try {
      expect(await narrateCommunityMap({ view: 'needs' }, staff)).toEqual({ insight: null, dataAsOf: NOW.toISOString() });
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_BASE_URL;
    }
    expect((await db.collection('communityInsights').get()).size).toBe(0);
    const { ngoId } = await get('users/user_ngo_staff');
    expect((await get(`insightUsage/${ngoId}_2026-12-11`)).count).toBe(1);
  });
});

describe('draftPost (D-033)', () => {
  delete process.env.ANTHROPIC_API_KEY; // no key → the keyword mock
  it('staff get cleaned form values, nothing is saved, and the call is counted', async () => {
    const res = await draftPost({ text: 'Plastic cleanup in jayanagar, need 25 volunteers' }, staff);
    expect(res).toMatchObject({ source: 'mock', fields: { type: 'cleanup_drive', area: 'jayanagar', slots: 25, venueType: 'ngo_premises', venueName: 'Hasiru Haadi Trust (Sample)', date: '2026-12-12' } });
    expect((await db.collection('posts').where('title.en', '==', res.fields.titleEn).get()).size).toBe(0);
    const { ngoId } = await get('users/user_ngo_staff');
    expect((await get(`draftUsage/${ngoId}_2026-12-11`)).count).toBe(1);
  });
  it('NGO staff only; text is required and capped', async () => {
    await expectCode(draftPost({ text: 'cleanup' }, vol), 'FORBIDDEN_ROLE');
    await expectCode(draftPost({ text: '   ' }, staff), 'INVALID_INPUT');
    await expectCode(draftPost({ text: 'x'.repeat(1001) }, staff), 'INVALID_INPUT');
  });
  it('20 calls per NGO per day, then RATE_LIMITED', async () => {
    for (let i = 0; i < 20; i += 1) await draftPost({ text: 'cleanup' }, staff);
    await expectCode(draftPost({ text: 'cleanup' }, staff), 'RATE_LIMITED');
  });
  it('a provider failure falls back to keyword guesses and defaults', async () => {
    Object.assign(process.env, { ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' });
    try {
      expect(await draftPost({ text: 'cleanup' }, staff)).toMatchObject({ source: 'mock', fields: { type: 'cleanup_drive', venueType: 'ngo_premises' } });
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_BASE_URL;
    }
  });
});

describe('generatePoster (D-034)', () => {
  for (const k of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) delete process.env[k]; // no keys → mock art; tests never reach the network
  const art = { type: 'cleanup_drive', audience: 'public', title: { en: 'River clean-up' }, description: { en: 'Pick plastic along the bank.' } };
  it("saves art in the NGO's poster folder and a post can publish with it", async () => {
    const { posterPath, source } = await generatePoster(art, staff);
    const { ngoId } = await get('users/user_ngo_staff');
    expect(source).toBe('mock');
    expect(posterPath).toMatch(new RegExp(`^posters/${ngoId}/\\w+\\.svg$`));
    expect((await posterBucket().file(posterPath).exists())[0]).toBe(true);
    const { postId } = await createPost({ ...cleanup, posterPath }, staff);
    expect((await get(`posts/${postId}`)).posterPath).toBe(posterPath);
    await updatePost({ postId, changes: { posterPath: null } }, staff);
    expect((await get(`posts/${postId}`)).posterPath).toBeNull();
  });
  it("a post can't link another NGO's or any other file", async () => {
    await expectCode(createPost({ ...cleanup, posterPath: 'posters/ngo_other/abc.svg' }, staff), 'INVALID_INPUT');
    await expectCode(createPost({ ...cleanup, posterPath: 'ngo-docs/user_ngo_staff/pan.pdf' }, staff), 'INVALID_INPUT');
  });
  it('NGO staff only; input checked; 10 calls per NGO per day', async () => {
    await expectCode(generatePoster(art, vol), 'FORBIDDEN_ROLE');
    await expectCode(generatePoster({ ...art, type: 'party' }, staff), 'INVALID_INPUT');
    await expectCode(generatePoster({ ...art, description: { en: 'Call 9876543210' } }, staff), 'CONTACT_DETAILS_NOT_ALLOWED');
    for (let i = 0; i < 10; i += 1) await generatePoster(art, staff);
    await expectCode(generatePoster(art, staff), 'RATE_LIMITED');
  });
  it('when the providers fail, no art is saved and posterPath is null', async () => {
    Object.assign(process.env, { CLOUDFLARE_API_TOKEN: 'test-token', CLOUDFLARE_ACCOUNT_ID: 'test-account', ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' });
    const realFetch = globalThis.fetch;
    globalThis.fetch = async () => { throw new Error('offline'); };
    try {
      expect(await generatePoster(art, staff)).toEqual({ posterPath: null, source: 'ai' });
    } finally {
      globalThis.fetch = realFetch;
      for (const k of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL']) delete process.env[k];
    }
  });
});

describe('every field before publishing (D-035)', () => {
  const partial = { ...cleanup, title: { en: 'River clean-up' }, skills: [] };
  it('publishing an incomplete post lists the empty fields; saving it as a draft works', async () => {
    await expect(createPost(partial, staff)).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { fields: ['titleKn', 'skills'] } });
    const { postId, status } = await createPost({ ...partial, saveAsDraft: true }, staff);
    expect(status).toBe('draft');
    await expect(updatePost({ postId, changes: {} }, staff)).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { fields: ['titleKn', 'skills'] } });
    expect(await updatePost({ postId, changes: { title: cleanup.title, skills: ['cleanup'] } }, staff)).toMatchObject({ status: 'published' });
  });
});
