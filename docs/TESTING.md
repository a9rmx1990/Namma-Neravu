# Testing

## 1. Test layers
| Layer | Tool | Command | Covers |
|---|---|---|---|
| Unit (web) | Vitest | `npm run test` | `src/lib/*`: matching, geo, format, validation |
| Unit (functions) | Vitest | `npm run test:functions` | `functions/src/lib/*`: validation, tokens, passport, reliability |
| Function integration | Vitest + emulators | `npm run test:functions` | Each callable: success, errors, invariants |
| Security rules | @firebase/rules-unit-testing | `npm run test:rules` | Allowed/denied per role; protected fields |
| Components | Testing Library | `npm run test` | Key screens in EN and KN |
| Data | script | `npm run check:data` | Seed matches schema + invariants |
| i18n | script | `npm run check:i18n` | Key and placeholder parity |
| Manual | checklist §4 | — | Demo path on a phone |

## 2. Emulator config (`firebase.json` excerpt)
```json
{
  "firestore": { "rules": "firestore.rules", "indexes": "firestore.indexes.json" },
  "storage": { "rules": "storage.rules" },
  "functions": { "source": "functions", "runtime": "nodejs20" },
  "hosting": { "public": "dist", "rewrites": [{ "source": "**", "destination": "/index.html" }] },
  "emulators": {
    "auth": { "port": 9099 }, "firestore": { "port": 8080 }, "functions": { "port": 5001 },
    "storage": { "port": 9199 }, "hosting": { "port": 5000 }, "ui": { "enabled": true, "port": 4000 }
  }
}
```
Project ID for local work: `demo-namma-neravu` (the `demo-` prefix keeps emulators fully offline).

## 3. Test accounts (emulator only)
| Role | Phone | Code |
|---|---|---|
| Volunteer (new) | +91 90000 00001 | 123456 |
| Volunteer (with history) | +91 90000 00002 | 123456 |
| NGO staff (verified NGO) | +91 90000 00010 | 123456 |
| NGO applicant (pending NGO; still a volunteer) | +91 90000 00011 | 123456 |
| Admin | +91 90000 00099 | 123456 |

These are fictional and work only in the Auth emulator.

## 3a. Phone OTP with the real Firebase Auth (D-025, corrected in D-026)
Firebase's phone-auth guide (firebase.google.com/docs/auth/web/phone-auth, step 4) says: "localhost is not allowed as a hosted domain for the purposes of phone auth." So **real SMS is not supported on localhost**; test it on a public HTTPS domain (§3b).
- **Fictional numbers on localhost (supported, free):** the default mode above. The Auth emulator plays Firebase Auth; the test numbers listed on the login page come from the seed, never from a deploy build.
- **`npm run dev:sms` (real Auth project, localhost):** unsupported by the docs above; at best it may accept the console's *Phone numbers for testing*. Use it only to try the reCAPTCHA widget and error messages. Setup: enable Phone in Authentication → Sign-in method, add test numbers (e.g. `+91 90000 00001` / `123456`; up to 10, fictional only), stop `npm run emulators`, run `npm run emulators:sms` + `npm run seed:sms`, then `npm run dev:sms` (loads `.env.firebase.local`). Back to normal: stop both, `npm run emulators`, `npm run seed`, `npm run dev`.
- Probe 2026-12-12: the project answers `BILLING_NOT_ENABLED` (shown as `login.err.billing`); no real SMS has been sent yet.

## 3b. Real SMS on a public HTTPS domain (prepared, not deployed: D-026)
Needs someone with owner access to coderush-2ae2e. Nothing here has been run.
1. Console: upgrade to **Blaze** (Functions, Cloud Scheduler and real SMS need billing). Authentication → Sign-in method → **Phone** on. Settings → **SMS region policy**: allow **India** (new projects allow no regions). Create the **Firestore** database.
2. Local files (git-ignored, already filled for coderush-2ae2e): `.env.deploy.local` (template `.env.deploy.example`: real web config, `VITE_USE_EMULATORS=false`, `VITE_AUTH_MODE=firebase`) and `functions/.env.coderush-2ae2e` (`CHECKIN_SECRET`, a random 64-hex string; firebase-tools loads `.env.<projectId>` on deploy).
3. `npm run check`, then `npm run build:deploy` (writes `dist/` with the real config; the emulator wiring and test numbers are compiled out).
4. `npx firebase login`, then `npx firebase deploy --project prod --only firestore:rules,firestore:indexes,storage,functions,hosting` (`prod` = coderush-2ae2e in `.firebaserc`). The site is `https://coderush-2ae2e.web.app` (and `.firebaseapp.com`).
5. Authentication → Settings → **Authorized domains**: make sure `coderush-2ae2e.web.app` and `coderush-2ae2e.firebaseapp.com` are listed (add any custom domain).
6. Google Cloud Console → APIs & Services → Credentials: restrict the browser API key to those HTTP referrers.
7. First admin: the app has no self-service admin; set `role: "admin"` on your `users/{uid}` doc in the Firestore console after your first login. Seed data is emulator-only (never run `npm run seed` against production).
8. Open the site on your phone, enter your +91 number, tick the reCAPTCHA, wait for the SMS. Only call real SMS "tested" once a code has actually arrived and `confirm()` succeeded.

## 4. Required tests
- **claimSlot:** last slot race (two clients → one success), duplicate, time clash, claim limit, post not open.
- **createPost:** unverified NGO, slots < 2, children without staff, blood camp without partner, valid publish.
- **checkIn:** valid, tampered, expired, not booked, already checked in.
- **confirmAttendance:** hours capped at 8, passport updated, request → done, only staff of that NGO.
- **trackRequest:** returns only category, area, status, updatedAt.
- **Rules:** clients can't write `posts.status`, `slotsTaken`, any `claims` doc, `auditLog`, `ngos.status`; users can't read others' profiles.
- **Matching:** golden tests G1–G7 (MATCHING.md §6).
- **Passport:** confirmed only; badges; no negative fields.

## 5. Manual demo checklist
- [ ] `npm run seed`, two browsers (volunteer, NGO staff)
- [ ] Request visible as `received`; tracking link shows status only
- [ ] Create clean-up drive from request → request `posted`
- [ ] Volunteer logs in once; "I'm free now" shows the drive at #1 with reasons
- [ ] Claim → slots drop on both browsers; request `volunteers_found`
- [ ] Show QR → check in → NGO marks Helped
- [ ] Passport +3 h and area badge; tracking shows Done
- [ ] Toggle Kannada on each screen; nothing clipped at 360 px
