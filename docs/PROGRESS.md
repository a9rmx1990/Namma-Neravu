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
- [ ] Need map (`aggregateNeedMap`) + NGO impact page
- [ ] Badges and milestones
- [ ] Group sign-ups

## P3
- [ ] Blood donor eligibility reminders
- [ ] PWA offline caching

## Follow-ups
- [ ] Manual demo walk-through at 360 px in EN and KN (not yet done in a browser)
- [ ] NGO document upload (Storage) in onboarding
- [ ] Nominatim geocoding with centroid fallback
- [x] `autoCheckout`, reminders, `onPostPublished` notifications (IMPLEMENTATION_PLAN T1–T4; run jobs by hand with `node scripts/run-job.mjs <name>`)
- [ ] IMPLEMENTATION_PLAN T5–T12 (next batch)
- [ ] Native review of Kannada strings (`kn.json → _meta.needsReview`)
