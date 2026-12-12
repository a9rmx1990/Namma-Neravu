# API — Cloud Functions contracts

> Every sensitive write goes through one of these callable functions (`httpsCallable`). Define or change the contract here **before** implementing it (SKILL.md A3).

## 1. Conventions
- All callables require a signed-in user unless marked **public**.
- Success returns `{ ok: true, data }`.
- Failure throws `HttpsError(code, message, { appCode })`; the client shows `t('error.<appCode>')`.
- Times in and out are ISO 8601 strings with `+05:30`.
- Every state change writes an `auditLog` entry.
- **Auth (D-025):** the callable SDK sends the Firebase ID token (`Authorization: Bearer`). Before any handler runs, `verifyCaller` (functions/src/verify.js) verifies it with the Admin SDK `verifyIdToken` and requires `firebase.sign_in_provider == "phone"` and a `+91` mobile `phone_number`; otherwise `UNAUTHENTICATED`. Handlers get `ctx = { uid, phone, now }`: `uid` and `phone` come only from the verified token (`phone` is for server-side checks, never stored or returned: S6). Calls without a token run anonymously (only public functions such as `trackRequest` allow that). No client-sent flag is trusted. Firestore rules apply the same phone + `+91` check in `signedIn()`.

## 2. Callable functions

### NGOs
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `submitNgo` | volunteer, or staff of a rejected NGO | `{ name, about, pan, darpanId, address, area, documentPaths[] }` | `{ ngoId, status: "pending" }` | Validates PAN (`^[A-Z]{5}[0-9]{4}[A-Z]$`) and Darpan ID (`^[A-Z]{2}/[0-9]{4}/[0-9]{7}$`) formats (D-029); area centroid. Staff of a **rejected** NGO resubmit: same `ngoId` goes back to `pending` (any other existing NGO → `INVALID_TRANSITION`) |
| `verifyNgo` | admin | `{ ngoId, decision: "verified" \| "rejected" \| "suspended", note, expectedStatus? }` | `{ status, postsCancelled }` | One transaction. Allowed: pending→verified\|rejected, verified→suspended, suspended→verified (else `INVALID_TRANSITION`). `note` required for rejected/suspended (`INVALID_INPUT` `fields: ['note']`), shown to the NGO. `expectedStatus` ≠ current → `NGO_CHANGED`. Suspending cancels the NGO's draft/published/full posts like `cancelPost` (volunteers released, `postCancelled`). Staff get `ngoVerified` / `ngoRejected` / `ngoSuspended` (D-024) |

### Requests
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `createRequest` | ngo_staff | `{ category, area, description }` | `{ requestId, trackingUrl }` | Description must not contain phone numbers (regex check) (S13) |
| `linkRequestToPost` | ngo_staff | `{ requestId, postId }` | `{ status: "posted" }` | Same NGO only; post must be published/full (`POST_NOT_OPEN`); NGO not rejected/suspended (`NGO_NOT_VERIFIED`, also for `createRequest`) |
| `closeRequest` | ngo_staff | `{ requestId, reason }` | `{ status: "closed" }` | |
| `trackRequest` | **public** | `{ token }` | `{ category, area, status, updatedAt }` | Minimal shape only |

### Posts
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `createPost` | ngo_staff (verified NGO) | post fields (DATA_MODEL §3.3) + optional `requestId` | `{ postId, status }` | Enforces S1–S4; saves `draft` if a rule fails and `saveAsDraft: true` |
| `updatePost` | ngo_staff | `{ postId, changes, saveAsDraft? }` | `{ status, promoted, dropped, gaps }` | Same NGO, before the start, allowed fields only; S1–S4 re-checked on the merged post; `slots` can't go below allocated volunteers. A time/staffing change moves claim windows and re-runs allocation (D-020); notifies `postRescheduled` / `scheduleDropped` / `promoted` |
| `cancelPost` | ngo_staff | `{ postId }` | `{ status: "cancelled" }` | Releases booked + waitlisted claims (free), audits `post_cancelled`, notifies `postCancelled` |

### Claims
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `claimSlot` | volunteer | `{ postId }` | `{ claimId }` | Transaction; checks capacity, duplicate, time clash, reliability limit |
| `cancelClaim` | volunteer | `{ claimId }` | `{ cancelType }` | `free` if ≥ 3 h before start, else `late` |

### Check-in and confirmation
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `issueCheckinToken` | ngo_staff | `{ postId }` | `{ url, manualCode, expiresAt }` | HMAC-signed, valid start −30 min to end |
| `checkIn` | volunteer | `{ token }` or `{ postId, manualCode }` | `{ claimId, status: "checked_in" }` | |
| `checkOut` | volunteer | `{ claimId }` | `{ status: "checked_out", minutes }` | Auto at `endAt` if not called |
| `confirmAttendance` | ngo_staff | `{ postId, outcomes: [{ claimId, outcome: "helped" \| "absent" }] }` | `{ confirmed, noShows }` | Sets hours (cap 8), updates passports, closes post, sets request `done`. `outcomes: []` just closes the post once every claim was decided one by one |
| `confirmClaim` | ngo_staff | `{ claimId, outcome: "helped" \| "absent" }` | `{ status, hours }` | One volunteer, from the live check-out popup: same effects as `confirmAttendance` for that claim (hours, passport, private no-show, request `done`), post stays open (D-023) |

### Profile
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `updateProfile` | self | `{ displayName, homeArea, lat?, lng?, skills, languages, notifyOptIn, availability? }` | `{ ok }` | Converts lat/lng to geohash(5), discards raw coordinates (S11). `availability: { optIn, windows[] }` (windows ⊂ `evening`, `satMorning`, `sunMorning`; ≥ 1 when opting in); server sets `confirmedAt` (D-030) |
| `registerFcmToken` | self | `{ token }` | `{ ok }` | |
| `narrateCommunityMap` | NGO staff, admin | `{ view: 'needs'\|'volunteers'\|'demand', category? }` (category: needs view only) | `{ insight: { summary, observations[{text, areaIds}], recommendations[{text, areaIds}], limitations[] }\|null, dataAsOf, source: 'claude'\|'mock', cached }` | AI summary built only from the stored aggregates; cached per data version; 10 uncached calls per NGO per IST day → `RATE_LIMITED`; `insight: null` when the provider fails or the answer fails the check (D-031) |
| `draftPost` | NGO staff | `{ text }` (≤ 1000 chars) | `{ fields: { type?, titleEn?, titleKn?, description?, descriptionKn?, audience?, staffPresent?, venueType?, venueName?, address?, area?, date?, start?, end?, slots?, shifts?, perSlot?, partnerBloodCentre?, safetyChecklist?, skills?, languages? }\|null, source: 'claude'\|'mock' }` | Proposes New Post form values from one sentence; saves nothing; 20 calls per NGO per IST day → `RATE_LIMITED`; `fields: null` when nothing usable came back (D-033) |
| `generatePoster` | NGO staff | `{ type, audience, title: { en }, description?: { en } }` | `{ posterPath: string\|null, source: 'ai'\|'mock' }` | Poster art from the post's own fields; every image passes a Claude check (matches the activity, no text, no recognisable faces, safe, no people for children/seniors), 2 tries, else `posterPath: null`; saved to `posters/{ngoId}/`; 10 calls per NGO per IST day → `RATE_LIMITED`. `createPost`/`updatePost` accept `posterPath` only under the caller's NGO folder (D-034) |

## 3. Triggers and schedules
| Function | Type | What it does |
|---|---|---|
| `onPostPublished` | Firestore trigger | Notifies opted-in volunteers in the post's area cell |
| `sendReminders` | Scheduled (every 30 min) | Reminders the evening before and 1 hour before |
| `autoCheckout` | Scheduled (every 15 min) | Checks out `checked_in` claims after `endAt` |
| `aggregateNeedMap` | Scheduled (every 30 min) | Open requests (`received`, `posted`, `volunteers_found`) per area and category into `needMap`, all 12 areas every run (D-030) |
| `aggregateVolunteerMap` | Scheduled (every 30 min) | Opted-in volunteers (confirmed ≤ 14 days ago) per area into `volunteerMap`; < 3 stored as `{ suppressed: true }` with no number (D-030) |
| `snapshotCommunityMap` | Scheduled (daily 23:55 IST) | Refreshes both, writes totals to `communityMapSnapshots/{YYYY-MM-DD}`, deletes snapshots > 90 days (D-030) |
| `purgeAuditLog` | Scheduled (daily) | Deletes audit entries past the retention period |

## 4. Error codes
| Code | Meaning |
|---|---|
| `UNAUTHENTICATED` | Not signed in |
| `FORBIDDEN_ROLE` | Wrong role for this action |
| `NGO_NOT_VERIFIED` | S1 |
| `GROUP_ONLY` | S2: slots < 2 or invalid venue type |
| `STAFF_REQUIRED` | S3 |
| `BLOOD_PARTNER_REQUIRED` | S4 |
| `INVALID_INPUT` | Validation failed (details in `fields`) |
| `CONTACT_DETAILS_NOT_ALLOWED` | Phone/email detected in free text (S6, S13) |
| `POST_NOT_FOUND` / `CLAIM_NOT_FOUND` / `REQUEST_NOT_FOUND` | |
| `POST_FULL` | No slots left |
| `ALREADY_CLAIMED` | Active claim exists |
| `TIME_CLASH` | Overlaps another active claim |
| `CLAIM_LIMIT` | Reliability limit reached (TRUST_AND_SAFETY §6) |
| `POST_NOT_OPEN` | Draft, closed or cancelled |
| `TOKEN_INVALID` / `TOKEN_EXPIRED` | QR check-in failures |
| `NOT_BOOKED` | Check-in without a booked claim |
| `ALREADY_CHECKED_IN` | |
| `INVALID_TRANSITION` | State change not allowed |
| `ATTENDANCE_CHANGED` | `confirmAttendance`: the post's open claims changed since the list loaded (someone booked, checked in or cancelled); reload and confirm again |
| `NGO_CHANGED` | `verifyNgo`: another admin changed the NGO since the page loaded (`expectedStatus` mismatch); `details.status` is the current status |
| `NGO_NOT_FOUND` | |
| `RATE_LIMITED` | Too many requests (also: daily AI insight limit, HTTPS `resource-exhausted`) |
