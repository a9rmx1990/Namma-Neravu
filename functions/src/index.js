import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { AppError } from './lib/errors.js';
import * as profile from './profile.js';
import * as requests from './requests.js';
import * as posts from './posts.js';
import * as claims from './claims.js';
import * as checkin from './checkin.js';
import * as confirm from './confirm.js';
import * as ngos from './ngos.js';
import * as notify from './notify.js';
import * as jobs from './jobs.js';
import * as narrate from './narrate.js';
import * as draft from './draft.js';
import * as poster from './poster.js';
import { snapData } from './db.js';
import { verifyCaller } from './verify.js';

const HTTPS_CODE = { UNAUTHENTICATED: 'unauthenticated', FORBIDDEN_ROLE: 'permission-denied', NGO_NOT_VERIFIED: 'permission-denied', INVALID_INPUT: 'invalid-argument', RATE_LIMITED: 'resource-exhausted' };

/** Wrap a `(data, ctx)` handler as a callable: verify the caller's ID token, return `{ ok, data }`, map AppError → HttpsError. */
const callable = (handler, opts = {}) => onCall(opts, async (req) => {
  try {
    const { uid, phone } = (await verifyCaller(req.auth?.rawToken)) ?? {}; // Admin SDK check; never the emulator's unverified decode (D-025)
    return { ok: true, data: await handler(req.data ?? {}, { uid, phone, now: new Date() }) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    const code = HTTPS_CODE[e.code] ?? (e.code.endsWith('_NOT_FOUND') ? 'not-found' : 'failed-precondition');
    throw new HttpsError(code, e.code, { appCode: e.code, ...e.details });
  }
});

export const ensureUser = callable(profile.ensureUser);
export const updateProfile = callable(profile.updateProfile);
export const createRequest = callable(requests.createRequest);
export const linkRequestToPost = callable(requests.linkRequestToPost);
export const closeRequest = callable(requests.closeRequest);
export const trackRequest = callable(requests.trackRequest);
export const createPost = callable(posts.createPost);
export const updatePost = callable(posts.updatePost);
export const cancelPost = callable(posts.cancelPost);
export const claimSlot = callable(claims.claimSlot);
export const cancelClaim = callable(claims.cancelClaim);
export const updateCapacity = callable(claims.updateCapacity);
export const issueCheckinToken = callable(checkin.issueCheckinToken);
export const checkIn = callable(checkin.checkIn);
export const checkOut = callable(checkin.checkOut);
export const confirmAttendance = callable(confirm.confirmAttendance);
export const confirmClaim = callable(confirm.confirmClaim);
export const submitNgo = callable(ngos.submitNgo);
export const verifyNgo = callable(ngos.verifyNgo);
export const markNotificationsRead = callable(notify.markNotificationsRead);
// Set with `firebase functions:secrets:set ANTHROPIC_API_KEY` before deploying; without it the narrator answers with the mock.
export const narrateCommunityMap = callable(narrate.narrateCommunityMap, { secrets: [defineSecret('ANTHROPIC_API_KEY')], timeoutSeconds: 120 });
export const draftPost = callable(draft.draftPost, { secrets: [defineSecret('ANTHROPIC_API_KEY'), defineSecret('CLOUDFLARE_API_TOKEN')], timeoutSeconds: 120 });
export const generatePoster = callable(poster.generatePoster, { secrets: [defineSecret('ANTHROPIC_API_KEY'), defineSecret('CLOUDFLARE_API_TOKEN')], timeoutSeconds: 300, memory: '512MiB' });

export const onPostPublished = onDocumentWritten('posts/{id}', (event) =>
  notify.onPostPublished(event.data?.before ? snapData(event.data.before) : null, event.data?.after ? snapData(event.data.after) : null, new Date()));
// The v13 emulator doesn't run schedules: trigger them by hand with `node scripts/run-job.mjs <name>`.
const schedule = (every, job) => onSchedule({ schedule: every, timeZone: 'Asia/Kolkata' }, () => job(new Date()));
export const sendReminders = schedule('every 30 minutes', jobs.sendReminders);
export const autoCheckout = schedule('every 15 minutes', jobs.autoCheckout);
export const aggregateNeedMap = schedule('every 30 minutes', jobs.aggregateNeedMap);
export const aggregateVolunteerMap = schedule('every 30 minutes', jobs.aggregateVolunteerMap);
export const snapshotCommunityMap = schedule('every day 23:55', jobs.snapshotCommunityMap);
