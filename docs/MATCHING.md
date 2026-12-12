# Matching — feed and "I'm free now"

> **Superseded in part by D-016:** activities are matched by **exact area** only. The radius steps (5/10/20 km), neighbour-area reason and distance penalty below are no longer used.

> Rule-based, deterministic, explainable. No AI model (DECISIONS D-004).

## 1. Two ways to find activities
| Mode | How it works |
|---|---|
| **Feed** | Published posts within a radius of the volunteer's area (default 5 km), filterable by type, date and skill, sorted by start time |
| **I'm free now** | Volunteer gives area + time window (+ optional skills); app returns the **top 3** scored activities, each with reasons |

## 2. Nearby search
1. Centre = device location (if allowed, used on device only) or `homeArea` centroid.
2. `geohashQueryBounds(centre, radius)` → parallel Firestore queries on `posts.geohash` with `status == published`.
3. Filter by exact distance (`distanceBetween`) and time.
4. Radius steps if too few results: 5 km → 10 km → 20 km (UI shows "Showing activities within 10 km").

## 3. "I'm free now" pipeline
```mermaid
flowchart LR
    A["Nearby published posts"] --> F{"Hard filters"}
    F -- pass --> S["Score"]
    F -- fail --> X["Excluded"]
    S --> T["Sort + tie-break"]
    T --> TOP["Top 3 with reasons"]
```

### 3.1 Hard filters
| # | Filter |
|---|---|
| H1 | `status == published` and `slotsTaken < slots` |
| H2 | Starts at least 30 minutes from `now` |
| H3 | Activity overlaps the chosen time window by at least 60 minutes (or fully fits if shorter) |
| H4 | Within the current radius step |
| H5 | Volunteer has no active claim on it and no time clash with other active claims |
| H6 | Volunteer is not over their claim limit (TRUST_AND_SAFETY §6) |

### 3.2 Scoring
```js
export const WEIGHTS = {
  sameArea: 3,        // post.area === prefs.area
  neighbourArea: 1,   // post.area in areas[prefs.area].neighbours
  fitsWindow: 2,      // fully inside the chosen window
  skillMatch: 1,      // per matching skill, max 3
  languageMatch: 1,   // volunteer speaks a post language
  fewSlotsLeft: 1,    // slots left ≤ 3 or ≤ 20% of slots
  startsSoon: 1,      // starts within 2 h of window start
  distancePenalty: -1 // per full 5 km beyond 5 km
};
```

| Signal | Reason key | Example chip |
|---|---|---|
| sameArea | `match.reason.sameArea` | "Same area" |
| neighbourArea | `match.reason.nearby` | "Nearby: {area}" |
| fitsWindow | `match.reason.fitsTime` | "Fits your time" |
| skillMatch | `match.reason.skills` | "Matches: teaching" |
| languageMatch | `match.reason.language` | "Kannada spoken" |
| fewSlotsLeft | `match.reason.fewSlots` | "Only 2 spots left" |
| startsSoon | `match.reason.startsSoon` | "Starts at 7:00" |

### 3.3 Tie-break (deterministic)
Higher score → earlier start → fewer slots left → shorter distance → post ID.

### 3.4 Function signature
```js
/**
 * @param {Post[]} posts @param {Prefs} prefs @param {Volunteer} volunteer
 * @param {Claim[]} activeClaims @param {AreaMap} areas @param {Date} now
 * @returns {{ post: Post, score: number, reasons: string[] }[]}  // max 3
 */
export function scoreActivities(posts, prefs, volunteer, activeClaims, areas, now) {}
```

## 4. Display
- Max 3 reason chips per card, text plus icon (not colour only).
- Fewer than 3 results: show what exists plus "Look a bit further" (next radius step).

## 5. Why rules, not AI
Instant, works offline, explainable ("why was this suggested?"), testable, and fair.

## 6. Golden tests (`src/lib/matching.test.js`)
Fixed `now = Fri 2026-12-11T18:00+05:30`; window Sat 06:00–11:00; volunteer home area Jayanagar, skills `[cleanup, teaching]`, languages `[en, kn]`.

| Case | Expectation |
|---|---|
| G1 demo | `post_demo_cleanup` (Jayanagar, Sat 07:00–10:00, cleanup, 20 slots) ranks #1 |
| G2 full | If `slotsTaken == slots`, it's excluded |
| G3 clash | Active claim Sat 07:00–09:00 elsewhere → excluded |
| G4 limit | Volunteer over claim limit → empty result + `CLAIM_LIMIT` |
| G5 determinism | Shuffled input 100× → identical output |
| G6 too soon | Post starting in 10 minutes → excluded |
| G7 radius | No posts within 5 km → widens to 10 km and says so |
