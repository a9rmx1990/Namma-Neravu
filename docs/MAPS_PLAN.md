# Community Intelligence Map — implementation plan (Google Maps)

> Plan for `docs/maps.md`, using the **Google Maps JavaScript API** instead of Leaflet. Nothing here is built yet.
> Date: 2026-12-12 · Status: phases 1–4 built (D-030); phase 5 (AI narrator) built (D-031).

## 1. What we're building

One NGO page, **Community Intelligence** (opened from Impact), with a Google map of the 12 seed areas and three views:

| View | Shows per area | Source |
|---|---|---|
| Needs | open requests, by category | `needMap/{areaId}` (new job) |
| Volunteers | opted-in volunteers (count only, small groups hidden) | `volunteerMap/{areaId}` (new job) |
| Demand vs supply | both counts side by side + an indicative label | computed on the client from the two above |

Plus later phases: daily snapshots for trends, then an AI narrator that explains the numbers.
The map shows **area-level aggregates only**: one marker per area centroid, never a person or an address.

## 2. What the repo has today (Phase 0 audit)

| Topic | Finding | Consequence |
|---|---|---|
| Areas | `functions/src/lib/areas.js`: 12 areas with `lat`/`lng` centroids and en/kn names | Markers sit on centroids; no polygons, no geocoding needed |
| Request statuses | `received` → `posted` → `volunteers_found` → `done`, or `closed` (`closeRequest`) | Open = `received`, `posted`, `volunteers_found` |
| Request categories | `REQUEST_CATEGORIES` in `functions/src/lib/validation.js`: cleanup, education, eldercare, health, awareness, other | Filters use these values only |
| `needMap` | In DATA_MODEL §3.6 and API (`aggregateNeedMap`), rules `allow read: if true`; **no job exists** | Phase 1 builds it |
| Volunteer availability | **No stored availability or opt-in field.** "I'm free now" keeps its choice in page state only. `notifyOptIn` means notifications, not availability | View B needs a new, explicit opt-in field (decision D3) |
| Time windows | `src/lib/time.js` `timeWindows()`: `now`, `evening`, `satMorning`, `sunMorning` (labels exist in en/kn) | Reuse `evening`, `satMorning`, `sunMorning` as recurring availability buckets |
| Scheduled jobs | `functions/src/index.js` `schedule(every, job)` in Asia/Kolkata; jobs live in `functions/src/jobs.js`; `node scripts/run-job.mjs <name>` runs one against the emulators | Same pattern for the new jobs |
| Impact page | `src/pages/ngo/Impact.jsx` shows `impact.needMapSoon` | Replace with a link/card to the new page |
| Map libraries | None installed | Add `@vis.gl/react-google-maps` |
| AI | No AI provider in the repo | Phase 5 adds `@anthropic-ai/sdk` in `functions/` only |
| Seed data | 2 requests, ~10 volunteers | Phase 1/2 add fictional requests and opted-in volunteers so the map isn't empty |
| Roles | Since D-028, `ngo_staff` exists only after admin verification | "NGO staff" in rules already means a verified (or suspended) NGO |

## 3. Decisions needed (recommendation in bold)

| # | Question | Recommendation | Why |
|---|---|---|---|
| D1 | Map provider | **Google Maps JS API through `@vis.gl/react-google-maps`** (Google-maintained React wrapper). Map ID for Advanced Markers. **No key → a plain area list with the same data**, so tests, CI and an offline demo still work | Team request. It **needs billing enabled** on the Google Cloud project (the free monthly allowance covers a hackathon). Conflicts with AGENTS §2.2 ("no billing") and §2.3 (Leaflet default): log a decision and update the AGENTS defaults row |
| D2 | Who sees the map | **NGO staff + admin.** `needMap` stays public (as DATA_MODEL already says; it holds no personal data). `volunteerMap` and snapshots: NGO staff + admin only | Shared cross-NGO view is useful and holds aggregates only |
| D3 | What "available" means | **New opt-in on the volunteer's profile:** `availability: { optIn, windows: ['evening'\|'satMorning'\|'sunMorning'], confirmedAt }`, off by default, set through `updateProfile`. Toggle on Profile and on "I'm free now": "Count me as available in my area (count only, never my name)" | maps.md forbids inferring availability from profiles or past claims |
| D4 | When it expires | **14 days after `confirmedAt`;** the app asks to re-confirm | Keeps counts honest without live tracking |
| D5 | Small-group threshold | **k = 3.** An area with < 3 opted-in volunteers shows "Too few to show". The per-window breakdown is shown only if **every** window cell in that area is ≥ 3, otherwise only the total | Stops working out a hidden cell from total − shown cells |
| D6 | Demand vs supply label | **Show both counts, always. Label only:** "Potential volunteer shortage" when there are open requests and volunteers are hidden, zero or fewer than requests; "Potential spare capacity" when volunteers ≥ 2 × requests (or volunteers and no requests); otherwise "Roughly balanced". All labelled **indicative**. No ratio, no score (`demandSupply` in `functions/src/lib/communityMap.js`) | maps.md §4.3 |
| D7 | History | **One snapshot doc per IST day** (`communityMapSnapshots/{YYYY-MM-DD}`, 12 areas fit easily), kept **90 days**. "Up/down" shown only against the snapshot exactly 7 days earlier | Trends only with comparable data |
| D8 | AI provider | **Claude via `@anthropic-ai/sdk`, model `claude-opus-5-5`** (switch to `claude-haiku-5-5` if cost matters), structured JSON output, **deterministic mock** in the emulators and whenever no key is set. Key stored as a Functions secret | Paid service: like D1, it needs a decision against AGENTS §2.2. The demo and tests run on the mock |

Until D1–D8 are confirmed, Phase 1 (request aggregation) can start: it needs none of them.

## 4. Architecture

```
requests ──(every 30 min) aggregateNeedMap──► needMap/{area}            public read
users.availability ─(every 30 min) aggregateVolunteerMap─► volunteerMap/{area}   staff+admin
needMap + volunteerMap ─(daily 23:55 IST) snapshotCommunityMap─► communityMapSnapshots/{day}  staff+admin
                                                     │
CommunityIntelligence page ◄── useNeedMap / useVolunteerMap / useSnapshots (Firestore listeners)
        └── narrateCommunityMap (callable, NGO staff/admin) ──► Claude, or the mock
```

- Pure logic in `functions/src/lib/communityMap.js` (aggregation, suppression, bands, trend, AI-input builder, AI-output check), no Firebase, `now` passed in. The client imports the band/trend helpers from there, the same way it already imports `areas.js` and `validation.js`.
- Jobs write **all 12 areas every run** (zeros included), so a stale positive count can never survive, and re-running gives the same result.
- Clients never write any of these collections (rules deny; functions only).

## 5. Phases

### Phase 1 — Request aggregation (no decisions needed)
- `functions/src/lib/communityMap.js`: `aggregateNeeds(requests)` → `{ [areaId]: { openRequests, byCategory } }` for every area; ignores unknown areas/categories, counts only open statuses.
- `functions/src/jobs.js`: `aggregateNeedMap(now)` reads `requests` (area, category, status only), writes 12 docs with `updatedAt` in one batch, returns a summary. Export it in `index.js` with `schedule('every 30 minutes', …)`.
- Seed: ~15 more fictional requests across at least 6 areas, including some `done`/`closed` to prove they're excluded. Run the job at the end of `npm run seed` so the map has data straight away.
- Tests: unit (open statuses only, `done`/`closed` excluded, unknown area/category, empty input → 12 zero areas, idempotent); integration (job output from seed; a request that closes drops out next run); rules (client write to `needMap` denied).
- Docs: DATA_MODEL §3.6, API, PROGRESS.
- **Exit:** `node scripts/run-job.mjs aggregateNeedMap` gives correct, repeatable `needMap` docs from the seed.

### Phase 2 — Volunteer opt-in and aggregation (needs D2–D5)
- `updateProfile` accepts `availability.optIn` + `windows` (validated against the three IDs); the server sets `confirmedAt`. Turning it off clears the windows.
- UI: opt-in toggle + window checkboxes on Profile; the same toggle on "I'm free now"; a "Still available? Confirm" prompt after 14 days.
- `aggregateVolunteers(users, now)`: volunteers only, opted in, confirmed within 14 days, valid home area → total + per-window counts, then suppression (k = 3, D5). Suppressed values are stored as `{ suppressed: true }` with **no number**, so no client can ever read them.
- Job `aggregateVolunteerMap` every 30 min; rules: `volunteerMap` read for `ngo_staff`/admin only.
- Seed: opted-in volunteers so that some areas have ≥ 3 and some have 1–2 (to show suppression), plus one with an expired `confirmedAt`.
- Tests: opt-in/expiry/role filters, suppression and the per-window rule, stored docs contain no uids or numbers for hidden cells, rules (volunteer cannot read `volunteerMap`, nobody can write it).
- **Exit:** only eligible volunteers count; small groups are never visible anywhere.

### Phase 3 — Google map page (needs D1)
- Install `@vis.gl/react-google-maps`. Env: `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_MAP_ID` (in `.env.example` with empty values; real values only in git-ignored `.env.*.local`).
- Files (following the existing layout):
  - `src/pages/ngo/CommunityIntelligence.jsx` + route `/ngo/community` (guard: NGO); Impact gets a card linking to it; admin gets a link from the admin area.
  - `src/components/community-map/`: `CommunityMap.jsx` (APIProvider + Map + one AdvancedMarker per area), `AreaList.jsx` (no-key / load-failure fallback, and an accessible alternative to the map), `MapLegend.jsx`, `AreaDetailsPanel.jsx`, view selector and category filter as small inline controls.
  - `src/hooks/useCommunityMap.js`: listeners on `needMap` and `volunteerMap` (one hook, both collections).
- Markers: a pill with the **number and a short label** ("12 requests", "8 volunteers", "12 · 8"), size band + colour from the legend; never colour alone. Clicking or pressing Enter on a marker opens the details panel (category breakdown, windows if shown, updated time).
- Visible note: "Area totals, not exact locations". Stale badge if `updatedAt` > 1 hour old.
- Map language: the Maps API loads once per page in one language. Load it in the current i18n language; our own markers, legend and panel follow the toggle live, the base map's street labels change after a reload. Note this, don't fight it.
- Map options: Bengaluru bounds, `gestureHandling: 'cooperative'` (page scroll on phones), no Street View / map-type controls.
- Layout: map above, panel below on 360 px; side by side at ≥ 1024 px.
- States: loading, no requests anywhere, no opted-in volunteers, too-few, stale, one dataset missing, map failed → list.
- i18n: all strings in `en.json` + `kn.json` (`kn` keys in `_meta.needsReview`).
- Tests: `src/lib` band/legend helpers (unit); component tests with `@vis.gl/react-google-maps` mocked (jsdom can't load Google Maps): each view, filter changes counts, selecting an area, fallback list without a key.
- **Exit:** all three views work with emulator data at 360 px and 1280 px, in English and Kannada.

### Phase 4 — History (needs D7)
- Job `snapshotCommunityMap` daily at 23:55 IST: copies the current aggregates (suppressed values stay suppressed) into `communityMapSnapshots/{YYYY-MM-DD}`; deletes snapshots older than 90 days.
- `trend(current, weekAgo)` → `up` / `down` / `same` / `null` (null when no snapshot from exactly 7 days earlier, or either side is suppressed).
- Panel shows "▲ 3 since last week" only when `trend` isn't null; otherwise "No history yet".
- Seed: 8 days of fictional snapshots so the demo can show a trend.
- **Exit:** trend labels appear only when backed by a real 7-day-old snapshot.

### Phase 5 — AI insight narrator (needs D8)
- Callable `narrateCommunityMap({ view, category })`, NGO staff/admin only, limited to 10 calls per NGO per day.
- Code first: build the input from the stored aggregates (suppressed areas left out, rankings and percentages computed in code, `historicalComparisonAvailable` true only with a week-old snapshot).
- Cache the result in `communityInsights/{aggregateVersion}` (version = the aggregates' `updatedAt` + view + category), so the same data never calls the provider twice.
- Provider: `@anthropic-ai/sdk`, `claude-opus-5-5`, structured output (`output_config.format` with a JSON schema for `summary`, `observations[]`, `recommendations[]`, `limitations[]`), low effort, the SDK's built-in retries. Key: Functions secret `ANTHROPIC_API_KEY`.
- Mock: when running in the emulators (`FUNCTIONS_EMULATOR === 'true'`) or when no key is set, return a fixed, data-derived answer built in code. Tests and the demo never need the network.
- Output check before showing anything: schema valid, every `areaId` is a real area, **every number in the text appears in the input**, no trend words when `historicalComparisonAvailable` is false. Anything that fails → "Insights unavailable"; the map keeps working.
- UI: "AI-generated · based on data from <time>" label; observations and suggestions in separate lists; no button that creates or publishes anything.
- Tests: input contains no uids/names/hidden counts; invalid JSON and invented numbers are rejected; trend words rejected without history; provider error → map still works; mock works with no key.
- **Exit:** insights are grounded in the stored numbers and fail safely.

### Phase 6 — Demo hardening
- `npm run check`, the demo path (AGENTS §8), the maps.md §10 end-to-end scenario, 360 px in both languages, the "no key" fallback, a stale aggregate and a provider failure.

## 6. Google Cloud setup (someone with owner access, for D1)
1. On the Google Cloud project (coderush-2ae2e, or a separate one): enable billing, then enable **Maps JavaScript API** only.
2. Create a browser API key: **application restriction** = HTTP referrers `http://localhost:5173/*`, `https://coderush-2ae2e.web.app/*`, `https://coderush-2ae2e.firebaseapp.com/*`; **API restriction** = Maps JavaScript API. Set a daily quota cap.
3. Maps Management → create a **Map ID** (JavaScript, vector) for Advanced Markers.
4. Put both in `.env.local` / `.env.deploy.local` (git-ignored). The key is visible to browsers by design; the referrer restriction and quota protect it.

## 7. Invariants and risks
- **S6 / S11 / S12:** only area totals leave the server; no uids, names, phones or coordinates other than the fixed area centroids; small groups suppressed on the server before storage.
- **S10:** the new jobs don't touch `auditLog`.
- **No billing yet:** the Firebase project answered `BILLING_NOT_ENABLED` earlier (TESTING §3a). The Google map will not load until billing is on; the list fallback keeps the feature demoable meanwhile.
- **Map language** changes only after a reload (Phase 3 note).
- **Sparse seed data** would make the map look empty: Phases 1, 2 and 4 each add fictional data.

## 8. Order of work
Phase 1 → Phase 3 (Needs view only) gives a demoable slice first. Then Phase 2 + the Volunteers and Demand vs supply views, then Phase 4, then Phase 5.
