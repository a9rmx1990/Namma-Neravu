# Progress

> Agents pick the first unchecked task in the highest priority section, tick it when `npm run check` passes, and add follow-ups at the bottom (AGENTS.md §5).

## P0
- [x] Bootstrap repo, Tailwind tokens, Firebase emulators, `.env.example` (SKILL A1)
- [x] Seed data with demo-path records (SKILL A6, DEMO_SCRIPT §2)
- [x] Security rules: deny-all baseline + rules tests
- [x] Phone login with emulator test numbers; persistent session
- [x] i18n setup + language toggle
- [x] `createPost` with S1–S4 + NewPost form
- [x] `createRequest`, `linkRequestToPost`, `trackRequest` + Requests page + public tracking page
- [x] Feed with nearby filter (list)
- [x] `claimSlot` transaction + live SlotCounter
- [x] `issueCheckinToken`, `checkIn`, `checkOut` + ShowQr + CheckIn pages
- [x] `confirmAttendance` + Attendance page + passport computation
- [x] Passport page (confirmed + pending)
- [ ] Demo path end to end in EN and KN at 360 px

## P1
- [x] I'm free now (scoring + reasons + golden tests)
- [ ] Map view (Leaflet)
- [x] NGO onboarding + admin review (`submitNgo`, `verifyNgo`)
- [x] Notifications (`onPostPublished`, reminders, in-app fallback) — in-app banner; FCM push deferred (T11)
- [x] Cancel claim + reliability limits

## P2
- [x] Need map (`aggregateNeedMap`) + NGO impact page → Community Intelligence Map, phases 1–4 of docs/MAPS_PLAN.md (D-030)
- [x] Community map phase 5: AI insight narrator `narrateCommunityMap` (D-031)
- [x] Maps: city-wide people heat (requests / volunteers, area totals), upcoming activities with a locate icon, zoom to an area; volunteer Explore List/Map with activity pins (D-032)
- [x] Maps: activities sharing one point (area-centre fallback, `geoApprox`) fan out on a small spiral (`src/lib/mapPins.js`); choosing an area fits the map to its pins
- [x] I'm free now: matched activities on a map with pins numbered like the ranked cards, fitted to the chosen area; pin → activity to claim (D-032)
- [ ] Real venue geocoding (Nominatim, AGENTS §2.3) so pins sit at actual venues instead of the area centre
- [x] Fix: Profile crashed (`confirmedAt.getTime is not a function`) for opted-in volunteers: `fromFirestore` now converts nested Timestamps
- [ ] Set the `ANTHROPIC_API_KEY` Functions secret before deploying, then try one real (billed) narrator call per view
- [ ] Badges and milestones
- [ ] Group sign-ups

## P3
- [ ] Blood donor eligibility reminders
- [ ] PWA offline caching

## Follow-ups
- [x] Smart volunteer allocation: FIFO, hard headcount cap, waitlist, shifts, NGO capacity change (D-019)
- [x] Dynamic allocation: per-hour cap, waitlisted volunteers fill only the uncovered hours (D-021)
- [x] Explore filters: date, time of day, length + 40 Hasiru Haadi Trust (Sample) activities (D-022)
- [x] Search bar on Explore and the NGO dashboard (title, description, venue, address, NGO, area; EN + KN)
- [x] NGO dashboard: "Waiting for your confirmation" list of activities with checked-out volunteers + count badge on Attendance
- [x] Change-number-of-volunteers popup (native <dialog>, stepper, live waitlist preview) replaces window.prompt/confirm
- [x] "Cancel activity" uses the same Dialog
- [x] Live Present/Absent popup for NGO staff when a volunteer checks out; live green confetti / red "Activity Not Completed" popup for the volunteer (D-023)
- [ ] Browser walk-through of the check-out → Present/Absent → volunteer popup flow on two devices
- [ ] Slot counter for shift posts: show uncovered hours instead of people left (can read "Full" while an hour is still short)
- [x] Schedule change for allocation gaps: **Change schedule** on the dashboard gap warning opens the edit form (D-020)
- [x] Demo-only "check in any time" switch for emulator demos (D-018)
- [x] Cross-role concurrency: stale attendance confirm, autoCheckout vs confirm, live check-in counts on NGO dashboard (D-017)
- [x] Ask new volunteers for name + home area at first login (D-015)
- [ ] Manual demo walk-through at 360 px in EN and KN (not yet done in a browser)
- [ ] NGO document upload (Storage) in onboarding
- [ ] Nominatim geocoding with centroid fallback
- [x] `autoCheckout`, reminders, `onPostPublished` notifications (IMPLEMENTATION_PLAN T1–T4; run jobs by hand with `node scripts/run-job.mjs <name>`)
- [x] IMPLEMENTATION_PLAN T5 (`updatePost`, edit form, cancel UI + notifications)
- [ ] IMPLEMENTATION_PLAN T6, T8–T12 (next batch; T7 suspension effects done in D-024)
- [ ] Manual browser check of the edit form and Cancel button at 360 px, EN + KN
- [ ] Native review of Kannada strings (`kn.json → _meta.needsReview`)

## Next batch: admin site (requested 2026-12-11, done 2026-12-11, D-024)
Findings: `verifyNgo` (functions/src/ngos.js) sets any status from any state, no transaction, no concurrency guard; suspend has no effects (T7); reject/suspend need no reason; NGO staff never notified; `submitNgo` blocks resubmission after rejection (`ensure(!user.ngoId)`). Rules already let admins read ngos/posts/claims/requests/auditLog (no rule change needed). Chart palette check (dataviz validator): navy `#0f2949` fails as a series color; blue `#0070c0`, orange `#f2a33a`, green `#3a8e5c` pass; orange < 3:1 on white → needs visible labels or a table view.
- [x] Server: `verifyNgo` in a transaction; state machine pending→verified|rejected, verified→suspended, suspended→verified; reason required for rejected/suspended; `expectedStatus` → new code `NGO_CHANGED` (two admins at once); suspend cancels the NGO's draft/published/full posts + releases booked/waitlisted claims (reuse cancelPost body as a tx helper) and notifies volunteers (`postCancelled`); notify NGO staff (`ngoVerified`/`ngoRejected`/`ngoSuspended`); `submitNgo` lets a rejected NGO resubmit (→ pending). Integration tests incl. concurrent approve vs reject and suspend vs createPost race.
- [x] Pure `src/lib/analytics.js` + unit tests: totals, posts by type (donut), confirmed hours by area (bar), weekly applications vs confirmed (line, last 12 weeks, IST weeks).
- [x] Hand-built SVG chart components (bar, donut, line): no new dependency, hover tooltips, legend for ≥2 series, "show as table", text in ink tokens.
- [x] Admin UI: `/admin/ngos` tabs Pending/Verified/Rejected/Suspended with counts + search + platform analytics; `/admin/ngos/:id` detail with private details, actions via `Dialog` (required reason), decision history from `auditLog`, per-NGO charts.
- [x] NGO dashboard: show reviewNote for rejected/suspended + Resubmit link; i18n keys (en + kn needsReview); docs (API, DECISIONS D-024).
- [ ] Manual browser check of `/admin/ngos` and `/admin/ngos/:id` at 360 px and 1280 px, EN + KN (charts, dialogs, two admin tabs at once)
- [x] Seed history for admin charts: 22 closed `post_history_*` activities over the last 11 weeks, 6 Sample history volunteers (notifications off), confirmed + no-show claims
- [x] Integration test "10: two activities … concurrent applications": own 60 s timeout (16 simultaneous transactions take ~27 s on the emulator)
- [x] Rejected/suspended NGOs can't log or link requests (`requireActiveNgo`); linking needs a published/full post. Check-in QR and capacity were already blocked (their posts are cancelled)
- [ ] Admin analytics: replace whole-collection listeners with a scheduled aggregate once claims reach a few thousand (shortcut in useFirestore.js)
- [x] Landing "We're an NGO" → login now ends on `/ngo/onboarding` for a new user (was the volunteer feed)
- [x] Real Firebase phone OTP on localhost (D-025): `npm run emulators:sms` + `npm run seed:sms` + `npm run dev:sms`; backend verifies every ID token with the Admin SDK
- [ ] Firebase Console for coderush-2ae2e: enable Phone sign-in, add test numbers, (real SMS) Blaze plan + India in the SMS region policy, restrict the web API key
- [ ] Browser test of real-SMS login: visible reCAPTCHA, expiry, resend, wrong and expired code, at 360 px, EN + KN

## Next: sms_opt1.md (requested 2026-12-12, done 2026-12-12, D-026)
Most of it already exists (D-025): config in `.env.firebase.local` (git-ignored; `npm run dev:sms`), single Firebase app via getApps/getApp (src/firebase.js), visible RecaptchaVerifier hook with expiry/reset (`useRecaptcha` in src/hooks/useAuth.jsx), +91 parsing + Firebase error mapping (src/lib/otp.js), OTP form with 30 s resend (src/pages/auth/PhoneLogin.jsx), backend `verifyCaller` with Admin SDK `verifyIdToken` + phone/+91 check (functions/src/verify.js, used by every callable in functions/src/index.js), rules `signedIn()` requires phone/+91. Probe on 2026-12-12: real project answers `BILLING_NOT_ENABLED`, so no real SMS has been sent yet.
- [x] Set `auth.languageCode = "en"` in src/firebase.js
- [x] Separate billing error message (`login.err.billing`, en + kn needsReview) instead of reusing `login.err.notEnabled`; brief "Verified" notice after confirm() succeeds
- [x] Server: `verifyCaller` also returns the verified `phone_number` on ctx (never stored, S6)
- [x] Check Firebase docs on real SMS from `localhost`; sms_opt1.md says it is not supported. Correct TESTING.md §3a and DECISIONS D-025 if so (earlier answers said it works) — confirmed: docs say localhost is not allowed; corrected in TESTING §3a/§3b + D-026
- [x] Prepare public HTTPS deployment, do NOT deploy: `.firebaserc` (coderush-2ae2e), production env (`VITE_USE_EMULATORS=false`, real config), deploy steps for Hosting + Functions + Firestore rules/indexes (Functions need Blaze), add the domain to Authorized Domains, CHECKIN_SECRET for Functions
- [x] Run lint, unit, integration, build, check:i18n, check:data; report per sms_opt1.md §8 (files, config location, reCAPTCHA init, OTP flow, test-number steps, deploy steps, console config left)
- [ ] Deploy to coderush-2ae2e after approval (TESTING §3b: Blaze, Phone on, India in SMS region policy, Firestore DB, authorized domains, API key restriction)
- [ ] Real-SMS test on the deployed domain with an Indian number (not yet done: no SMS has ever been sent)
- [ ] Login copy `login.test.hint` mentions 123456 and still ships in the deploy bundle's strings (the numbers themselves are compiled out)

## AI on New Post (requested 2026-12-12, D-033)
- [x] Sentence → form fill-up: `draftPost` callable + "Describe the activity in a sentence" box on `/ngo/post/new`
- [x] AI poster (D-034): `generatePoster` (Cloudflare FLUX.1 schnell image + Claude relevance/safety check) → art in `posters/{ngoId}/`, app draws title/time/place on top; preview + remove on New Post, shown on post detail
- [x] Cloudflare call verified with the real token (200, base64 JPEG in `result.image`; `seed` is rejected)
- [ ] Deploy: `firebase functions:secrets:set CLOUDFLARE_API_TOKEN` and `ANTHROPIC_API_KEY` on coderush-2ae2e
- [ ] Local: add `ANTHROPIC_API_KEY` to `functions/.secret.local` so emulator posters are checked too
- [x] Poster as the full-width background header of the post page (D-037)
- [x] Cloudflare Llama fills the form and writes the Kannada when there is no Claude key, so posts can be published (D-037)
- [ ] Poster thumbnail on feed cards; downloadable PNG with QR for printing
- [ ] Orphaned poster files (made but never published) are never deleted: add a cleanup job if storage grows
- [x] AI fills every form field; publishing needs every field (D-035); a value for every option, guessed ones listed (D-036)
- [ ] Manual check of the AI box at 360 px, EN + KN; one real-key run to tune DRAFT_SYSTEM (no ANTHROPIC_API_KEY on this machine yet)
- [ ] Give seed posts every field, then hold edits of published posts to D-035 server-side too
