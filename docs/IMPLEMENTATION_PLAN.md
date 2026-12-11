# Implementation plan: remaining backend functions and their UI

> Status: **awaiting approval**. Written 2026-12-11 for a fresh build session.
> Scope: every Cloud Function in `docs/API.md` that does not exist yet, the missing rules in existing ones, and just enough UI to use them.
> Out of scope (later sessions): Leaflet map view, group sign-ups, blood donor reminders, PWA offline, analytics export, real Firebase project / real SMS / deploy.

## 0. Ground rules for the session
- Read `AGENTS.md` §0–§6, then this file. Follow the operating loop (§5): one task → tests → `npm run check` → tick it in `docs/PROGRESS.md`.
- **Environment constraints (do not "upgrade" these):**
  - Java 11 only → `firebase-tools@13` (root devDependency). Newer versions need Java 21.
  - `functions/` must stay on `firebase-functions@6` + `firebase-admin@13`. v7 crashes the v13 emulator (`functions.config()` removed).
- **Pattern to copy:** each function is a plain handler `(data, ctx) => result` in `functions/src/<domain>.js` (`ctx = { uid, now }`), wrapped in `functions/src/index.js`. Pure logic goes in `functions/src/lib/` with unit tests; handlers get integration tests in `tests/functions.test.js` (called directly against the Firestore emulator, `NOW = 2026-12-11T18:00+05:30`).
- **Scheduled functions and triggers:** export a plain handler `(now) => summary` / `(before, after, now)`, test it directly, and wrap it with `onSchedule` / `onDocumentWritten` in `index.js`. The v13 emulator does **not** run schedules, so also add `scripts/run-job.mjs <name>` to trigger a job by hand during demos.
- **Running checks while the dev emulators are up:** `npm run test:integration` starts its own emulators and fails if ports 8080/9099 are busy. Either stop the dev emulators first, or run
  `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npx vitest run --project integration` and then `npm run seed`.
- Every user-visible string goes through `t()` in **both** `en.json` and `kn.json` (new Kannada keys added to `_meta.needsReview`). `npm run check:i18n` enforces this.

## 1. Tasks (in order)

| # | Task | Backend | UI | Tests |
|---|---|---|---|---|
| T1 | **In-app notifications** (base for T2–T5) | `functions/src/lib/notify.js`: pure `buildNotification(kind, params)` → `{ kind, params, read: false, createdAt }`; max 3 per user per day (SKILL A12). Helper `notify(writer, uid, n)` writes `users/{uid}/notifications/{id}`. | `hooks/useFirestore.js`: `useNotifications(uid)` (unread, newest first). `components/NotificationBanner.jsx` in `PageShell` (dismiss → `markNotificationsRead` callable). | unit: daily cap, shape; integration: write + mark read; rules: only self reads (rule exists). |
| T2 | **`onPostPublished`** trigger | `notify.js`: handler finds opted-in volunteers whose `homeGeohash` matches the post area's geohash(5) prefix **or** a neighbour area, writes a `newPost` notification. Wrapped with `onDocumentWritten('posts/{id}')`, fires when status becomes `published`. | Banner text `notify.newPost` ("New {{type}} in {{area}}"), links to `/post/:id`. | integration: published post notifies Jayanagar volunteer, not Whitefield; drafts never notify; opt-out respected. |
| T3 | **`sendReminders`** (every 30 min) | Pure `dueReminders(claims, now)` → claims needing `eveningBefore` (18:00–18:30 IST the day before) or `hourBefore` (start in 60–90 min), skipping ones already sent (`claim.remindersSent[]`). Handler writes notifications + marks sent. | Banner text `notify.reminder.*`. | unit: window edges, no duplicates; integration: one run → one notification, second run → none. |
| T4 | **`autoCheckout`** (every 15 min) | Pure `toAutoCheckout(claims, now)`: `checked_in` claims whose post `endAt` has passed → `checked_out`, `checkedOutAt = endAt` (so hours = planned time, S8). Audit `checked_out` with `meta.auto = true`. | none (status already shown). | unit + integration. |
| T5 | **`updatePost`** + **`cancelPost` UI** | `posts.js`: `updatePost({ postId, changes })`, same NGO only, allowed fields only; re-run `validatePost` on the merged post (S1–S4); `slots` can't go below `slotsTaken` (`INVALID_INPUT`); time changes notify booked volunteers (T1). `cancelPost` exists: add a `postCancelled` notification to booked volunteers. | `NewPost.jsx` reused as an edit form at `/ngo/post/:id/edit` (prefilled). Dashboard: **Edit** and **Cancel** buttons (cancel asks for confirmation). | integration: edit OK, slots below taken rejected, invariant re-checked, other NGO forbidden; cancel notifies. |
| T6 | **`closeRequest` UI** | exists | Requests page: **Close** button with a reason select (duplicate / not feasible) on `received`/`posted` requests. | component test optional; function already tested. |
| T7 | **NGO suspension effects** | `verifyNgo` with `decision: 'suspended'`: set that NGO's `published`/`full` posts to `cancelled` (via the same code as `cancelPost`) and notify booked volunteers. Admin page also lists `verified` NGOs with a **Suspend** button. | `NgoReview.jsx`: tabs Pending / Verified. | integration: suspend hides posts + cancels claims + notifies; rules: suspended NGO can't publish (already blocked by S1). |
| T8 | **Rate limit on claims** | `claimSlot`: reject with `RATE_LIMITED` if the user booked > 5 claims in the last hour (count `claim_booked` audit entries or claims with `bookedAt` in the window). Pure `overRateLimit(times, now)`. | Error text exists. | unit + integration. |
| T9 | **`aggregateNeedMap`** (every 30 min) + Impact need map | Pure `aggregateNeedMap(requests)` → `{ [area]: { openRequests, byCategory } }` (open = `received`, `posted`, `volunteers_found`). Handler writes `needMap/{areaId}` (rule exists). | `Impact.jsx`: replace "Coming soon" with a ranked list of areas (count + category chips) from `useNeedMap()`. No map library (Leaflet is a later session). | unit + integration; seed adds `needMap` via the same pure function so it isn't empty. |
| T10 | **`purgeAuditLog`** (daily) | Deletes `auditLog` entries with `at` older than `AUDIT_RETENTION_DAYS` (default 365, env). Pure `isExpired(at, now, days)`. | none. | unit + integration (S10: clients still can't delete, rules test exists). |
| T11 | **`registerFcmToken`** | `profile.js`: validate token string (≤ 4096 chars), `arrayUnion` into `users/{uid}.fcmTokens`, keep last 5. Push sending stays a stub (`shortcut:` comment) because FCM needs a real project; in-app notifications (T1) are the working channel (AGENTS R7). | none in emulator mode (no VAPID key). | integration: stores, dedupes, caps at 5. |
| T12 | **Docs + wrap-up** | Update `docs/API.md` (new `markNotificationsRead`, status of each function), `docs/DATA_MODEL.md` (`notifications` fields, `claim.remindersSent`), `docs/PROGRESS.md`, add `D-014` in `docs/DECISIONS.md` for any assumption. | — | `npm run check` all green; manual demo path in browser (EN + KN, 360 px). |

## 2. Files touched (expected)
- New: `functions/src/notify.js`, `functions/src/jobs.js` (reminders, autoCheckout, needMap, purge), `functions/src/lib/{notify,jobs}.js` + tests, `src/components/NotificationBanner.jsx`, `scripts/run-job.mjs`.
- Changed: `functions/src/{index,posts,claims,ngos,profile}.js`, `functions/src/lib/claims.js`, `firestore.indexes.json` (claims by `status`+`startAt`; requests by `status`), `src/hooks/useFirestore.js`, `src/components/PageShell.jsx`, `src/pages/ngo/{Dashboard,NewPost,Requests,Impact}.jsx`, `src/pages/admin/NgoReview.jsx`, `src/router.jsx`, `src/i18n/{en,kn}.json`, `scripts/seed-data.mjs`, `tests/functions.test.js`, `tests/rules.test.js`.

## 3. Definition of done
- All new handlers have unit tests (pure logic) and integration tests (emulator); existing 90 tests still pass.
- `npm run check` green (lint, unit, integration, build, i18n, data).
- Invariants untouched: notifications never contain phone numbers or emails (S6); reminders and suspensions never show reliability data (S12); audit log still client-read-only (S10).
- Demo path (AGENTS §8) still works after `npm run seed`.
- No commits unless the user asks.

## 4. Estimate
About 12 small tasks; roughly a day of agent work. If time runs short, stop after T9 (T10–T11 are housekeeping) and log the rest in `docs/PROGRESS.md`.

## 5. Notes from the first (aborted) run
- `verifyNgo` already accepts `decision: 'suspended'`; T7 only needs to cancel that NGO's posts and notify booked volunteers (reuse `cancelPost`'s transaction body).
- `cancelPost` doesn't decrement `slotsTaken` or write an audit entry; fix during T5/T7.
- Claims already copy `startAt`, `endAt`, `area`, `type`, `title` from the post, so T3/T4 can query claims without reading posts.
- Add `RATE_LIMITED` to the error map in `functions/src/index.js` (else it becomes `failed-precondition`).
- Work in batches (T1–T4, T5–T8, T9–T12) so each run has room.
