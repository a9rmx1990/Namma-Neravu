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

## D-015 — Home area asked at first volunteer login
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent), requested by the team
- Context: new volunteers had no `homeArea`, so the feed fell back to Jayanagar.
- Decision: after OTP, a volunteer without `homeArea` gets a one-time step (first name + area picker) in `PhoneLogin.jsx`, saved via `updateProfile`. Area only, never a street address (S11).
- Reversal cost: low.

## D-016 — Same-area matching only (supersedes the radius rules in MATCHING.md)
- Date: 2026-12-11 · Status: accepted · Decided by: the team (product owner), implemented by Claude
- Context: the feed and "I'm free now" showed posts within 5 km of the area centroid, widening to 10/20 km when empty, so a Jayanagar volunteer saw Basavanagudi, Koramangala and even Indiranagar posts. New-post notifications also went to neighbouring areas (D-014).
- Decision: a volunteer sees and is notified about activities **in their chosen area only**. No radius, no widening, no neighbour areas. `nearbyPosts(posts, areaId, now, { type })` filters `post.area === areaId`; `scoreActivities` hard filter H4 is `post.area === prefs.area` (neighbour reason and distance penalty removed); `findMatches` returns `{ results, error }`; `newPostTargets` requires `homeArea === post.area`. Volunteers can pick another area from the dropdown.
- Reversal cost: low (restore the radius loop in `src/lib/matching.js` from git history).

## D-017 — Cross-role concurrency fixes
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent)
- Context: an end-to-end run with volunteer, NGO and admin clients on the emulators showed that `confirmAttendance` closed the post with only the claims on the NGO's screen; a volunteer who checked in a moment later stayed `checked_in` on a closed post (hours lost). `autoCheckout` read then batch-wrote, so it could overwrite a just-confirmed claim.
- Decision: `confirmAttendance` re-reads the post's open claims inside its transaction and rejects with `ATTENDANCE_CHANGED` unless the outcomes cover exactly those claims; it also refuses closed/cancelled posts (`INVALID_TRANSITION`). `autoCheckout` uses one transaction per claim and re-checks the status. NGO dashboard shows live booked / checked-in counts per post. Seed retries a bulk delete the emulator cancels under trigger load.
- Reversal cost: low.

## D-018 — Demo-only "check in any time" switch
- Date: 2026-12-11 · Status: accepted · Decided by: the team, implemented by Claude
- Context: check-in opens 30 min before the start (TRUST_AND_SAFETY §5), so the demo can't show check-in for Saturday's activities on another day.
- Decision: with `DEMO_ANYTIME_CHECKIN=true` in `functions/.env.local` **and** running inside the Functions emulator (`FUNCTIONS_EMULATOR=true`, set by firebase-tools), check-in is allowed any time before the activity ends. Only the opening time is relaxed. An early check-in is recorded as arriving at the start time, and `hoursFor` falls back to the planned duration when check-out isn't after check-in, so hours stay honest (S8). The client lists those activities and shows a "Demo mode" notice when `VITE_USE_EMULATORS` and `VITE_DEMO_ANYTIME_CHECKIN` are true. Real deployments ignore it (no emulator, and `.env.local` is never deployed).
- Reversal cost: low (remove the two flags).

## D-019 — Smart volunteer allocation (FIFO, hard headcount cap, waitlist)
- Date: 2026-12-11 · Status: accepted · Decided by: the team (Prompt 1), implemented by Claude
- Decision: claims are the applications. New status `waitlisted`; `booked` = allocated (no persisted APPLIED: each application is allocated or waitlisted in the same transaction). Posts get `staffing` (`full`, or `shifts` with `perSlot` people per hourly slot) and an `appSeq` counter. `claimSlot` gives each application `seq = appSeq + 1` inside a Firestore transaction on the post (serialization order = FIFO), then runs the pure `allocate()` (functions/src/lib/staffing.js): allocated claims keep their place; waitlisted ones are promoted in seq order only while allocated < `post.slots` and they fill a still-short slot. `slotsTaken` is recomputed from the claims in every write. Cancel, and the new NGO-only `updateCapacity`, re-run the same allocation and notify promoted volunteers. Full posts accept applications as waitlist. Waitlisted claims block duplicates and overlapping applications; closing or cancelling a post releases the waitlist.
- Not done: changing an activity's schedule (IMPLEMENTATION_PLAN T5 `updatePost`).
- Reversal cost: medium.

## D-020 — Editing posts and changing an activity's schedule (T5)
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent), requested by the team
- Context: T5 `updatePost`, plus letting an NGO fix an allocation gap by changing the schedule (D-019 "Not done").
- Decision: `updatePost` edits only NGO-controlled post fields (unknown fields → `INVALID_INPUT`), and only before the activity starts (`INVALID_TRANSITION` after; stricter rule, §2.3). The merged post is re-validated with `validatePost` (S1–S4); a published post can't drop back to draft, a draft may stay a draft or publish. `slots` can't go below the allocated volunteers. A time or staffing change rewrites claim windows with the pure `rescheduleClaims()` (functions/src/lib/staffing.js): `full` staffing or a mode change → the whole new activity; same shift mode → each window moves with the start time and is clipped to the new activity; a window that no longer fits is cancelled with `cancelType: 'free'` (never a penalty). Then `allocate()` re-runs in the same transaction, so the hard headcount cap and FIFO order are unchanged. Claims also get the post's new `area`, `type` and `title`. Notifications after commit: `postRescheduled` (remaining claims, on a time change), `scheduleDropped`, `promoted`. `cancelPost` now also releases waitlisted claims, audits `post_cancelled` and sends `postCancelled`. Dashboard: **Edit** and **Cancel activity** on every activity; **Change schedule** under a gap warning opens the same edit form (`/ngo/post/:id/edit`).
- Reversal cost: low.

## D-021 — Dynamic allocation: per-hour cap, waitlist fills uncovered hours (supersedes D-019's total headcount cap)
- Date: 2026-12-11 · Status: accepted · Decided by: the team (product owner), implemented by Claude
- Context: example from the team: 4 volunteers needed for 4 hours, 10 apply at once. The first 4 by FIFO get places and 6 are waitlisted in FIFO order; if the 4th can stay only 2 hours, the remaining 2 hours go to the first waitlisted volunteer. D-019 capped total allocated people at `post.slots`, which blocked this (the gap needed NGO action).
- Decision: the hard cap is now **per hour**: no hour ever has more allocated volunteers than it needs (`perSlot` for shift posts; `post.slots` for full-time posts, which is the same rule as before). `allocate()` walks waitlisted claims in `seq` order and allocates each only the **first unbroken run of still-short hours** inside their availability; the claim's `startAt`/`endAt` are narrowed to those hours (written by `claimSlot`, `cancelClaim`, `updateCapacity`, `updatePost`). So a shift post can have more distinct volunteers than `slots`, but never more people at once than needed. A post is `full` when every hour is covered (no gaps), not when `slotsTaken >= slots`; `slotsTaken` still counts allocated people. `needsNgoAction` and its dashboard notice are removed: an uncovered hour is still shown as a gap with **Change schedule**. `updateCapacity`/`updatePost` reject changes that would leave any hour over its need (`overCap`).
- Note: `docs/claude_ngo_platform_implementation_prompts.md` (Prompt 1) still says "never exceed the requested headcount"; this entry overrides it (AGENTS §4.3).
- Reversal cost: low (restore the `allocated >= post.slots` break in `allocate()`).

## D-022 — Explore filters (date, time of day, length) and more sample activities
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent), requested by the team
- Context: volunteers asked to filter Explore by date, time and how many hours an activity takes; the team asked for 30+ samples from Hasiru Haadi Trust.
- Decision: `nearbyPosts(posts, area, now, { type, date, timeOfDay, length })` uses the pure `matchesFilters()` (src/lib/matching.js). Date = IST calendar day of the start. Time of day by IST start hour: morning < 12, afternoon 12–17, evening ≥ 17 (buckets instead of an exact time: easier at 360 px and on a phone keyboard). Length: up to 2 h, over 2 up to 4 h, over 4 h. Filters stay on the client and in the same-area rule (D-016). Seed adds 41 `post_hasiru_*` activities (one needs just 3 volunteers) from `ngo_demo_green` over the 14 days from the next Saturday (17 in Jayanagar, the rest across 11 areas, 1–6 h, 5 of them shift posts); Jayanagar's Saturday morning stays clear so the demo clean-up stays the #1 "I'm free now" match. `writeSeed` now batch-deletes flat collections (`recursiveDelete` took ~5 s for 70 posts on the emulator and made the integration suite ~6× slower).
- Reversal cost: low.

## D-023 — Live per-volunteer confirmation popups
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent), requested by the team
- Context: the team asked for a Present / Absent popup on the NGO side as soon as a volunteer checks out, and a green (confetti) or red "Activity Not Completed" popup on the volunteer side, with no page refresh.
- Decision: new callable `confirmClaim({ claimId, outcome })` confirms one claim with the same rules and effects as `confirmAttendance` (shared `outcomeChange` + `writeOutcomes` in functions/src/confirm.js) but leaves the post open; both now stamp `claim.decidedAt`. `confirmAttendance` accepts `outcomes: []` to close a post whose claims were all decided one by one (still `ATTENDANCE_CHANGED` if any are open); the Attendance page shows **Finish activity** for that case. Client: `CheckoutPrompt` (NGO staff) and `ResultPrompt` (volunteer) are mounted in `PageShell` on every page and driven by the existing Firestore listeners (`useNgoClaims`, `useMyClaims`), so no refresh or polling. NGO: oldest check-out first, × = decide later on Attendance. Volunteer: results decided in the last 7 days, shown once per device (`localStorage` `nn.seenResults.<uid>`; worst case on a new device: shown again). Absent is shown only to the volunteer themselves (S12). Confetti is a small canvas effect, off for `prefers-reduced-motion`; no new dependency. Mounting data hooks from `PageShell` follows its existing notifications pattern (AGENTS §2.1 rung 5).
- Reversal cost: low.

## D-024 — Admin site: NGO decision state machine, suspension effects, analytics
- Date: 2026-12-11 · Status: provisional · Decided by: Claude (build agent), requested by the team
- Context: `verifyNgo` set any status from any state without a transaction, suspension had no effect (T7), reasons were optional, NGO staff were never told, and a rejected NGO could not resubmit. Admins had a single pending list and no analytics.
- Decision: `verifyNgo` runs in one transaction with `NGO_TRANSITIONS` (pending→verified|rejected, verified→suspended, suspended→verified; rejected only returns to pending through `submitNgo`). Reject and suspend need a reason (`reviewNote`, shown to the NGO). The client sends `expectedStatus` (the status the admin saw); a mismatch is the new `NGO_CHANGED`, so with two admins at once exactly one decision lands. Suspension cancels the NGO's draft/published/full posts with the same transaction helper as `cancelPost` (`cancelPostsTx`): booked + waitlisted volunteers released free, linked requests closed, `postCancelled` sent; finished/closed activities keep their history. Reinstating does not reopen cancelled posts (stricter, rung 6). Staff get `ngoVerified`/`ngoRejected`/`ngoSuspended` in-app (daily cap still applies; the dashboard shows `reviewNote` regardless). `submitNgo` is now a transaction and lets staff of a rejected NGO resubmit the same NGO. Admin UI: `/admin/ngos` (status tabs with counts, search, platform analytics) and `/admin/ngos/:id` (details incl. private PAN/Darpan, decisions via `Dialog`, history from `auditLog`, per-NGO charts). Analytics are pure (`src/lib/analytics.js`, IST Monday weeks, hours capped at 8 per S8) over whole-collection admin listeners (shortcut: move to a scheduled aggregate at scale). Charts are hand-built SVG (no dependency) with value labels, a legend for ≥2 series, hover tooltips and "Show as table"; series colours blue/orange/green + new `plum` #9b2f6e (dataviz palette check passes; navy fails as a series colour).
- Reversal cost: low (rules unchanged; new fields are additive).
- Follow-up (2026-12-12): staff of a rejected or suspended NGO can't `createRequest` or `linkRequestToPost` (`NGO_NOT_VERIFIED`); pending NGOs still can, as before (they may also save drafts). `linkRequestToPost` now needs a published/full post (`POST_NOT_OPEN`), so a request can't point at a cancelled activity. Seed gains closed history activities and Sample history volunteers so the charts show 12 weeks of data.

## D-025 — Real Firebase phone OTP on localhost; backend verifies every ID token
- Date: 2026-12-12 · Status: provisional · Decided by: Claude (build agent), requested by the team (sms_otp.md)
- Context: the team registered Firebase web app `coderush-2ae2e` and asked for real SMS OTP (visible reCAPTCHA, +91 only, error handling, resend) with the ID token verified by the Admin SDK on the existing backend, without deploying. Callables in the Functions emulator decode tokens without verifying them (`skipTokenVerification`).
- Decision: `VITE_AUTH_MODE=firebase` (`npm run dev:sms`, `.env.firebase.local`, git-ignored) uses the real Firebase Auth while Firestore/Functions stay on the emulators, which run under the real project id (`npm run emulators:sms`, `npm run seed:sms`; the seed never touches real Auth). The default stays the Auth emulator, so the demo needs no billing (AGENTS §2.2). Client: one Firebase app (no duplicate init across hot reloads), Firebase's own `RecaptchaVerifier` (visible checkbox; reset after every SMS request; expired/error states), `signInWithPhoneNumber`, `confirmationResult.confirm()`, resend after 30 s, Firebase error codes mapped in `src/lib/otp.js`. Backend: every callable runs `verifyCaller` (Admin SDK `verifyIdToken`) and accepts only phone sign-ins with a +91 mobile number (stricter rule, rung 6); rules apply the same check. A refused token signs the user out with a message. **Correction (D-026):** real SMS is not supported on localhost; see D-026.
- Reversal cost: low (env flag; the default path is unchanged).

## D-026 — Real SMS needs a public HTTPS domain; deploy build prepared, not deployed (corrects D-025)
- Date: 2026-12-12 · Status: provisional · Decided by: Claude (build agent), requested by the team (sms_opt1.md)
- Context: D-025 and TESTING §3a said real SMS works on `localhost`. Firebase's phone-auth guide (step 4) says "localhost is not allowed as a hosted domain for the purposes of phone auth." The project also answers `BILLING_NOT_ENABLED`.
- Decision: localhost testing uses fictional numbers (Auth emulator by default; `npm run dev:sms` is unsupported for real SMS). Real SMS is tested on Firebase Hosting (`coderush-2ae2e.web.app`) after the steps in TESTING §3b. Prepared without deploying: `.firebaserc` alias `prod`, `npm run build:deploy` (Vite mode `deploy`, `.env.deploy.local`, git-ignored; template `.env.deploy.example`), `functions/.env.coderush-2ae2e` for `CHECKIN_SECRET` (git-ignored). `src/firebase.js` reads `import.meta.env.*` directly so the deploy build compiles out the emulator wiring, the test-code swap and the login page's test numbers. Also: `auth.languageCode = "en"`; billing refusals get their own message `login.err.billing`; a "Verified" notice only after `confirm()` resolves; `verifyCaller` returns `{ uid, phone }` from the verified token and callables get `ctx.phone` (never stored or returned: S6).
- Reversal cost: low (new files and one script; the emulator demo path is unchanged).


## D-027 — Phone OTP is the only sign-in; no Google
- Date: 2026-12-12 · Status: accepted · Decided by: the team
- Context: a Google sign-in option had been added next to phone OTP.
- Decision: removed it. Only a +91 phone sign-in counts, in `firestore.rules`, `functions/src/verify.js` (`isIndianPhoneSignIn`) and the login page; tests now assert a Google token is refused. Phone login keeps the same fictional sample numbers (TESTING §3: +91 90000 000xx, code 123456), in the Auth emulator and as the console's *Phone numbers for testing* in `npm run dev:sms`.
- Reversal cost: low (re-add the provider check, the button and its strings).

## D-028 — NGO applicants stay volunteers until an admin verifies the NGO
- Date: 2026-12-12 · Status: accepted · Decided by: the team
- Context: `submitNgo` made the applicant `ngo_staff` at once, so a pending NGO's applicant got the NGO dashboard and could save drafts and log requests (the old S1 alternative).
- Decision: `submitNgo` only links the applicant (`users.ngoId`); the role stays `volunteer`, so every NGO callable answers `FORBIDDEN_ROLE` and the `/ngo` routes are closed. `verifyNgo` → `verified` promotes the NGO's volunteer applicants to `ngo_staff` in the same transaction. A rejected applicant resubmits from Profile → NGO registration; rules let the applicant read their own NGO's private details to refill the form. Seed: `user_ngo_pending` (+91 90000 00011) is now a volunteer. Stricter than S1 requires.
- Reversal cost: low (restore the role write in `submitNgo`, drop the promotion in `verifyNgo`).

## D-029 — PAN and NGO Darpan ID: format checks only
- Date: 2026-12-12 · Status: accepted · Decided by: the team (prompt1.md)
- Context: prompt1.md asks for regex format validation of PAN and Darpan ID, with no government API or paid verification. The file stops after the PAN section, so the Darpan format is the standard NGO Darpan unique ID.
- Decision: PAN `^[A-Z]{5}[0-9]{4}[A-Z]$` (already in place) and Darpan ID `^[A-Z]{2}/[0-9]{4}/[0-9]{7}$` (state code / year / 7 digits, e.g. KA/2017/0123456), both in `functions/src/lib/validation.js` (`validateNgo`), used by `submitNgo` and the onboarding form. The form upper-cases and strips spaces as you type; the server checks the exact format. A valid format does not prove the PAN or Darpan ID is real: the admin still reviews every NGO. Seed Darpan IDs changed to the valid fictional `KA/2026/000000n`.
- Reversal cost: low (one regex).

## D-030 — Community Intelligence Map on Google Maps (phases 1–4 of docs/MAPS_PLAN.md)
- Date: 2026-12-12 · Status: accepted (provider, key) / provisional (D2–D7 defaults) · Decided by: the team (Google Maps, key) + Claude (plan defaults)
- Context: docs/maps.md asks for a neighbourhood map of needs and volunteer availability. The team chose Google Maps and supplied a browser key.
- Decision: Google Maps JS API through `@vis.gl/react-google-maps`, key in git-ignored `.env.local` / `.env.deploy.local` / `.env.firebase.local` (`VITE_GOOGLE_MAPS_API_KEY`), Map ID `DEMO_MAP_ID` until a real one exists. No key or a refused load → notice + area list (same numbers). This replaces the Leaflet default (AGENTS §2.3 updated) and needs billing on the key's Google Cloud project. Plan defaults taken as written: map for NGO staff + admin (`needMap` stays public); explicit volunteer opt-in `users.availability` for 14 days; k = 3 suppression stored server-side (no number); area centroids, no polygons; indicative demand/supply label next to both counts; daily snapshots kept 90 days, trend only against the snapshot 7 days earlier. Jobs: `aggregateNeedMap`, `aggregateVolunteerMap` (30 min), `snapshotCommunityMap` (daily). Page `/ngo/community`, linked from Impact and the admin header. Seed adds 17 fictional requests, 21 opted-in volunteers and 8 days of snapshots. Phase 5 (AI narrator) not built: needs the provider decision.
- Reversal cost: medium (new collections, jobs, page; the rest of the app does not depend on them).

## D-031 — AI insight narrator on Claude (phase 5 of docs/MAPS_PLAN.md)
- Date: 2026-12-12 · Status: accepted (provider, model) / provisional (details) · Decided by: the team (Claude via `@anthropic-ai/sdk`, mock, cache, 10/day, number check) + Claude (details)
- Context: MAPS_PLAN D8 asked for an AI provider decision. The team chose Claude, which is a paid service against AGENTS §2.2; the emulators, tests and demo never call it.
- Decision: callable `narrateCommunityMap({ view, category })`, NGO staff + admin. Code builds the whole input from `needMap`, `volunteerMap` and the snapshot from exactly 7 days earlier (`functions/src/lib/insights.js`): area totals, shares and rankings computed in code, suppressed areas carry only `volunteersTooFewToShow`, no uids or names. Claude `claude-opus-5-5` on the beta Messages endpoint, structured output (`output_config.format` JSON schema), effort `low`, server-side refusal fallback (`fallbacks: 'default'`), the SDK's default retries, 30 s timeout. Key: Functions secret `ANTHROPIC_API_KEY`. Fixed, data-derived mock when `FUNCTIONS_EMULATOR === 'true'` or no key. `checkInsight` runs on every answer (mock included): shape, ≤ 5 items, known area ids, every number in the text appears in the input (digits only; number words and other digit scripts rejected), no change-over-time words without history. Failure → `insight: null` ("Insights aren't available right now"), nothing cached; the map is unaffected. Cache `communityInsights/{data version}` (view, category, both aggregates' newest `updatedAt`, week-ago snapshot day); limit 10 uncached calls per NGO (admins: per person) per IST day in `insightUsage`, counted before the call, so failed calls count too. UI: "Explain this view" on `/ngo/community`, labelled "AI-generated · based on data from …", separate lists, no action buttons. AI text is English only (UI labels are translated).
- Reversal cost: low (drop the callable, panel and two collections; nothing else depends on them).


## D-032 — Maps: people heat, activity markers, volunteer feed map
- Date: 2026-12-12 · Status: provisional · Decided by: Claude (team request: heatmaps for people, locate icon for programs, pins on the volunteer side)
- Context: the team wants heatmaps of where people are concentrated, activities on the map with a locate icon, and a volunteer-side map with activity pins. No per-person position exists for a true heatmap: S11 stores only home area + geohash(5), and D-030 keeps the map to area totals with groups under 3 hidden (§3.1).
- Decision: compliant alternative for the heat. `/ngo/community` always shows a city-wide heat layer for the view's people: open requests (orange) in Needs, available volunteers (blue) in Volunteers, none in Needs vs volunteers. Soft stacked Google Maps `Circle`s (radius in metres) at each area centre, weighted by the area's count against the largest (`areaHeat` in `functions/src/lib/communityMap.js`); suppressed, zero and unknown areas get none; a text note explains the shading. Not Google's HeatmapLayer: it is deprecated. Clicking an area still zooms to it (zoom 13; "Show all of Bengaluru" returns). Upcoming published/full activities (`endAt` > now) appear at their venue `lat`/`lng` with a locate icon (lucide `LocateFixed`), toggle "Show upcoming activities", click → `/post/:id`. Volunteer Explore (`/explore`) gets a List/Map switch. Map mode shows only the map and a list of the 12 areas with upcoming-activity counts: all upcoming activities pinned (standard Google `Pin`) at first; choosing an area zooms to it and pins only its activities; tapping a pin opens `/post/:id`, where the volunteer claims. List mode is unchanged. Venues are already public on posts; no volunteer location is used (S11). Shared `MapFrame` (key, failure notice, Bengaluru bounds) in `CommunityMap.jsx`.
- Reversal cost: low (map layers and one component; no data changes).

## D-033 — AI "describe it in a sentence" for the New Post form
- Date: 2026-12-12 · Status: provisional · Decided by: Claude (team request: sentence → form fill-up; reuses D-031's provider)
- Context: the team wants NGO staff to type one sentence and get the New Post form filled. AI in core matching stays out (PRD §9); this only drafts form values.
- Decision: callable `draftPost({ text })`, NGO staff only, text ≤ 1000 chars. Same Claude call as D-031 (`askClaude` in `narrate.js`, now taking schema + system prompt), structured output with enums from `validation.js`/`areas.js`; input is only the text plus today's IST date and weekday. `cleanDraft` (`functions/src/lib/draft.js`) keeps only values the form accepts; '' / 0 / invalid → field left at its default. Nothing is saved: the form is filled for review and `createPost`/`updatePost` validate as before, so S1–S4 and S6 still hold even if the model is wrong (no home venue type exists in the schema; contact details are rejected by `validatePost`). 20 calls per NGO per IST day in `draftUsage` (default-deny rules, functions only), counted before the call. Keyword mock in the emulators or with no key. `fields: null` → "We couldn't pick out any details". Shown on new posts only, not edit.
- Reversal cost: low (drop the callable, the box in NewPost and `draftUsage`).

## D-034 — AI poster art for posts
- Date: 2026-12-12 · Status: provisional · Decided by: Claude (team request: text-to-image poster published with the post, "it should not be other random images")
- Context: Claude does not generate images, and AGENTS §2.2 prefers free services; image generation has no free tier anywhere we checked (Gemini image output: paid only). S7 forbids image uploads other than NGO documents and any photos of beneficiaries.
- Decision: callable `generatePoster({ type, audience, title, description })`, NGO staff only. Image model: Cloudflare Workers AI `@cf/black-forest-labs/flux-1-schnell` over REST (no new dependency; team choice 2026-12-12, replacing the first Gemini draft): token = Functions secret `CLOUDFLARE_API_TOKEN` (`functions/.secret.local` for the emulator, git-ignored), account = `CLOUDFLARE_ACCOUNT_ID` in the git-ignored `functions/.env.local` / `.env.coderush-2ae2e`. Returns a 1024×1024 JPEG; the frame crops it to 3:4, so the prompt keeps the subject centred. FLUX schnell sometimes paints words despite the prompt (seen in testing), which the Claude check rejects. Relevance: the prompt is built in `functions/src/lib/poster.js` from the post's own fields plus a fixed scene per post type, never from free UI text; every image is then shown to Claude (`askClaude` with an image block, structured output) and kept only if it matches the activity, has no text, no recognisable faces and nothing unsafe; children/seniors posters must show no people (stricter rule, S3 audiences). 2 tries, else `posterPath: null` and the post publishes without art. Style is flat illustration, never photographic, so no image can pass as a beneficiary photo (S7); nothing is uploaded by users. The art never carries text: the app draws the exact title, time, place and NGO name on top (`components/Poster.jsx`), so dates and Kannada are always right. Saved by the function to `posters/{ngoId}/{random}.{jpg|png}` (public read, no client writes in `storage.rules`); `posts.posterPath` accepts only the caller's NGO folder. New Post: Create / Make new / Remove, preview before publish; changing the type or English title drops the art. 10 calls per NGO per IST day in `posterUsage`. Mock SVG art without Cloudflare credentials. In the local emulator without `ANTHROPIC_API_KEY` the art is shown unchecked (dev only, logged); outside the emulator an unchecked image is never saved.
- Reversal cost: low (drop the callable, the field, the storage rule and the component; posts without `posterPath` render as before).

## D-035 — Every New Post field before publishing; AI fills every field
- Date: 2026-12-12 · Status: provisional · Decided by: team request ("fill all the form… compulsory when submitting") + Claude (details)
- Context: the team wants the sentence → form helper (D-033) to fill every field, and publishing to need every field.
- Decision: `missingForPublish` (`functions/src/lib/validation.js`) adds Kannada title, English and Kannada description, ≥ 1 safety item, ≥ 1 skill and ≥ 1 language to what `validatePost` already requires (type, audience, title, venue, address, area, time, slots, venue type, partner for blood camps, per-hour need with shifts). Checked on Publish / Save changes in the form, and server-side in `createPost` (not a draft) and `updatePost` when a draft is published, as `INVALID_INPUT { fields }`. Save as draft stays allowed while incomplete. shortcut: server edits to already-published posts are not held to it (seed/demo posts predate the rule; the form still is). The poster stays optional (generation can fail). New Kannada description input on the form. `draftPost` schema now has one property per form field: facts (venue, address, area, date, times, slots, per-hour need, partner, audience, languages) only when stated, else empty; derived fields (title, description, Kannada translations, safety items, skills, venue type when clear) filled from the activity. `draftPost` now calls Claude whenever `ANTHROPIC_API_KEY` is set, emulator included (mock only without a key).
- Reversal cost: low (drop `missingForPublish` from the three call sites).

## D-036 — AI fill picks a value for every option
- Date: 2026-12-12 · Status: provisional · Decided by: team request ("every option of the form is filled and selected with the prompt") + Claude (defaults)
- Context: D-035 left unstated facts empty; the team wants every option filled and selected. Locally there was no Claude key, so only keyword guesses ran.
- Decision: `DRAFT_SCHEMA` has no "not known" option for choices; the model must pick one for every field and list in `guessed` the ones not stated in the text. `completeDraft` (`functions/src/lib/draft.js`) then fills anything still empty, with or without Claude: venue = the NGO's own centre (name, address, area from `ngos/{id}`) unless a place is named, the coming Saturday, usual times and spot counts per post type, safety items and skills per type (+ guardian for children), audience public, staff present for children/seniors, no shifts, languages en + kn. Never guessed: the partner blood centre (S4 needs a real licensed centre) and, without Claude, the Kannada title/description. A failed Claude call falls back to keyword guesses + defaults. The form lists guessed fields ("please check") and what is still empty; publishing still needs every field (D-035).
- Reversal cost: low (drop `completeDraft`; schema enums regain '').

## D-037 — Cloudflare Llama fallback for the form fill; poster as the post's background
- Date: 2026-12-12 · Status: provisional · Decided by: team ("I cannot publish"; image in the background of the post) + Claude (details)
- Context: with no Claude key nothing wrote the Kannada title/description, so Publish (D-035) was blocked and only drafts saved; the keyword mock also made poor titles.
- Decision: `draftPost` uses Claude when `ANTHROPIC_API_KEY` is set, else Cloudflare Workers AI `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (same schema via `response_format: json_schema`, same `CLOUDFLARE_*` credentials as the posters), else keyword guesses. Kannada fields are kept only if ≥ 90 % of letters are Kannada script (`isKannada`; Llama's one-shot fill mixed in Telugu), else a separate Llama translation call fills them. An area named in the text always wins over the model (`areaNamed`). Tested 2026-12-12: m2m100 translation returned unrelated text and Gemma is not enabled on the account, so neither is used. Post detail: with `posterPath`, the art is a full-width rounded header behind the type, title, time and place on a navy gradient (decorative `alt=""`, text stays real).
- Reversal cost: low.
