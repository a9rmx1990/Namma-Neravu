// Integration: Cloud Function handlers against the Firestore emulator (run via `npm run test:integration`).
import { describe, it, expect, beforeEach } from 'vitest';

process.env.CHECKIN_SECRET = 'integration-secret';
const { db, snapData } = await import('../functions/src/db.js');
const { writeSeed } = await import('../scripts/seed-data.mjs');
const { createPost, cancelPost } = await import('../functions/src/posts.js');
const { createRequest, linkRequestToPost, trackRequest } = await import('../functions/src/requests.js');
const { claimSlot, cancelClaim } = await import('../functions/src/claims.js');
const { issueCheckinToken, checkIn, checkOut } = await import('../functions/src/checkin.js');
const { confirmAttendance } = await import('../functions/src/confirm.js');
const { ensureUser, updateProfile } = await import('../functions/src/profile.js');
const { submitNgo, verifyNgo } = await import('../functions/src/ngos.js');
const { notify, markNotificationsRead, onPostPublished } = await import('../functions/src/notify.js');
const { sendReminders, autoCheckout } = await import('../functions/src/jobs.js');

const NOW = new Date('2026-12-11T18:00:00+05:30'); // Friday; demo Saturday is 2026-12-12
const SAT = (hm) => new Date(`2026-12-12T${hm}:00+05:30`);
const as = (uid, now = NOW) => ({ uid, now });
const staff = as('user_ngo_staff');
const vol = as('user_vol_new');
const get = async (path) => (await db.doc(path).get()).data();

const cleanup = {
  type: 'cleanup_drive', audience: 'public', title: { en: 'River clean-up' }, venueName: 'River bank (Sample)',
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
  it('S1: unverified NGO cannot publish, but can save a draft', async () => {
    await expectCode(createPost(cleanup, as('user_ngo_pending')), 'NGO_NOT_VERIFIED');
    expect(await createPost({ ...cleanup, saveAsDraft: true }, as('user_ngo_pending'))).toMatchObject({ status: 'draft' });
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
  it('last-slot race: two simultaneous claims → exactly one succeeds', async () => {
    const { postId } = await createPost({ ...cleanup, slots: 2 }, staff);
    await claimSlot({ postId }, vol);
    await ensureUser({}, as('racer'));
    await db.doc('users/racer').update({ displayName: 'Racer' });
    const results = await Promise.allSettled([claimSlot({ postId }, as('user_vol_regular')), claimSlot({ postId }, as('racer'))]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected').reason.code).toBe('POST_FULL');
    expect(await get(`posts/${postId}`)).toMatchObject({ slotsTaken: 2, status: 'full' });
  });
  it('rejects duplicate, clash, limit and not-open', async () => {
    const { postId } = await createPost(cleanup, staff);
    await claimSlot({ postId }, vol);
    await expectCode(claimSlot({ postId }, vol), 'ALREADY_CLAIMED');
    await expectCode(claimSlot({ postId: 'post_demo_blood' }, vol), 'TIME_CLASH');
    await db.doc('users/user_vol_regular').update({ 'reliability.events': [{ type: 'no_show', at: NOW }, { type: 'no_show', at: NOW }, { type: 'no_show', at: NOW }] });
    await expectCode(claimSlot({ postId }, as('user_vol_regular')), 'CLAIM_LIMIT');
    const draft = await createPost({ ...cleanup, saveAsDraft: true }, as('user_ngo_pending'));
    await expectCode(claimSlot({ postId: draft.postId }, vol), 'POST_NOT_OPEN');
  });
  it('cancel ≥ 3 h is free and frees the slot; < 3 h is late and recorded privately', async () => {
    const { postId } = await createPost(cleanup, staff);
    const a = await claimSlot({ postId }, vol);
    expect(await cancelClaim({ claimId: a.claimId }, vol)).toEqual({ cancelType: 'free' });
    expect((await get(`posts/${postId}`)).slotsTaken).toBe(0);
    const b = await claimSlot({ postId }, vol);
    expect(await cancelClaim({ claimId: b.claimId }, as('user_vol_new', SAT('05:00')))).toEqual({ cancelType: 'late' });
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
  it('submitNgo → pending, verifyNgo (admin only) → verified, then staff can publish', async () => {
    await ensureUser({}, as('founder'));
    const { ngoId } = await submitNgo({ name: 'Test Trust (Sample)', pan: 'ABCDE1234F', darpanId: 'KA/1', address: '1 Road (Sample)', area: 'kengeri' }, as('founder'));
    await expectCode(createPost({ ...cleanup, area: 'kengeri' }, as('founder')), 'NGO_NOT_VERIFIED');
    await expectCode(verifyNgo({ ngoId, decision: 'verified' }, staff), 'FORBIDDEN_ROLE');
    await verifyNgo({ ngoId, decision: 'verified' }, as('user_admin'));
    expect(await createPost({ ...cleanup, area: 'kengeri' }, as('founder'))).toMatchObject({ status: 'published' });
    expect((await get(`ngos/${ngoId}`))).not.toHaveProperty('pan');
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
    expect((await notes('user_vol_new')).map((n) => n.kind)).toEqual(['reminder.eveningBefore']);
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
