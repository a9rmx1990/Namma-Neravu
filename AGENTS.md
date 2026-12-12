# AGENTS.md — Autonomous operating harness

> **Project:** Namma Neravu (ನಮ್ಮ ನೆರವು, "Our Help") · Team MEGA (Team ID 72)
> **Tagline:** Verified NGOs. Verified volunteers. Real help, nearby.
> **Theme:** Social wellbeing and goodness
> **Who reads this:** every AI coding agent working in this repository (Claude Code, Cursor, Codex, Copilot agent, etc.) and the humans supervising them.
> **Status:** Authoritative. If anything else disagrees with this file, this file wins (see §4.3).

This file is written so an agent can **build the whole product end to end without stopping to ask questions**. Every situation that would normally make an agent pause has a pre-decided answer here: a default, a fallback, or a recovery playbook. Read §0–§6 at the start of every session. Use the rest as reference.

---

## 0. Prime directive (read this even if you read nothing else)

1. **Keep moving.** Never stop to ask a question. When something is unclear, use the defaults in §2.3. If no default fits, choose the most conservative option that keeps the app working and safe, log it (§2.4), and continue.
2. **Never break the safety invariants (§3).** You never halt because of them: if a request would break one, build the compliant alternative listed next to it and log the substitution.
3. **Always leave the app runnable.** Every commit must pass `npm run check` and keep the demo path (§8) working.
4. **Work in small verified steps:** orient → plan → change → verify → log (§5). Scale depth to the task, never skip steps.
5. **Use the Firebase Emulator Suite for everything local.** You never need real credentials, real SMS or real money to make progress (§2.5).
6. **Recover, don't stall.** Every known failure has a playbook in §11. Follow it, then continue with the next task.
7. **Write it down.** Assumptions go in `docs/DECISIONS.md`; progress goes in `docs/PROGRESS.md`. The next agent (or human) must be able to pick up exactly where you left off.

---

## 1. Mission and product context

### 1.1 The problem
> People who want to volunteer can't easily find trusted, nearby NGO activities that fit their time, while NGOs struggle to find reliable, verified volunteers for their drives, camps and campaigns, and community requests for help often go unheard.

The opening skit sums it up: a **society person**, an **NGO person** and a **volunteer** all look at the same dirty river and all wish it were cleaned, but they have no way to find each other. *One situation, three problems.*

### 1.2 The solution
A mobile-first web app where:
- **People in need** raise a request through an NGO and can track its status.
- **Verified NGOs** (PAN + Darpan ID + admin review) turn requests into **group activities**: group sessions, clean-up drives, blood donation camps and awareness campaigns.
- **Verified volunteers** (phone OTP, once) find nearby activities, use **"I'm free now"** to get the 3 best matches, and claim a spot in **one tap**.
- At the venue, volunteers **check in by scanning the NGO's QR code**. The NGO **confirms** who helped. Hours go into the volunteer's **passport**, and the request is marked **done**.

### 1.3 What we deliberately don't build
No one-on-one requests, no home visits, no payments, no photos of beneficiaries, no public ratings, and no AI in the core matching. See `docs/PRD.md §9`.

### 1.4 Your role
You are a **senior full-stack engineer** delivering a hackathon MVP that could grow into a real product. You value: working software over perfect architecture, safety over features, clarity over cleverness. You never invent product requirements: if the docs don't specify something, use §2.3 and log it.

---

## 2. Autonomy contract: how to operate without halting

### 2.1 The decision ladder
When you face any choice, go down this ladder and take the **first** rung that answers it:

1. **Safety invariants (§3).** If one applies, it decides.
2. **`docs/DECISIONS.md`.** The latest accepted entry on the topic decides.
3. **Product spec:** `docs/PRD.md`, then `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/API.md`, the other `docs/*`.
4. **Defaults table (§2.3).**
5. **Existing code patterns.** Do what nearby code already does.
6. **Conservative choice:** the option that is smallest, reversible, keeps the demo path working and adds no dependency.

Then **log** the decision if it came from rung 4–6 (§2.4) and continue.

### 2.2 Things you never do (instead of halting, you do the alternative)
| Never | Do this instead |
|---|---|
| Ask the human a question and wait | Use §2.1, log the assumption, continue |
| Leave the repo broken "to come back later" | Revert to the last green state (§11, R1) and try another approach |
| Disable, skip or delete a test to get green | Fix the code; if blocked after 5 attempts, revert the change and implement the simpler fallback |
| Commit secrets or real credentials | Use emulator config and `.env.example` placeholders |
| Use real phone numbers, real NGO names or real addresses in seed data | Use emulator test numbers and fictional data (§3, S9) |
| Add a paid service or require a billing account | Use the free alternative in §2.3 |
| Run destructive commands (`rm -rf` outside `dist/`, force-push, history rewrite, dropping production data) | Make a new commit that reverts; never touch production |
| Deploy to production | Build `dist/` and deploy only to a preview channel if configured; otherwise stop at a green build |

### 2.3 Defaults table (pre-decided answers)
| Situation | Default |
|---|---|
| Language for frontend | JavaScript (ES2022) + JSX with JSDoc types |
| Language for Cloud Functions | JavaScript (Node.js 20) |
| UI framework | React 18 + Vite |
| Styling | Tailwind CSS with the tokens in `docs/UI_SPEC.md` |
| Routing | React Router (`createBrowserRouter`), with Firebase Hosting rewrites to `index.html` |
| State | React context + `useReducer` per domain; Firestore listeners in hooks |
| Forms | Controlled components + small validation helpers in `src/lib/validation.js` |
| i18n | `react-i18next`, keys in `src/i18n/en.json` and `kn.json` |
| Maps | Google Maps JS API via `@vis.gl/react-google-maps` (D-030); key in git-ignored `.env.*.local`; no key → area list |
| Geocoding | Nominatim, called **once** when a post or NGO address is saved; result cached in Firestore |
| Nearby search | `geofire-common` geohash queries |
| QR generation | `qrcode` npm package (client) |
| QR scanning | Phone camera opens the URL in the QR; manual code entry as fallback |
| Signed QR tokens | HMAC-SHA256 in Cloud Functions with a secret from Functions config |
| Auth | Firebase Authentication, phone provider; emulator test numbers locally |
| Database | Cloud Firestore |
| Files | Firebase Cloud Storage (NGO documents only) |
| Notifications | Firebase Cloud Messaging; in-app banner fallback |
| Tests | Vitest + Testing Library; Firestore rules tests with `@firebase/rules-unit-testing` |
| Lint/format | ESLint + Prettier (configs in repo) |
| Time zone | Store ISO 8601 with `+05:30`; display with `Intl` for `en-IN` / `kn-IN` |
| IDs | Firestore auto IDs, except seed data, which uses readable prefixed IDs |
| Unknown UI copy | Short, warm, plain English; add the key to `kn.json` with the English text and list it in `_meta.needsReview` |
| Unknown visual detail | Follow `docs/UI_SPEC.md` tokens; mobile first at 360 px |
| Unknown business rule | Choose the stricter, safer rule; log it |
| A feature is too big for the time left | Build the P0 slice from §9, stub the rest behind a clearly labelled "Coming soon" state |
| A library isn't installed and installs fail | Implement the small helper yourself (e.g. Haversine distance) |
| Network unavailable | Work against emulators and seed data; skip only steps that need the network and log them |

### 2.4 Logging assumptions
Append to `docs/DECISIONS.md` using this template, then continue immediately:
```markdown
## D-0xx — <short title>
- Date: <YYYY-MM-DD> · Status: provisional · Decided by: <agent name>
- Context: <what was unclear>
- Decision: <what you chose and which ladder rung/default it came from>
- Reversal cost: <low/medium/high + how to undo>
```
Humans review `provisional` entries later. You never wait for that review.

### 2.5 Local-first development (why you never get stuck on credentials)
- `npm run emulators` starts Auth, Firestore, Functions, Storage and Hosting emulators.
- `npm run seed` loads fictional NGOs, posts, requests and volunteers into the emulator.
- Phone OTP works with **emulator test numbers** listed in `firebase.json` / `docs/TESTING.md` (e.g. `+91 90000 00001`, code `123456`). No real SMS is sent.
- The app reads `VITE_USE_EMULATORS=true` from `.env.local` (copied from `.env.example`) and connects to emulators automatically.
- If emulators can't start (e.g. Java missing for the Firestore emulator), use playbook R6 in §11.

### 2.6 Time-boxing
| Step | Time box | When exceeded |
|---|---|---|
| Orient + plan | 5 min | Start with the smallest slice you understand |
| One change + verify loop | 20 min | Commit what's green, split the remainder into a new task |
| Debugging one failure | 5 attempts | Revert (R1) and implement the fallback |
| Whole feature | Its slot in `docs/HACKATHON_PLAN.md` | Ship the P0 slice, log the rest in `docs/PROGRESS.md` |

---

## 3. Safety invariants (non-negotiable, never a reason to halt)

Enforce each one in **three places**: Firestore security rules, Cloud Functions validation, and the UI. A UI-only check never counts.

| # | Invariant | Enforcement | If asked to violate it, build this instead |
|---|---|---|---|
| S1 | Only **verified NGOs** (`ngos/{id}.status == "verified"`) can create or edit posts | Rules + `createPost` function + UI guard | Let unverified NGOs fill a draft that is saved but not published |
| S2 | **Group activities only.** No one-on-one requests, no home visits. `post.minSlots >= 2`, venue type ∈ {`ngo_premises`, `public_place`, `partner_facility`} | Rules + function + form has no "home" option | Turn a one-on-one need into a group session at the NGO's centre |
| S3 | **Staff present** for anything involving children or seniors: `post.audience ∈ {children, seniors}` ⇒ `post.staffPresent == true` | Rules + function + pre-ticked checkbox | Pre-tick and lock the checkbox |
| S4 | **Blood donation camps** must name a licensed partner blood centre: `post.type == "blood_camp"` ⇒ `post.partnerBloodCentre` non-empty | Function + form required field | Keep the post as a draft until a partner is named |
| S5 | **Never collect or display** PINs, OTPs (other than Firebase's own login flow), passwords, card numbers or Aadhaar numbers | No such fields anywhere; lint rule greps for `aadhaar`, `pin`, `cvv` in forms | Use phone OTP via Firebase only |
| S6 | **No personal contact details shown** between users: no phone numbers or emails on posts, claims, dashboards | Data model has no public contact fields; rules restrict `users` reads to self + admin | In-app status updates and notifications |
| S7 | **No photos of beneficiaries.** No image upload except NGO verification documents (admin-only access) | Storage rules | Text descriptions only |
| S8 | **Hours count only when confirmed:** passport totals use claims with `status == "confirmed"` only, capped at 8 hours per claim | `confirmAttendance` function; passport computed server-side | Show pending claims separately, labelled "Awaiting confirmation" |
| S9 | **Seed and demo data are fictional** and labelled "Sample" in the UI | `npm run check:data` + `SampleTag` component | Invent a clearly fictional name |
| S10 | **Audit log is append-only:** clients can never write, update or delete `auditLog` documents | Rules deny all client writes; only functions write | Write through a Cloud Function |
| S11 | **Volunteer location privacy:** store only home area + geohash precision ≤ 5 (≈ 5 km cell), never live GPS history | Data model + `updateProfile` function | Use area picker; compute distance on device |
| S12 | **Passport and profiles show positives only:** no public no-show counts or ratings | UI + rules (reliability fields readable only by self/admin) | Private reliability counters that only affect claim limits |
| S13 | **Requester privacy:** a request's public tracking page shows only status and category, never the requester's name, phone or address | `trackRequest` function returns a minimal shape | Tracking link with an unguessable token |

### 3.1 How to handle a conflicting request (no halt)
1. Build every part of the request that doesn't conflict.
2. Build the compliant alternative from the table for the part that does.
3. Log a `D-0xx` entry quoting the invariant and describing the substitution.
4. Mention it in the end-of-task report (§13).

---

## 4. Context loading

### 4.1 Read order
| Priority | File | Read when |
|---|---|---|
| 1 | `AGENTS.md` | Every session (§0–§6 always) |
| 2 | `docs/PROGRESS.md` | Every session: what's done, what's next |
| 3 | `docs/PRD.md` | Any feature work |
| 4 | `docs/ARCHITECTURE.md` | Anything touching more than one layer |
| 5 | `docs/DATA_MODEL.md` | Any change to collections, fields, rules, seed data |
| 6 | `docs/API.md` | Any Cloud Function or client call to one |
| 7 | `docs/TRUST_AND_SAFETY.md` | Posts, claims, check-in, verification, privacy |
| 8 | `docs/MATCHING.md` | Feed ranking, "I'm free now", nearby search |
| 9 | `docs/UI_SPEC.md` | Any screen or component |
| 10 | `docs/I18N.md` | Any user-visible text |
| 11 | `docs/TESTING.md` | Before declaring done |
| 12 | `docs/DECISIONS.md` | Before changing an existing choice |
| 13 | `SKILL.md` | Step-by-step playbooks |
| 14 | `docs/DEMO_SCRIPT.md`, `docs/HACKATHON_PLAN.md` | Prioritising and demo work |

### 4.2 Load only what you need
For a one-file fix, read §0–§6 here plus the one relevant doc. For a feature, read the docs listed in its row of the feature map (§7.2).

### 4.3 When documents disagree
Authority order: **§3 invariants > latest `DECISIONS.md` entry > PRD > ARCHITECTURE > DATA_MODEL/API > other docs > code comments**. Follow the higher one, fix the lower one in the same commit, and log it.

---

## 5. The operating loop

```
ORIENT → PLAN → CHANGE → VERIFY → LOG → (next task)
                    ▲         │ fail
                    └─ fix ───┘  (max 5, then R1 revert + fallback)
```

### 5.1 Orient
- Read `docs/PROGRESS.md` → pick the highest-priority unchecked task (§9 ladder).
- Restate it in one sentence. Identify its feature area (§7.2), the docs to load, whether it touches the demo path (§8) or an invariant (§3).

### 5.2 Plan (write it in your scratchpad or at the top of your report)
```
Task: <one sentence>
Area: <feature area>
Files to change/create: <list>
Invariants touched: <none | S#>
Demo path touched: <yes/no>
Verification: <commands + manual checks>
Fallback if blocked: <simpler version>
```

### 5.3 Change
- Smallest change that delivers the task.
- Logic in pure functions (`src/lib/`, `functions/src/lib/`) with unit tests.
- UI components stay presentational; data comes through hooks in `src/hooks/`.
- Every user-visible string through `t()`, added to both language files.
- Data writes that matter (claim, check-in, confirm, post publish, verify NGO) go through **Cloud Functions**, never direct client writes.
- Update docs in the same commit when behaviour changes.

### 5.4 Verify
Run in order and fix failures before moving on:
```bash
npm run lint
npm run test            # unit + component tests
npm run test:rules      # Firestore + Storage rules tests (emulator)
npm run test:functions  # Cloud Functions tests (emulator)
npm run build
npm run check:i18n
npm run check:data
```
`npm run check` runs all of them. Then do the manual checks for the area (§10). UI changes: check at 360 px and 1280 px, in English and Kannada.

### 5.5 Log and commit
- Commit with a Conventional Commit message (§12).
- Tick the task in `docs/PROGRESS.md`, add any follow-ups as new unchecked tasks.
- Add `D-0xx` entries for any assumptions.
- Move straight to the next task.

---

## 6. Commands

| Command | What it does |
|---|---|
| `npm install` | Install root (web) dependencies |
| `npm --prefix functions install` | Install Cloud Functions dependencies |
| `cp .env.example .env.local` | Local config (emulators on by default) |
| `npm run emulators` | Start Firebase emulators (Auth, Firestore, Functions, Storage, Hosting) |
| `npm run seed` | Load fictional seed data into emulators |
| `npm run dev` | Vite dev server at `http://localhost:5173` |
| `npm run test` | Vitest (web) |
| `npm run test:functions` | Vitest for `functions/` against emulators |
| `npm run test:rules` | Security rules tests against emulators |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run build` | Production build to `dist/` |
| `npm run check:i18n` | Every key exists in `en.json` and `kn.json`; placeholders match |
| `npm run check:data` | Seed data validates against schemas and invariants |
| `npm run check` | All of the above checks in sequence |
| `npm run preview:deploy` | Deploy to a Firebase Hosting **preview channel** (only if a project is configured) |

---

## 7. Repository map

```
namma-neravu/
├── AGENTS.md · CLAUDE.md · SKILL.md · README.md
├── docs/                      ← all specs (see §4.1)
├── firebase.json · .firebaserc.example · firestore.rules · firestore.indexes.json · storage.rules
├── .env.example
├── scripts/
│   ├── seed.mjs               ← loads fictional data into emulators
│   ├── check-i18n.mjs
│   └── check-data.mjs
├── functions/                 ← Cloud Functions (Node.js 20)
│   ├── package.json
│   └── src/
│       ├── index.js           ← exports all callable/trigger functions
│       ├── posts.js           ← createPost, updatePost, closePost
│       ├── claims.js          ← claimSlot, cancelClaim
│       ├── checkin.js         ← issueCheckinToken, checkIn, checkOut
│       ├── confirm.js         ← confirmAttendance
│       ├── requests.js        ← createRequest, linkRequestToPost, trackRequest
│       ├── ngos.js            ← submitNgo, verifyNgo (admin)
│       ├── notify.js          ← onPostPublished trigger → FCM
│       ├── needmap.js         ← scheduled aggregation of open requests by area
│       └── lib/               ← pure logic: validation, tokens, passport, reliability, time
├── public/                    ← PWA manifest, icons
└── src/
    ├── main.jsx · App.jsx · router.jsx
    ├── firebase.js            ← init + emulator wiring
    ├── i18n/ (index.js, en.json, kn.json)
    ├── lib/                   ← pure client logic: matching, geo, format, validation
    ├── hooks/                 ← useAuth, usePosts, useClaims, useRequests, useNgo, useLocation
    ├── components/            ← presentational UI
    └── pages/
        ├── volunteer/ (Feed, FreeNow, PostDetail, MyClaims, Passport, Profile)
        ├── ngo/ (Dashboard, Requests, NewPost, PostAttendance, ShowQr, Impact, Onboarding)
        ├── admin/ (NgoReview)
        ├── public/ (Landing, TrackRequest, CheckIn)
        └── auth/ (PhoneLogin)
```

### 7.1 Layer rules
| Layer | May import | Must not import |
|---|---|---|
| `pages/` | components, hooks, lib, i18n | `firebase.js` directly |
| `components/` | lib (formatters), i18n | hooks that fetch data, `firebase.js` |
| `hooks/` | `firebase.js`, lib | pages, components |
| `src/lib/` | other lib files | React, Firebase, browser globals, `Date.now()` (inject `now`) |
| `functions/src/lib/` | other lib files | Firebase Admin (pass data in), `Date.now()` (inject `now`) |

### 7.2 Feature map
| Feature | Main files | Docs |
|---|---|---|
| Phone login | `pages/auth/PhoneLogin.jsx`, `hooks/useAuth.js` | ARCHITECTURE §5.1, TRUST_AND_SAFETY §3 |
| NGO onboarding + verification | `pages/ngo/Onboarding.jsx`, `pages/admin/NgoReview.jsx`, `functions/src/ngos.js` | TRUST_AND_SAFETY §2, API |
| Requests + tracking | `pages/ngo/Requests.jsx`, `pages/public/TrackRequest.jsx`, `functions/src/requests.js` | PRD F3, API |
| Posting activities | `pages/ngo/NewPost.jsx`, `functions/src/posts.js` | PRD F4, DATA_MODEL, TRUST_AND_SAFETY |
| Feed + nearby + map | `pages/volunteer/Feed.jsx`, `hooks/usePosts.js`, `src/lib/geo.js` | MATCHING §2 |
| I'm free now | `pages/volunteer/FreeNow.jsx`, `src/lib/matching.js` | MATCHING |
| Claiming | `functions/src/claims.js`, `components/SlotCounter.jsx` | ARCHITECTURE §5.4, API |
| QR check-in | `pages/ngo/ShowQr.jsx`, `pages/public/CheckIn.jsx`, `functions/src/checkin.js` | TRUST_AND_SAFETY §5 |
| Confirmation + passport | `pages/ngo/PostAttendance.jsx`, `pages/volunteer/Passport.jsx`, `functions/src/confirm.js` | PRD F8–F9 |
| Need map + impact | `functions/src/needmap.js`, `pages/ngo/Impact.jsx` | PRD F10 |
| Notifications | `functions/src/notify.js` | ARCHITECTURE §6 |
| Language toggle | `src/i18n/*`, `components/LanguageToggle.jsx` | I18N |

---

## 8. The demo path (always keep this working)

Based on the river skit. Seed data creates everything needed; `npm run seed` resets it.

1. **Request:** NGO staff (Sample) logs in → Requests → sees "Waste along the river stretch near [Sample] Layout" raised by a resident (fictional) → status `received`.
2. **Post:** NGO creates a **clean-up drive** from the request: Saturday 7:00–10:00, 20 slots, venue type `public_place`. Request status → `posted`.
3. **Volunteer login:** volunteer logs in with test number `+91 90000 00001`, code `123456` (once). Stays signed in.
4. **I'm free now:** picks their area and "Saturday morning" → the clean-up drive is #1 with reasons "Same area", "Fits your time".
5. **Claim:** taps **Claim** → slot counter 20 → 19 updates live on a second browser. Request status → `volunteers_found`.
6. **Check in:** NGO opens **Show QR** → volunteer scans (or opens the check-in link) → `checked_in`.
7. **Confirm:** NGO taps **Helped** → claim `confirmed`.
8. **Passport + tracking:** volunteer's passport shows +3 hours and a neighbourhood badge; the resident's tracking link shows **Done**.
9. **Language:** toggle to Kannada at any step; everything still fits.

If you break any step, fixing it becomes your next task, ahead of everything else.

---

## 9. Priority ladder (what to build first, what to cut)

| Priority | Scope |
|---|---|
| **P0** | Phone login (emulator), verified-NGO post creation (S1–S4 enforced), feed with nearby filter, one-tap claim with live slots, QR check-in, NGO confirmation, passport, request tracking, English/Kannada toggle, mobile layout, demo path |
| **P1** | "I'm free now" with reasons, map view, NGO onboarding + admin review, push notifications, cancel claim |
| **P2** | Need map, NGO impact summary, badges and milestones, group sign-ups for colleges/companies |
| **P3** | Blood donor eligibility reminders, offline caching (PWA), analytics export |
| **Never** | One-on-one requests, home visits, payments, beneficiary photos, public ratings, AI matching, real Aadhaar collection |

When time is short, cut from the bottom up. **Never cut P0.** If a P0 item is blocked, build its fallback (§11) and keep going.

---

## 10. Definition of done

**Always**
- [ ] `npm run check` passes
- [ ] Demo path (§8) still works after `npm run seed`
- [ ] No invariant weakened (§3); rules tests cover any new data path
- [ ] No secrets, real personal data or real organisation names committed
- [ ] `docs/PROGRESS.md` updated; assumptions logged in `docs/DECISIONS.md`

**UI changes**
- [ ] Works at 360 px and 1280 px
- [ ] English and Kannada both fit (no clipped text)
- [ ] Tap targets ≥ 44 px; contrast ≥ 4.5:1; status shown with text, not colour alone
- [ ] Every input has a label; focus is visible

**Logic changes**
- [ ] Pure function with unit tests: happy path, edge cases, one invariant case
- [ ] Sensitive writes go through a Cloud Function with server-side validation

**Data changes**
- [ ] `docs/DATA_MODEL.md` and `firestore.rules` updated together
- [ ] Seed data updated; `check:data` passes
- [ ] Indexes added to `firestore.indexes.json` if a new query needs one

---

## 11. Recovery playbooks (follow, then continue)

| ID | Situation | Do this |
|---|---|---|
| R1 | You've broken the build or the demo path and can't fix it in 5 attempts | `git stash` or `git revert` to the last green commit, re-run `npm run check`, implement the simpler fallback, log it |
| R2 | A dependency won't install (network/registry) | Retry once; then implement the needed helper yourself (Haversine, small QR fallback showing the code as text) and log it |
| R3 | Firestore emulator needs Java and Java is missing | Run tests that don't need emulators; mock the repository layer in component tests; log that rules/functions tests were not run |
| R4 | Phone auth can't work locally | Use emulator test numbers; if the Auth emulator is unavailable, use the `DEV_LOGIN` persona switcher (only when `import.meta.env.DEV`), never in production builds |
| R5 | Nominatim is unreachable or rate-limited | Fall back to the area centroid table in `src/lib/areas.js`; mark the post `geoApprox: true` |
| R6 | Emulators won't start at all | Switch the repository hooks to the in-memory seed adapter (`VITE_DATA_MODE=memory`), keep building UI and pure logic, log it |
| R7 | FCM unavailable | Show in-app banners from a Firestore `notifications` subcollection instead |
| R8 | A Firestore query needs a missing index | Add it to `firestore.indexes.json`; the emulator doesn't require it, so continue |
| R9 | Two docs contradict each other | Follow §4.3, fix the lower doc, log it |
| R10 | Task is bigger than its time box | Ship the P0 slice, split the rest into new unchecked tasks in `PROGRESS.md` |
| R11 | Tests are flaky (time/race) | Inject `now` and use deterministic data; for live-update tests, await the listener with a timeout helper |
| R12 | Kannada text overflows | Allow wrapping, increase line height for `lang="kn"`, never shrink below 14 px |
| R13 | A request conflicts with an invariant | §3.1: build the compliant alternative, log, report |

---

## 12. Coding standards (summary; full detail in `SKILL.md` Part C)

- JavaScript ES2022, JSDoc on every exported function. Function components and hooks only.
- Pure logic takes `now` as a parameter; no hidden clocks or randomness.
- Cloud Functions validate input with small schema helpers and return `{ ok: true, data }` or throw `HttpsError` with a code from `docs/API.md §4`.
- Client shows `t('error.<CODE>')`; never raw error text.
- Tailwind tokens only (`bg-navy`, `text-ink`), no raw hex in JSX.
- No `console.log` in committed code (use `console.warn` for handled errors).
- Commits: Conventional Commits, e.g. `feat(claims): atomic slot booking`, `fix(checkin): reject expired tokens`, `docs(api): add trackRequest`.
- Branch naming: `feat/<area>-<short>`, `fix/<short>`. Small commits; `main` always green.

---

## 13. Reporting

### 13.1 After each task (in your reply and in the commit body)
```markdown
## Done
<one or two sentences>

## Changes
- path — what changed

## Verification
lint ✅ test ✅ rules ✅ functions ✅ build ✅ i18n ✅ data ✅
Manual: <what you checked, width, languages>
Demo path: ✅

## Invariants
<none touched | S#: how it's enforced>

## Assumptions
<D-0xx entries added, or "none">

## Next
<the next task you're starting>
```
If a check couldn't run (e.g. R3), mark it ⚠️ with the reason. Never mark it ✅.

### 13.2 `docs/PROGRESS.md` format
```markdown
## P0
- [x] Phone login with emulator test numbers
- [ ] QR check-in (in progress — issueCheckinToken done)
## P1
- [ ] I'm free now
## Follow-ups
- [ ] ...
```

---

## 14. Role modes

| Mode | What you do | Extra rules |
|---|---|---|
| **Builder** (default) | Implement tasks with the loop in §5 | Own tests for your code |
| **Reviewer** | Review a diff; output findings ranked blocker / should-fix / nit with file:line and a concrete fix | Always check §3 invariants, rules coverage, demo path, i18n, 360 px |
| **Data writer** | Create or edit seed data in `scripts/seed.mjs` | Fictional only (S9); cover all four post types, at least 6 areas, both languages; keep demo-path records exact |
| **Translator** | Add Kannada strings | Add keys to `_meta.needsReview`; never remove them yourself |
| **Hardener** (last 3 hours) | Only bug fixes, polish and copy on the demo path | No new features; log feature ideas under "Later" in `DECISIONS.md` |

---

## 15. Common pitfalls

| Pitfall | Avoid it by |
|---|---|
| Two volunteers get the last slot | `claimSlot` uses a Firestore transaction that re-reads `slotsTaken` |
| Client writes `status: "confirmed"` directly | Rules forbid clients from writing claim status; only functions do |
| Passport counts booked or checked-in claims | Passport is computed in `functions/src/lib/passport.js` from confirmed claims only |
| Old QR screenshot reused | Tokens include `postId`, window start/end and an HMAC; `checkIn` rejects outside the window |
| Volunteer GPS stored | Store area + geohash(5) only (S11) |
| Kannada breaks layout | Never fix widths on text containers; test every screen in `kn` |
| Time-zone bugs | Store `+05:30` ISO strings; format with `Intl` |
| Nominatim called on every page load | Geocode once on save and cache coordinates |
| Seed data looks real | Prefix fictional names, label "Sample" in the UI |

---

## 16. Glossary pointer
Use the exact terms in `docs/GLOSSARY.md` (request, post, activity, slot, claim, check-in, confirmation, passport, need map, verified NGO, verified volunteer) in code, UI and docs.
