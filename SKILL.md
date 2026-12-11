---
name: namma-neravu-dev
description: Step-by-step playbooks for building and changing Namma Neravu (React + Firebase platform connecting verified NGOs with verified local volunteers). Use when adding screens, Cloud Functions, Firestore collections or rules, seed data, Kannada strings, matching rules, QR check-in, passport logic, or preparing the demo.
---

# Namma Neravu — development skill

`AGENTS.md` says **how to behave** (autonomy, invariants, loop). This file says **how to do specific jobs**. Every playbook is self-contained: inputs, steps, verification, fallback. None of them needs a human to answer a question.

- **Part A:** playbooks
- **Part B:** checklists
- **Part C:** coding conventions

Before any playbook: read `AGENTS.md` §0–§6. After any playbook: run `npm run check`, confirm the demo path, update `docs/PROGRESS.md`, and report using `AGENTS.md` §13.

---

# Part A — Playbooks

| # | Playbook | Use when |
|---|---|---|
| A1 | Bootstrap the repo from zero | First session, empty repo |
| A2 | Add a page (route) | New screen |
| A3 | Add a callable Cloud Function | New sensitive write or server logic |
| A4 | Add or change a Firestore collection/field | Data model change |
| A5 | Write or extend security rules | Any new read/write path |
| A6 | Add seed data | New sample NGOs, posts, requests, volunteers |
| A7 | Add UI text (English + Kannada) | Any visible string |
| A8 | Change "I'm free now" scoring | Matching weights or signals |
| A9 | Add a post type | New kind of activity |
| A10 | Work with QR check-in | Tokens, windows, check-in page |
| A11 | Change passport, hours or badges | Passport logic |
| A12 | Add a notification | Push or in-app message |
| A13 | Maps and nearby search | Map view, geocoding, radius queries |
| A14 | Fix a bug | Any defect |
| A15 | Review a change | Reviewer mode |
| A16 | Prepare and rehearse the demo | Last hours |

---

## A1 — Bootstrap the repo from zero

1. `npm create vite@latest namma-neravu -- --template react` (or scaffold files manually if offline, per AGENTS.md R2).
2. Install web deps: `react-router-dom react-i18next i18next firebase leaflet react-leaflet geofire-common qrcode`; dev deps: `tailwindcss postcss autoprefixer vitest @testing-library/react @testing-library/jest-dom jsdom eslint prettier @firebase/rules-unit-testing`.
3. `npx tailwindcss init -p`; add tokens from `docs/UI_SPEC.md §1` to `tailwind.config.js`.
4. `firebase init` (or write files by hand): Firestore, Functions (JavaScript, Node 20), Hosting (`dist`, SPA rewrite), Storage, Emulators (Auth 9099, Firestore 8080, Functions 5001, Storage 9199, Hosting 5000, UI 4000).
5. Create `src/firebase.js`: initialise app from `import.meta.env.VITE_FIREBASE_*`; if `VITE_USE_EMULATORS === 'true'`, connect Auth, Firestore, Functions and Storage emulators.
6. Create `.env.example` with placeholder `VITE_FIREBASE_*` values (`demo-namma-neravu` project ID) and `VITE_USE_EMULATORS=true`.
7. Add npm scripts from `AGENTS.md §6`.
8. Create `scripts/seed.mjs`, `scripts/check-i18n.mjs`, `scripts/check-data.mjs` (A6, A7).
9. Write starter `firestore.rules` and `storage.rules` that **deny everything**, then open paths one by one (A5).
10. Create `docs/PROGRESS.md` from the P0–P2 list in `AGENTS.md §9`.
11. Verify: `npm run emulators` + `npm run seed` + `npm run dev` shows the landing page; `npm run check` is green.

**Fallback:** if `firebase init` can't run, write `firebase.json` manually (template in `docs/TESTING.md §2`).

---

## A2 — Add a page (route)

1. Check that the screen is in `docs/UI_SPEC.md §3`. If it isn't, build the closest listed screen and log a `D-0xx`.
2. Create `src/pages/<area>/<Name>.jsx`:
   ```jsx
   export default function Name() {
     const { t } = useTranslation();
     const { data, loading, error } = useSomething();
     if (loading) return <PageSkeleton />;
     if (error) return <ErrorState messageKey={`error.${error.code}`} />;
     return (
       <PageShell title={t('name.title')}>
         {/* presentational components only */}
       </PageShell>
     );
   }
   ```
3. Add the route in `src/router.jsx`, wrapped in `<RequireRole role="volunteer|ngo_staff|admin">` where needed.
4. Data comes from hooks (`src/hooks/`); writes call functions via `httpsCallable`.
5. Add strings (A7). Check 360 px and Kannada.

---

## A3 — Add a callable Cloud Function

1. Define the contract in `docs/API.md` first: name, input, output, errors, invariants.
2. Put pure validation and decision logic in `functions/src/lib/<name>.js` with `now` injected; write unit tests.
3. Implement in `functions/src/<domain>.js`:
   ```js
   exports.claimSlot = onCall(async (req) => {
     const uid = requireAuth(req);
     const { postId } = parse(req.data, { postId: 'string' });
     return db.runTransaction(async (tx) => {
       const post = await getOrThrow(tx, `posts/${postId}`, 'POST_NOT_FOUND');
       assertCanClaim({ post, uid, claims: await userActiveClaims(tx, uid), now: new Date() });
       // ... writes ...
       return { ok: true, data: { claimId } };
     });
   });
   ```
4. Errors: throw `HttpsError` with a code from `docs/API.md §4`; client maps to `t('error.<CODE>')`.
5. Write an audit entry for state changes listed in `docs/DATA_MODEL.md §3.7`.
6. Export from `functions/src/index.js`.
7. Test with `npm run test:functions` against emulators: success, each error, invariant case.

---

## A4 — Add or change a Firestore collection or field

1. Update `docs/DATA_MODEL.md` (schema table + example).
2. Update `firestore.rules` (A5) and rules tests.
3. Update functions that write it and hooks that read it.
4. Add needed composite indexes to `firestore.indexes.json`.
5. Update `scripts/seed.mjs` and `scripts/check-data.mjs`.
6. Run `npm run check`.

Fields are added, never silently renamed. To rename: add the new field, migrate in seed, remove the old field in a later commit.

---

## A5 — Write or extend security rules

1. Start from deny-all. Open only what's needed.
2. Helper functions at the top of `firestore.rules`: `signedIn()`, `isSelf(uid)`, `role()`, `isAdmin()`, `isStaffOf(ngoId)`.
3. Protected fields (status fields, `slotsTaken`, claim states, `auditLog`, NGO verification) are **never** writable by clients.
4. For each new path, add tests in `tests/rules/*.test.js` with `@firebase/rules-unit-testing`: allowed case, denied case for each other role, protected-field write denied.
5. `npm run test:rules`.

---

## A6 — Add seed data

1. Edit `scripts/seed.mjs`. All records fictional (S9): invented names with a "(Sample)" suffix in `displayName`, fictional street lines, real Bengaluru area names allowed.
2. Coverage: ≥ 6 areas, all four post types, at least one request in each status, two volunteers (one new, one with confirmed history), one verified NGO per area plus one pending NGO.
3. Keep the demo-path records exactly as in `docs/DEMO_SCRIPT.md §2`.
4. Emulator test phone numbers only (`docs/TESTING.md §3`).
5. `npm run seed` then `npm run check:data`.

---

## A7 — Add UI text (English + Kannada)

1. Key format: `<area>.<element>` e.g. `freeNow.cta`, `post.slotsLeft_other`.
2. Add to `src/i18n/en.json` and `src/i18n/kn.json` in the same change.
3. If the Kannada isn't from the approved glossary (`docs/I18N.md §4`), add the key to `kn.json → _meta.needsReview`.
4. Interpolate variables: `t('post.slotsLeft', { count })`. Never concatenate translated fragments.
5. `npm run check:i18n`; view the screen in Kannada at 360 px.

---

## A8 — Change "I'm free now" scoring

1. Read `docs/MATCHING.md`. Weights live only in `src/lib/matching.js → WEIGHTS`.
2. Each signal must produce a reason key (`match.reason.*`).
3. Update golden tests in `src/lib/matching.test.js`; the demo case (MATCHING §6, G1) must keep the demo clean-up drive at #1.
4. No randomness; deterministic tie-breaks.
5. Document the change in `MATCHING.md` and log a `D-0xx`.

---

## A9 — Add a post type

1. Add to the `type` enum in `DATA_MODEL.md §3.3`, `functions/src/lib/validation.js`, and the NewPost form.
2. Define its required fields and invariant checks (like S4 for `blood_camp`).
3. Add icon, label and description keys (A7).
4. Add at least one seed post (A6).
5. Update the "What NGOs can post" section in `docs/PRD.md`.

---

## A10 — Work with QR check-in

1. Token format: `base64url(postId.windowStart.windowEnd).hmacSha256(secret, payload)` (see `docs/TRUST_AND_SAFETY.md §5`).
2. The secret comes from Functions config (`CHECKIN_SECRET`); locally from `functions/.env.local` with a dev value.
3. QR encodes `https://<host>/checkin?t=<token>`. The NGO page renders it with `qrcode`, plus the 6-character manual code.
4. `checkIn` verifies signature, time window (start −30 min … end), and that the user has a `booked` claim.
5. Tests: valid, tampered, expired, not booked, already checked in.

---

## A11 — Change passport, hours or badges

1. Logic lives in `functions/src/lib/passport.js` (pure). The client only displays `users/{uid}.passport`.
2. Count **confirmed** claims only; hours per claim = `min(actualHours ?? plannedHours, 8)` (S8).
3. Badges: first confirmed activity in an area → area badge; milestones at 5, 25, 100 hours; one badge per post type completed.
4. Never add negative fields (S12).
5. Tests in `functions/src/lib/passport.test.js`.

---

## A12 — Add a notification

1. Add the message template keys (A7).
2. Implement in `functions/src/notify.js` (trigger or scheduled).
3. Target by area geohash prefix and opt-in; never more than 3 pushes per user per day.
4. Fallback: write to `users/{uid}/notifications` (in-app banner).

---

## A13 — Maps and nearby search

1. Show maps with `react-leaflet` + OSM tiles; attribution required (`© OpenStreetMap contributors`).
2. Geocode NGO and post addresses once on save (Nominatim) in the function; store `lat`, `lng`, `geohash` (precision 9 for venues).
3. Nearby: `geohashQueryBounds([lat, lng], radiusMeters)` → parallel queries → filter by exact distance with `distanceBetween`.
4. Volunteers: store `homeArea` and `homeGeohash` (precision 5) only (S11). Live location used on device only, never saved.
5. Fallback: area centroid table in `src/lib/areas.js` (AGENTS R5).

---

## A14 — Fix a bug

1. Reproduce with exact steps, role, language and width.
2. Write a failing test first (unit, rules or function test).
3. Smallest fix; confirm no invariant weakened.
4. `npm run check` + demo path. Report the root cause in one sentence.

---

## A15 — Review a change

Output:
```markdown
### Blockers
- path:line — problem — fix
### Should fix
### Nits
### Verified
Invariants S1–S13 ✅ · Rules tests ✅ · Demo path ✅ · i18n ✅ · 360 px ✅
```
Always check: sensitive writes via functions only, protected fields denied in rules, passport counts confirmed only, no contact details exposed, Kannada fits.

---

## A16 — Prepare and rehearse the demo

1. Switch to Hardener mode (AGENTS.md §14): no new features.
2. `npm run seed`; walk `docs/DEMO_SCRIPT.md` on a phone in both languages.
3. Open two browsers (volunteer + NGO) to show live slot updates.
4. Keep the QR page open on a laptop for the scan.
5. Rehearse the judge Q&A in `docs/DEMO_SCRIPT.md §4`.

---

# Part B — Checklists

### B1 — New Cloud Function
- [ ] Contract in `docs/API.md`
- [ ] Auth required; role checked
- [ ] Input parsed and validated
- [ ] Invariants enforced server-side
- [ ] Transaction where counts or states change
- [ ] Audit entry for state changes
- [ ] Tests: success, each error, invariant

### B2 — New screen
- [ ] Listed in UI_SPEC
- [ ] Loading, empty, error states
- [ ] Strings in both languages
- [ ] 360 px and Kannada checked
- [ ] Keyboard and screen-reader labels

### B3 — New data path
- [ ] DATA_MODEL updated
- [ ] Rules + rules tests
- [ ] Indexes
- [ ] Seed + check:data

---

# Part C — Coding conventions

### C1 Language and style
- JavaScript ES2022 + JSX, JSDoc for exported functions. Prettier defaults (100 chars, single quotes). ESLint with react, react-hooks, jsx-a11y.

### C2 Naming
| Thing | Convention | Example |
|---|---|---|
| Components/pages | PascalCase `.jsx` | `SlotCounter.jsx` |
| Hooks | `useX.js` | `usePosts.js` |
| Lib modules | camelCase `.js` | `matching.js` |
| Functions (callable) | camelCase verbs | `claimSlot` |
| Error codes | UPPER_SNAKE | `POST_FULL` |
| i18n keys | `area.element` | `post.claim` |
| Collections | camelCase plural | `posts`, `auditLog` |

### C3 React
- Function components; props destructured; keys are IDs.
- Derive with `useMemo`; avoid `useEffect` for derived state.
- Firestore listeners only in hooks; always unsubscribe on unmount.

### C4 Logic
- Pure functions in `lib/`, `now` injected, no side effects.
- Return plain objects; throw only at the function boundary.

### C5 Styling
- Tailwind tokens only; mobile first; never fix widths on text containers.

### C6 Git
- Conventional Commits; small commits; `main` always green; PR description = AGENTS.md §13 report.
