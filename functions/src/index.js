import { onCall, HttpsError } from 'firebase-functions/v2/https';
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
import { snapData } from './db.js';

const HTTPS_CODE = { UNAUTHENTICATED: 'unauthenticated', FORBIDDEN_ROLE: 'permission-denied', NGO_NOT_VERIFIED: 'permission-denied', INVALID_INPUT: 'invalid-argument' };

/** Wrap a `(data, ctx)` handler as a callable returning `{ ok, data }` and mapping AppError → HttpsError. */
const callable = (handler) => onCall(async (req) => {
  try {
    return { ok: true, data: await handler(req.data ?? {}, { uid: req.auth?.uid, now: new Date() }) };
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
export const cancelPost = callable(posts.cancelPost);
export const claimSlot = callable(claims.claimSlot);
export const cancelClaim = callable(claims.cancelClaim);
export const issueCheckinToken = callable(checkin.issueCheckinToken);
export const checkIn = callable(checkin.checkIn);
export const checkOut = callable(checkin.checkOut);
export const confirmAttendance = callable(confirm.confirmAttendance);
export const submitNgo = callable(ngos.submitNgo);
export const verifyNgo = callable(ngos.verifyNgo);
export const markNotificationsRead = callable(notify.markNotificationsRead);

export const onPostPublished = onDocumentWritten('posts/{id}', (event) =>
  notify.onPostPublished(event.data?.before ? snapData(event.data.before) : null, event.data?.after ? snapData(event.data.after) : null, new Date()));
// The v13 emulator doesn't run schedules: trigger them by hand with `node scripts/run-job.mjs <name>`.
const schedule = (every, job) => onSchedule({ schedule: every, timeZone: 'Asia/Kolkata' }, () => job(new Date()));
export const sendReminders = schedule('every 30 minutes', jobs.sendReminders);
export const autoCheckout = schedule('every 15 minutes', jobs.autoCheckout);
