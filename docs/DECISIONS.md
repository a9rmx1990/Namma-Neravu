# Decision log

> Append-only. Newest at the bottom. Agents add `provisional` entries and keep working (AGENTS.md §2.4); humans review them later.

## D-001 — Group activities run by verified NGOs; no one-on-one or home visits
- Status: accepted · Decided by: Team MEGA
- Decision: Four post types (group sessions, clean-up drives, blood donation camps, awareness campaigns). Invariants S1–S3.
- Why: Safety for volunteers and beneficiaries.

## D-002 — Verification: NGOs by PAN + Darpan ID + admin review; volunteers by phone OTP once
- Status: accepted
- Decision: No Aadhaar collection. OTP only at sign-up/login; claims need no further OTP.
- Why: Trust without collecting sensitive ID numbers; low friction.

## D-003 — Firebase serverless backend with Cloud Functions (Node.js)
- Status: accepted
- Decision: Firestore + Auth + Functions + Storage + FCM + Hosting; emulators for local work.
- Why: Fast to build, live updates built in, no servers to manage.
- Alternative kept open: Python (Cloud Functions or FastAPI) behind the same API contract.

## D-004 — Rule-based matching, no AI in the core
- Status: accepted
- Decision: Weighted rules with deterministic tie-breaks (MATCHING.md).
- Why: Explainable, instant, offline-capable, testable.

## D-005 — Leaflet + OpenStreetMap + Nominatim; geofire for nearby queries
- Status: accepted
- Why: Free, no billing account; geocode once and cache.

## D-006 — QR check-in with signed tokens + NGO confirmation; no photo proof
- Status: accepted
- Why: Proves presence without images of vulnerable people.

## D-007 — Hours count only when confirmed, capped at 8 per claim
- Status: accepted

## D-008 — Request tracking with a minimal public page
- Status: accepted
- Why: People in need see progress without exposing their identity.

## D-009 — Gentle, private reliability limits
- Status: accepted
- Decision: Free cancel ≥ 3 h; limits at weighted 2 and 3 (TRUST_AND_SAFETY §6); never public.

## D-010 — AI only where it clearly helps, after the MVP
- Status: accepted
- Decision: Future candidates: understanding free-text requests, English ⇄ Kannada translation, need forecasting, document OCR for admins.

## D-011 — Language and tooling
- Status: accepted
- Decision: JavaScript + JSDoc, React + Vite, Tailwind, react-i18next, Vitest.

---
## Later (parked ideas)
- WhatsApp/SMS reminders · Darpan lookup via provider · BigQuery analytics · partnering with existing platforms (e.g. iVolunteer) to list their verified NGOs · time banking.

## D-012 — Doc conflicts resolved during the first build
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent)
- Context: ingest found 9 doc disagreements (`.planning/INGEST-CONFLICTS.md`).
- Decision: S2 uses `slots >= 2` (AGENTS `minSlots` was a typo) · `users/{uid}` created by the `ensureUser` function, never by clients (role can't be self-set) · Firestore stores Timestamps, the API speaks ISO `+05:30` · tracking returns `{category, area, status, updatedAt}` only · area badge ships with P0 passport · claims carry `volunteerName` (first name) so staff never read profiles · NGO PAN/Darpan/documents live in `ngos/{id}/private/details` · `cancelPost` (not `closePost`); `scoreActivities` uses the 6-argument MATCHING signature.
- Reversal cost: low–medium.

## D-013 — Tooling and shortcuts
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent)
- Decision: firebase-tools 13 (works with Java 11; v14+ needs Java 21) · Tailwind v4 tokens in `src/index.css` instead of `tailwind.config.js` · React 18 + Vite 8 · geocoding uses area centroids (`geoApprox: true`), Nominatim not called yet · feed filters published posts on the client instead of geohash queries · emulator login maps test code 123456 to the Auth emulator's real code.
- Reversal cost: low.

## D-014 — Notifications and scheduled jobs (T1–T4)
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent)
- Context: IMPLEMENTATION_PLAN T1–T4 left a few rules open.
- Decision: the 3-per-day cap (SKILL A12) counts **every** kind, reminders included, per IST calendar day (stricter rule, §2.3); a capped reminder is still marked sent so it never retries · `onPostPublished` skips `sample: true` posts (else every `npm run seed` would notify) and a `full → published` reopen · new-post targets = opted-in volunteers whose `homeGeohash` equals the post's geohash(5) or whose `homeArea` is the post area or a neighbour (`AREAS.neighbours`) · `notify(uid, kind, params, now)` writes directly (awaited one by one so the cap sees earlier writes) instead of the planned `notify(writer, …)` · `markNotificationsRead` marks all unread (banner has one dismiss) · auto check-out audits `checked_out` with `actorUid: 'system'`, `meta.auto: true` · in-app only; FCM push is a `shortcut:` (R7).
- Reversal cost: low.
