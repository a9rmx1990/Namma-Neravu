# Data model — Namma Neravu

> Cloud Firestore collections, fields, rules summary and seed conventions. Change this file together with `firestore.rules` (SKILL.md A4).

## 1. Collections overview

```mermaid
erDiagram
    USERS ||--o{ CLAIMS : makes
    USERS }o--o| NGOS : "staff of"
    NGOS ||--o{ REQUESTS : receives
    NGOS ||--o{ POSTS : publishes
    REQUESTS ||--o| POSTS : "linked to"
    POSTS ||--o{ CLAIMS : has
    POSTS ||--o{ AUDITLOG : "events"
    CLAIMS ||--o{ AUDITLOG : "events"
    AREAS ||--o{ NEEDMAP : "aggregated by"
```

| Collection | Doc ID | Written by | Read by |
|---|---|---|---|
| `users` | Auth UID | self (profile fields), functions (role, passport) | self, admin |
| `ngos` | auto | functions | everyone (public fields), staff + admin (all) |
| `requests` | auto | functions | NGO staff of that NGO, admin |
| `posts` | auto | functions | everyone (published), staff (all of their NGO) |
| `claims` | auto | functions | the volunteer, staff of the post's NGO, admin |
| `auditLog` | auto | functions only | admin |
| `needMap` | area ID | scheduled function | everyone |
| `areas` | area ID | seed/admin | everyone |
| `users/{uid}/notifications` | auto | functions | self |

## 2. Conventions
- Times: Firestore `Timestamp`; display in IST.
- Locations: `lat`, `lng` (numbers), `geohash` (string).
- Bilingual text: `{ en: string, kn?: string }`.
- Status fields are enums in lower snake case.
- **No** phone numbers, emails or Aadhaar numbers in any shared document (S5, S6).

## 3. Schemas

### 3.1 `users/{uid}`
| Field | Type | Notes |
|---|---|---|
| `displayName` | string | First name only shown publicly |
| `role` | enum | `volunteer` · `ngo_staff` · `admin` |
| `ngoId` | string? | Set for `ngo_staff` by `verifyNgo` |
| `homeArea` | string | Area ID |
| `homeGeohash` | string | Precision ≤ 5 (S11) |
| `skills` | string[] | Controlled list §4.2 |
| `languages` | string[] | `en`, `kn`, `hi`, `ta`, `te`, `ml` |
| `notifyOptIn` | bool | Default true |
| `availability` | map? | `{ optIn, windows: ('evening'\|'satMorning'\|'sunMorning')[], confirmedAt }`: explicit opt-in to be counted in the area's volunteer total; counts for 14 days after `confirmedAt` (D-030). Written only by `updateProfile` |
| `fcmTokens` | string[] | Device tokens |
| `passport` | object | Written by functions: `{ confirmedHours, activities, areas[], badges[], updatedAt }` |
| `reliability` | object | Private: `{ noShows30d, lateCancels30d }` (self + admin read only, S12) |
| `createdAt` | timestamp | |

The phone number lives only in Firebase Auth, never in Firestore.

### 3.2 `ngos/{ngoId}`
| Field | Type | Notes |
|---|---|---|
| `name` | string | |
| `about` | LocalText | |
| `pan` | string | Pattern `^[A-Z]{5}[0-9]{4}[A-Z]$`; staff/admin read only |
| `darpanId` | string | Staff/admin read only |
| `documents` | string[] | Storage paths; admin read only |
| `address` | string | Public venue/office line |
| `area` | string | Area ID |
| `lat`, `lng`, `geohash` | number, number, string | |
| `status` | enum | `pending` · `verified` · `rejected` · `suspended` |
| `verifiedAt`, `verifiedBy` | timestamp, uid | Last approval or reinstatement |
| `reviewNote` | string | Admin's reason for the last decision (required for rejected/suspended), shown to the NGO; no contact details |
| `reviewedAt`, `reviewedBy` | timestamp, uid | Last admin decision |
| `resubmittedAt` | timestamp? | Set when a rejected NGO resubmits (D-024) |
| `staffUids` | string[] | |
| `sample` | bool | true for seed data (S9) |

### 3.3 `posts/{postId}`
| Field | Type | Notes |
|---|---|---|
| `ngoId` | string | Must be verified (S1) |
| `type` | enum | `group_session` · `cleanup_drive` · `blood_camp` · `awareness_campaign` |
| `title`, `description` | LocalText | |
| `audience` | enum | `children` · `seniors` · `adults` · `public` |
| `staffPresent` | bool | Required true for children/seniors (S3) |
| `venueType` | enum | `ngo_premises` · `public_place` · `partner_facility` (S2; no home option) |
| `venueName`, `address` | string | |
| `area`, `lat`, `lng`, `geohash` | | Geocoded once on save |
| `geoApprox` | bool | true if area centroid fallback used |
| `startAt`, `endAt` | timestamp | |
| `slots` | int | 2–200 (S2: ≥ 2) |
| `slotsTaken` | int | Functions only |
| `skills` | string[] | Optional |
| `languages` | string[] | Languages spoken at the activity |
| `partnerBloodCentre` | string? | Required for `blood_camp` (S4) |
| `safetyChecklist` | string[] | e.g. `gloves`, `water`, `closed_shoes`, `guardian_for_minors` |
| `posterPath` | string \| null | Cloud Storage path of AI poster art, always `posters/{ngoId}/…` of the post's own NGO (D-034); public-read, written only by `generatePoster` |
| `requestId` | string? | Linked request |
| `status` | enum | `draft` · `published` · `full` · `closed` · `cancelled` |
| `createdBy`, `createdAt`, `updatedAt` | | |
| `sample` | bool | |

### 3.4 `requests/{requestId}`
| Field | Type | Notes |
|---|---|---|
| `ngoId` | string | |
| `category` | enum | `cleanup` · `education` · `eldercare` · `health` · `awareness` · `other` |
| `area` | string | |
| `description` | string | NGO-written; no names, phone numbers or exact home addresses (S13) |
| `status` | enum | `received` · `posted` · `volunteers_found` · `done` · `closed` |
| `postId` | string? | |
| `trackingToken` | string | 22+ random URL-safe characters |
| `createdAt`, `updatedAt` | timestamp | |
| `sample` | bool | |

Public tracking (`trackRequest`) returns only `{ category, area, status, updatedAt }`.

### 3.5 `claims/{claimId}`
| Field | Type | Notes |
|---|---|---|
| `postId`, `ngoId`, `uid` | string | |
| `status` | enum | `booked` · `cancelled` · `checked_in` · `checked_out` · `confirmed` · `no_show` |
| `cancelType` | enum? | `free` (≥ 3 h before) · `late` (< 3 h) |
| `bookedAt`, `checkedInAt`, `checkedOutAt`, `confirmedAt` | timestamp? | |
| `decidedAt` | timestamp? | When the NGO marked the claim `confirmed` or `no_show`; the volunteer's app shows the result popup once (D-023) |
| `hours` | number | Set on confirm: `min(actual, 8)` (S8) |
| `confirmedBy` | uid? | |

Unique active claim per (`postId`, `uid`), enforced in `claimSlot`.

### 3.6 `needMap/{areaId}`
`{ areaId, openRequests: number, byCategory: { cleanup: n, ... }, updatedAt }`, recomputed every 30 min; every area is written each run (zeros included). Public read.

`volunteerMap/{areaId}`: `{ areaId, availableVolunteers: number|null, suppressed: bool, byWindow: { evening, satMorning, sunMorning }|null, updatedAt }`. Fewer than 3 opted-in volunteers → `suppressed: true`, `availableVolunteers: null` (no number stored); `byWindow` only when every window is 0 or ≥ 3. NGO staff + admin read.

`communityMapSnapshots/{YYYY-MM-DD}` (IST day): `{ day, areas: { [areaId]: { openRequests, availableVolunteers|null } }, createdAt }`, kept 90 days. NGO staff + admin read (D-030).

`communityInsights/{view}_{category}_{needMapMs}_{volunteerMapMs}_{weekAgoDay|none}`: `{ insight, source, view, category, dataAsOf, createdAt }`, the checked AI answer for one data version. `insightUsage/{ngoId|adminUid}_{YYYY-MM-DD}`: `{ count, day, updatedAt }`, uncached narrator calls that IST day. Both functions-only, no client access; `npm run seed` clears them (D-031).

### 3.7 `auditLog/{id}`
| Field | Notes |
|---|---|
| `event` | `ngo_submitted` (meta `resubmitted`), `ngo_verified` (meta `from`, `decision`, `note`, `postsCancelled`), `post_published`, `post_updated`, `post_cancelled`, `capacity_changed`, `claim_booked`, `claim_cancelled`, `checked_in`, `checked_out`, `attendance_confirmed`, `request_status_changed` |
| `actorUid`, `subjectId`, `ngoId` | |
| `at` | timestamp |
| `meta` | small object (no personal contact data) |

Append-only (S10). Retained for a fixed period set by the team (e.g. 1 year), then deleted by a scheduled job.

### 3.8 `areas/{areaId}`
`{ name: LocalText, lat, lng, geohash5, neighbours: string[] }`. Seed areas: Jayanagar, Basavanagudi, JP Nagar, Koramangala, HSR Layout, BTM Layout, Indiranagar, Whitefield, Malleshwaram, Rajajinagar, Yelahanka, Kengeri.

## 4. Controlled lists
### 4.1 Post types
| Type | Typical use | Extra rule |
|---|---|---|
| `group_session` | Upskilling at children's homes, digital skills for seniors | staffPresent for children/seniors |
| `cleanup_drive` | Rivers, lakes, public places | safety checklist recommended |
| `blood_camp` | With a licensed blood centre | `partnerBloodCentre` required |
| `awareness_campaign` | Walks, stalls, street plays | none |

### 4.2 Skills
`teaching`, `music`, `art_craft`, `sports`, `computers`, `smartphones`, `english`, `kannada`, `first_aid`, `logistics`, `cleanup`, `public_speaking`.

## 5. Rules summary (see `firestore.rules`)
- `users`: read/write self (profile fields only: `displayName`, `homeArea`, `homeGeohash`, `skills`, `languages`, `notifyOptIn`, `fcmTokens`); admin read all.
- `ngos`: public read of `name`, `about`, `area`, `address`, `status`; clients cannot write `status`, `verified*`.
- `posts`: public read when `status in [published, full, closed]`; staff read all of their NGO; client writes denied.
- `requests`: staff of that NGO + admin read; client writes denied.
- `claims`: read by owner, staff of the NGO, admin; client writes denied.
- `auditLog`: admin read; all client writes denied.
- `needMap`, `areas`: public read; client writes denied.
- `volunteerMap`, `communityMapSnapshots`: NGO staff + admin read; client writes denied.
- `communityInsights`, `insightUsage`: no client reads or writes (no rule matches).

## 6. Seed conventions (`scripts/seed.mjs`)
- Every NGO, user and request has `sample: true`; display names end with "(Sample)".
- Street lines are fictional ("12, 4th Cross (Sample), Jayanagar").
- Test phone numbers only (TESTING.md §3).
- Demo-path records exactly as DEMO_SCRIPT.md §2.
