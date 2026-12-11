# API — Cloud Functions contracts

> Every sensitive write goes through one of these callable functions (`httpsCallable`). Define or change the contract here **before** implementing it (SKILL.md A3).

## 1. Conventions
- All callables require a signed-in user unless marked **public**.
- Success returns `{ ok: true, data }`.
- Failure throws `HttpsError(code, message, { appCode })`; the client shows `t('error.<appCode>')`.
- Times in and out are ISO 8601 strings with `+05:30`.
- Every state change writes an `auditLog` entry.

## 2. Callable functions

### NGOs
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `submitNgo` | signed-in user | `{ name, about, pan, darpanId, address, area, documentPaths[] }` | `{ ngoId, status: "pending" }` | Validates PAN pattern; geocodes address once |
| `verifyNgo` | admin | `{ ngoId, decision: "verified" \| "rejected", note }` | `{ status }` | Sets staff `role = ngo_staff`, custom claims |

### Requests
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `createRequest` | ngo_staff | `{ category, area, description }` | `{ requestId, trackingUrl }` | Description must not contain phone numbers (regex check) (S13) |
| `linkRequestToPost` | ngo_staff | `{ requestId, postId }` | `{ status: "posted" }` | Same NGO only |
| `closeRequest` | ngo_staff | `{ requestId, reason }` | `{ status: "closed" }` | |
| `trackRequest` | **public** | `{ token }` | `{ category, area, status, updatedAt }` | Minimal shape only |

### Posts
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `createPost` | ngo_staff (verified NGO) | post fields (DATA_MODEL §3.3) + optional `requestId` | `{ postId, status }` | Enforces S1–S4; saves `draft` if a rule fails and `saveAsDraft: true` |
| `updatePost` | ngo_staff | `{ postId, changes }` | `{ status }` | Can't reduce `slots` below `slotsTaken` |
| `cancelPost` | ngo_staff | `{ postId, reason }` | `{ status: "cancelled" }` | Notifies booked volunteers |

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
| `confirmAttendance` | ngo_staff | `{ postId, outcomes: [{ claimId, outcome: "helped" \| "absent" }] }` | `{ confirmed, noShows }` | Sets hours (cap 8), updates passports, closes post, sets request `done` |

### Profile
| Function | Caller | Input | Output | Notes |
|---|---|---|---|---|
| `updateProfile` | self | `{ displayName, homeArea, lat?, lng?, skills, languages, notifyOptIn }` | `{ ok }` | Converts lat/lng to geohash(5), discards raw coordinates (S11) |
| `registerFcmToken` | self | `{ token }` | `{ ok }` | |

## 3. Triggers and schedules
| Function | Type | What it does |
|---|---|---|
| `onPostPublished` | Firestore trigger | Notifies opted-in volunteers in the post's area cell |
| `sendReminders` | Scheduled (every 30 min) | Reminders the evening before and 1 hour before |
| `autoCheckout` | Scheduled (every 15 min) | Checks out `checked_in` claims after `endAt` |
| `aggregateNeedMap` | Scheduled (every 30 min) | Counts open requests per area into `needMap` |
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
| `RATE_LIMITED` | Too many requests |
