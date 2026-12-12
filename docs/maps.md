# Namma Neravu --- Community Intelligence Map

> **Implementation specification for the Community Intelligence Map**
>
> Covers the neighbourhood request map, volunteer availability map,
> combined demand-vs-supply view, and AI-generated insights.
>
> **Project:** Namma Neravu (ನಮ್ಮ ನೆರವು) · Team MEGA · Team ID 72\
> **Status:** Implementation plan --- not evidence that these features
> are already built.

------------------------------------------------------------------------

## 1. Purpose

Build one **Community Intelligence Map** that helps verified NGOs and
authorized administrators understand:

1.  **Community Needs:** Where open community requests are concentrated.
2.  **Volunteer Availability:** Where opted-in volunteers may be
    available, using coarse neighbourhood-level aggregation.
3.  **Demand vs Supply:** Which neighbourhoods may need additional
    volunteer recruitment or activity planning.
4.  **AI Insights:** Plain-language explanations of the aggregated data,
    with carefully qualified recommendations.

The map must show aggregate neighbourhood information, not individual
beneficiary or volunteer locations.

### Core value

Namma Neravu should help NGOs understand both **where help is needed**
and **where volunteer capacity may be available**, while preserving the
project's existing privacy and trust rules.

------------------------------------------------------------------------

## 2. Existing project context

The current application uses:

-   React 18, Vite, JavaScript/JSX and Tailwind CSS v4.
-   React Router and `react-i18next` with English and Kannada.
-   Firebase Authentication, Firestore, Storage and Cloud Functions.
-   Node.js 20 Cloud Functions.
-   Area identifiers and coarse geohash information for nearby
    discovery.
-   Firebase Emulator Suite for local development.

The existing README describes:

-   A `requests` collection.
-   A `needMap` collection intended for aggregate neighbourhood demand.
-   Coarse volunteer home-area/geohash data; no live GPS trail.
-   An NGO Impact page where the Need Map is currently marked as coming
    soon.
-   Leaflet as the intended map library, but it is not yet installed.
-   Scheduled Cloud Functions for reminders and automatic check-out.

Before implementation, read the repository's `AGENTS.md`,
`docs/PROGRESS.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md`,
`docs/DATA_MODEL.md`, `docs/API.md`, `docs/TRUST_AND_SAFETY.md`,
`docs/MATCHING.md`, `docs/UI_SPEC.md`, `docs/I18N.md`, `docs/TESTING.md`
and `docs/DECISIONS.md`. These repository documents and existing code
are authoritative. If this specification conflicts with them, stop and
resolve the conflict rather than weakening an existing invariant.

------------------------------------------------------------------------

## 3. Scope

### In scope

-   Scheduled aggregation of open requests by area and category.
-   Scheduled aggregation of opted-in volunteer availability by area.
-   A map with three views:
    -   Community Needs
    -   Volunteer Availability
    -   Demand vs Supply
-   Area selection and category filters.
-   A neighbourhood details panel.
-   Historical snapshots to support real trend analysis.
-   An AI Insight Narrator that explains supplied, validated statistics.
-   English and Kannada UI support.
-   Emulator-compatible deterministic mock AI responses.
-   Tests for aggregation, privacy, access control, UI states and
    calculations.

### Out of scope

-   Displaying an individual's home, current or precise location.
-   Live GPS tracking or location trails.
-   Publicly exposing volunteer profiles, phone numbers, emails or
    personal schedules.
-   Showing beneficiary identities, addresses, contact details or
    photos.
-   AI ranking or automatic assignment of volunteers.
-   AI verification of NGOs or automatic approval of requests,
    activities, attendance or passport hours.
-   Treating an AI recommendation as an authoritative operational
    decision.
-   Medical or disease prediction.
-   Claiming that an area is underserved solely from raw request and
    volunteer counts.

------------------------------------------------------------------------

## 4. Product behaviour

### 4.1 View A --- Community Needs

Show aggregate open-request demand by neighbourhood.

For each area, display:

-   Open request count.
-   Category-wise open request counts.
-   Last aggregation time.
-   Optional historical change, only when valid historical snapshots
    exist.

The request statuses counted by the existing planning specification are:

-   `received`
-   `posted`
-   `volunteers_found`

Terminal statuses such as `done` and `closed` are excluded. Confirm the
actual status enum and lifecycle in the current code before
implementing.

Filters:

-   All categories.
-   Cleanup.
-   Education.
-   Eldercare.
-   Health.
-   Awareness.
-   Other.

Use the category values actually defined by the repository's validation
code. Do not invent or rename stored enum values.

### 4.2 View B --- Volunteer Availability

Show only aggregate counts of volunteers who have explicitly opted in to
being discoverable/available, grouped by coarse area.

Possible aggregate dimensions, subject to existing profile fields and
consent:

-   Area.
-   Availability window or broad time bucket.
-   Broad skills or languages, only if these are already collected and
    appropriate to expose in aggregate.

Do not infer that a volunteer is available merely because their profile
exists or they have previously joined an activity. Define the meaning of
"available" from an explicit opt-in or an existing availability field
and document its expiry/refresh behaviour.

Do not display individual volunteer pins or a list of identifiable
volunteers on the map.

If there are too few volunteers in an area to safely show an aggregate,
suppress the count or show "Insufficient data". Choose and document a
minimum group-size threshold with the project team. Do not reveal a
suppressed count through filters, tooltips, downloadable data or AI
prompts.

### 4.3 View C --- Demand vs Supply

Combine the two aggregate datasets at area level.

Display:

-   Open requests.
-   Available opted-in volunteers.
-   A qualified capacity indicator such as:
    -   Potential volunteer shortage
    -   Relatively balanced
    -   Potential volunteer capacity

These are operational signals, not exact measures of unmet need.

**Do not calculate a simplistic request-to-volunteer ratio and present
it as a definitive shortage score.** One request may require different
numbers or types of volunteers. Volunteers may have different skills,
time availability and eligibility. Where reliable requirements are
unavailable, show the two counts side by side and label the comparison
as indicative.

Any category- or time-specific comparison must use compatible data. For
example, do not compare all volunteers with cleanup requests if the
available volunteers' skills or time windows are unknown.

------------------------------------------------------------------------

## 5. Map design and interaction

### Main layout

Provide a dedicated **Community Intelligence** section in the NGO Impact
area, subject to the existing route and role conventions.

Suggested layout:

1.  Page title and last-updated timestamp.
2.  View selector: Needs / Volunteers / Demand vs Supply.
3.  Category filter when relevant.
4.  Interactive map.
5.  Selected-area details panel.
6.  AI insights section, when available.
7.  Loading, empty, stale-data and error states.

### Geographic representation

Use the project's approved area identifiers and approximate area-centre
coordinates. The current application uses area centroids and marks
addresses as approximate.

-   Prefer area polygons if a reliable, appropriately licensed boundary
    dataset is available and approved.
-   Otherwise use circle markers or area-centre markers with a clear
    legend.
-   Do not imply that a marker is an exact request or volunteer
    location.
-   Do not geocode or expose individual beneficiary addresses for this
    feature.
-   Include a visible note that the map represents aggregated
    neighbourhood-level data.

### Visual encoding

Use a consistent legend and accessible contrast. Define demand bands
using documented thresholds or a data-driven classification. Avoid
arbitrary colour meanings that change between views.

For the combined view, make requests and volunteer capacity visually
distinguishable. Do not rely on colour alone; include labels, counts and
a legend.

### Area selection

Selecting an area should open a details panel with the relevant
aggregate counts and category breakdown. The panel must not expose
source request documents or volunteer records.

### Responsive behaviour

The map and details panel must work at the project's 360px mobile
target. On small screens, use a stacked layout or a bottom sheet/panel.
Keep controls touch-friendly and test both English and Kannada text
expansion.

------------------------------------------------------------------------

## 6. Data model proposal

The following is a proposal, not a claim that these exact fields already
exist. Inspect `docs/DATA_MODEL.md` and the current Firestore documents
before finalizing field names.

### 6.1 `needMap/{areaId}`

Example:

``` json
{
  "areaId": "jayanagar",
  "openRequests": 12,
  "byCategory": {
    "cleanup": 6,
    "education": 3,
    "awareness": 2,
    "eldercare": 1
  },
  "updatedAt": "Firestore Timestamp"
}
```

Rules:

-   Counts are computed server-side from eligible request records.
-   Never include request IDs, beneficiary details or precise
    coordinates.
-   Ensure areas with no current open requests do not retain misleading
    stale positive counts. Decide whether to write zero documents for
    all known areas or delete/overwrite stale documents, and test the
    chosen approach.
-   Re-running aggregation with unchanged source data must produce the
    same result (idempotency).

### 6.2 `volunteerMap/{areaId}`

Example proposal:

``` json
{
  "areaId": "jayanagar",
  "availableVolunteers": 8,
  "byAvailabilityWindow": {
    "weekendMorning": 5,
    "weekdayEvening": 3
  },
  "updatedAt": "Firestore Timestamp"
}
```

Only include availability dimensions that are supported by actual
user-consented fields. Do not add speculative profile fields solely to
populate the map.

Apply a minimum group-size/privacy threshold. Decide whether suppressed
values are omitted or represented with a non-numeric suppression state.
Ensure no client can infer hidden values by combining multiple filtered
results.

### 6.3 Historical snapshots

Current aggregate documents are overwritten and cannot by themselves
establish historical trends.

Use a separate, retention-limited collection, for example:

`communityMapSnapshots/{snapshotId}`

Potential shape:

``` json
{
  "periodStart": "Firestore Timestamp",
  "periodEnd": "Firestore Timestamp",
  "areas": {
    "jayanagar": {
      "openRequests": 12,
      "byCategory": {
        "cleanup": 6,
        "education": 3
      },
      "availableVolunteers": 8
    }
  },
  "createdAt": "Firestore Timestamp"
}
```

This is an illustrative schema. Consider document-size limits and write
costs; for larger area sets, use one document per snapshot and area.
Define retention and access controls. Historical snapshots must contain
aggregates only.

Do not claim "increasing", "decreasing", "trend" or "forecast" unless
comparable snapshots exist for the relevant periods and the calculation
supports the claim.

------------------------------------------------------------------------

## 7. Backend implementation

### 7.1 `aggregateNeedMap`

Purpose: recompute current open-request counts by area and category.

Suggested flow:

1.  Query eligible open requests using the verified status enum.
2.  Read only fields required for aggregation, such as area, category
    and status.
3.  Pass plain records into a pure aggregation function.
4.  Aggregate counts by area and category.
5.  Write the complete current aggregate safely.
6.  Handle areas that no longer have open requests.
7.  Return a summary useful for logs and local job scripts.

The pure function belongs in `functions/src/lib/` and must not import
Firebase, React or call `Date.now()`. Pass time into functions that need
it.

The handler belongs in the existing jobs layer and should follow the
repository's established scheduled-job pattern.

Schedule: every 30 minutes, using the existing scheduling helper and
timezone convention. Confirm the actual helper and export conventions in
`functions/src/index.js` before adding the job.

### 7.2 `aggregateVolunteerMap`

Purpose: recompute aggregate counts of explicitly opted-in volunteers by
coarse area.

Before implementation, inspect the user/profile data model and
establish:

-   Which field means a volunteer has opted in.
-   Whether availability is current or historical.
-   How availability expires.
-   Which area field is approved for aggregation.
-   Whether the data can be safely aggregated without exposing small
    groups.

Use server-side Admin SDK access. Do not create a client-side query that
exposes volunteer profiles to other users.

Schedule and cadence should be chosen based on how quickly the
availability data changes. A 30-minute cadence may be acceptable if
availability is not intended to be real-time; otherwise document the
trade-off. Never label stale data as live.

### 7.3 Combined demand/supply calculations

Prefer deterministic pure functions that consume the two aggregate
datasets and produce qualified area-level indicators.

Keep the underlying counts visible where safe. If the system lacks
request-level volunteer requirements, do not invent a precise capacity
score.

### 7.4 Security and Firestore rules

All aggregate writes must be performed by trusted server code. Client
writes must be denied.

Review read access carefully:

-   NGO users should see only the data their role is authorized to see.
-   If the product intends a shared cross-NGO neighbourhood map, make
    that an explicit product/security decision and expose only
    privacy-safe aggregate documents.
-   Do not assume that the existing public read rule for `needMap`
    automatically authorizes the volunteer aggregate collection.
-   Do not expose private source collections to make map queries easier.
-   Add rule tests for authorized and unauthorized reads/writes.

All trust-sensitive actions remain behind Cloud Functions. Do not weaken
existing security rules or invariants.

------------------------------------------------------------------------

## 8. AI --- Need Map Insight Narrator

### Purpose

Explain aggregate community statistics in clear language and suggest
possible NGO actions.

The AI is an explanatory assistant, not the source of truth and not an
automated decision-maker.

### Input pipeline

1.  Read authorized aggregate data on the server.
2.  Calculate rankings, percentages and comparisons in deterministic
    code.
3.  Include historical comparisons only when sufficient valid snapshots
    exist.
4.  Remove suppressed small-group values and any unnecessary sensitive
    details.
5.  Send the minimum required aggregate statistics to the AI provider.
6.  Request structured output.
7.  Validate the returned structure and claims.
8.  Display insights with the data period and last-updated timestamp.

### Example input

``` json
{
  "period": "current",
  "areas": [
    {
      "area": "jayanagar",
      "openRequests": 12,
      "byCategory": {
        "cleanup": 6,
        "education": 3,
        "awareness": 2,
        "eldercare": 1
      },
      "availableVolunteers": 8
    }
  ],
  "historicalComparisonAvailable": false
}
```

### Example output contract

``` json
{
  "summary": "Jayanagar has 12 open requests in the supplied data.",
  "observations": [
    {
      "areaId": "jayanagar",
      "text": "Cleanup is the largest request category, with 6 of 12 open requests."
    }
  ],
  "recommendations": [
    {
      "areaId": "jayanagar",
      "text": "Consider reviewing volunteer availability and planning a group cleanup activity."
    }
  ],
  "limitations": [
    "Historical data was not supplied, so no demand trend can be established."
  ]
}
```

The exact schema should be finalized in code and validated at runtime.

### AI guardrails

-   AI may explain supplied statistics; it must not invent counts or
    percentages.
-   Numeric facts should be calculated in code and validated against the
    input.
-   AI must distinguish observed facts from suggestions.
-   AI must not infer individual needs, identities, health conditions or
    precise locations.
-   AI must not claim that demand is increasing without historical
    evidence.
-   AI must not automatically create or publish an activity.
-   Any generated activity draft requires NGO review and existing
    validation.
-   Keep provider credentials server-side.
-   Rate-limit requests and handle provider errors.
-   Cache insights by aggregate version/time window to avoid unnecessary
    calls.
-   Label content as AI-generated and show the data freshness timestamp.

### Local development

Use a deterministic mock provider when running against Firebase
emulators. The normal test/check workflow must not require a live AI key
or external network access.

------------------------------------------------------------------------

## 9. Frontend implementation

Follow the existing architecture:

-   Pages use hooks and `src/lib`.
-   Hooks may use the Firebase client module.
-   Pure functions in `src/lib` must not import React or Firebase.
-   All visible strings must use `t()` and be present in both English
    and Kannada translation files.

Potential implementation units (adapt names to existing conventions):

``` text
src/
  pages/
    ngo/
      CommunityIntelligence.jsx
  components/
    community-map/
      CommunityMap.jsx
      MapViewSelector.jsx
      MapLegend.jsx
      AreaDetailsPanel.jsx
      CategoryFilter.jsx
      DemandSupplySummary.jsx
      InsightNarrator.jsx
  hooks/
    useNeedMap.js
    useVolunteerMap.js
    useCommunityMapInsights.js
  lib/
    communityMap.js
```

Do not create duplicate hooks or components if equivalent project
components already exist. Check current files first.

### UI states to implement

-   Loading.
-   Successful data display.
-   No requests in any area.
-   No opted-in volunteers.
-   Insufficient data / privacy suppression.
-   Stale aggregate data.
-   Partial data (one aggregation available, the other unavailable).
-   AI insights loading.
-   AI unavailable or rate-limited.
-   No historical data.
-   Map library or tile provider unavailable.

The rest of the dashboard should remain usable if the map or AI provider
fails.

------------------------------------------------------------------------

## 10. Testing and acceptance criteria

### Aggregation tests

-   Only eligible open request statuses are counted.
-   `done` and `closed` are excluded.
-   Counts are grouped by area and category correctly.
-   Unknown/missing area or category values are handled safely.
-   Empty input produces a correct empty/zero result.
-   Repeated execution is idempotent.
-   Areas with old positive counts are cleared or set to zero according
    to the chosen strategy.
-   Volunteer aggregation includes only opted-in volunteers whose
    availability is still valid.
-   Privacy suppression is applied consistently.

### Security tests

-   Clients cannot write aggregate documents.
-   Unauthorized roles cannot read restricted aggregate data.
-   No map response includes phone numbers, emails, beneficiary details,
    volunteer IDs or precise coordinates.
-   Small-group values cannot be reconstructed through filters or
    repeated queries.
-   Existing S1--S13 invariants remain intact.

### UI tests

-   Each of the three map modes works.
-   Category filters update the displayed request data.
-   Selecting an area opens the correct aggregate details.
-   Empty, stale, loading and error states render correctly.
-   English and Kannada strings exist and display correctly.
-   Layout works at 360px width.
-   Map controls are keyboard/touch accessible and do not rely on colour
    alone.

### AI tests

-   AI receives only the intended aggregate input.
-   Invalid JSON/schema output is rejected safely.
-   Unsupported numeric claims are not displayed.
-   No trend is claimed when historical data is absent.
-   AI provider failure does not break the map.
-   Mock mode works without API credentials.
-   AI cannot invoke trust-sensitive operations.

### End-to-end acceptance scenario

1.  Start Firebase emulators.
2.  Seed the existing fictional sample data.
3.  Run `aggregateNeedMap` manually using the repository's job runner.
4.  Run volunteer aggregation using safe test records, if the existing
    data model supports it.
5.  Open the NGO Community Intelligence page.
6.  Confirm the Needs view shows the expected neighbourhood aggregates.
7.  Confirm the Volunteer view shows only privacy-safe aggregate
    availability.
8.  Confirm Demand vs Supply clearly labels its comparison as
    indicative.
9.  Select an area and verify its category/count details.
10. Generate an insight using the mock AI provider.
11. Confirm that the AI does not invent historical trends.
12. Switch between English and Kannada.
13. Repeat the relevant checks at 360px width.
14. Run the repository's full `npm run check` workflow.

Use only fictional sample data in the demo. Keep all sample records
labelled Sample.

------------------------------------------------------------------------

## 11. Implementation phases

### Phase 0 --- Repository audit

-   Read the authoritative agent instructions and progress checklist.
-   Inspect the current area constants, request schema/statuses,
    volunteer profile schema, availability/opt-in fields and Firestore
    rules.
-   Inspect the existing Impact page, map-related dependencies and
    scheduled-job helpers.
-   Record decisions and any schema gaps before coding.

**Exit condition:** A short implementation note identifies exact
existing fields, access rules, files to modify and any required product
decisions.

### Phase 1 --- Request aggregation

-   Implement pure request aggregation.
-   Implement the scheduled handler and manual job runner integration.
-   Add tests and seed support.
-   Add or confirm safe aggregate read rules.
-   Verify stale area documents are handled.

**Exit condition:** `needMap` contains correct, repeatable aggregates
from emulator seed data.

### Phase 2 --- Volunteer aggregation

-   Confirm explicit availability/opt-in semantics.
-   Implement privacy-safe server-side aggregation.
-   Add group-size suppression and tests.
-   Define data freshness and schedule.

**Exit condition:** Only eligible, opted-in volunteers contribute to
safe area-level counts.

### Phase 3 --- Interactive map

-   Install and integrate the approved map library.
-   Implement Needs, Volunteers and Demand vs Supply views.
-   Add legends, filters, area details and responsive behaviour.
-   Add English/Kannada translations.

**Exit condition:** All map views work with emulator data at desktop and
360px mobile widths.

### Phase 4 --- Historical data

-   Implement aggregate-only periodic snapshots.
-   Define retention and access controls.
-   Add comparable period calculations.
-   Clearly handle missing or incomplete history.

**Exit condition:** Trend labels are shown only when backed by valid
comparable snapshots.

### Phase 5 --- AI Insight Narrator

-   Add server-side AI callable/function with authentication, role
    checks and rate limits.
-   Implement deterministic input calculations.
-   Add structured output validation.
-   Add mock provider and tests.
-   Display observations, recommendations, limitations and freshness.

**Exit condition:** AI explanations are grounded in supplied aggregates
and fail safely.

### Phase 6 --- Demo hardening

-   Verify all safety invariants.
-   Run full tests and build.
-   Complete manual English/Kannada checks at 360px.
-   Test stale data and provider failure.
-   Rehearse the end-to-end demonstration.

**Exit condition:** Existing demo flows still work and the Community
Intelligence Map can be demonstrated reliably.

------------------------------------------------------------------------

## 12. Suggested judge demonstration

Use a short, cause-and-effect story:

1.  Show a resident's fictional community request.
2.  Run the aggregation job and show the neighbourhood count update.
3.  Open the Needs map and select the affected area.
4.  Switch to Volunteer Availability.
5.  Switch to Demand vs Supply and explain that the indicator is
    approximate and based on aggregate data.
6.  Open the AI Insight Narrator and show a grounded recommendation.
7.  Explain the privacy boundary: no beneficiary or volunteer pins, no
    phone numbers, and no live GPS.
8.  Switch the interface to Kannada.

### Suggested pitch

> "Namma Neravu doesn't just connect volunteers with NGOs. Our Community
> Intelligence Map helps NGOs see where community needs are
> concentrated, understand where opted-in volunteer capacity exists, and
> make better-informed decisions --- without exposing the people who
> need help or the volunteers who offer it."

------------------------------------------------------------------------

## 13. Decisions required before implementation

Do not silently assume answers to these questions:

1.  **Map audience:** Is the map available to all verified NGOs, only
    the owning NGO, administrators, or a combination?
2.  **Volunteer opt-in:** Which existing field explicitly indicates that
    a volunteer wants to be counted as currently available?
3.  **Availability expiry:** When does an availability declaration stop
    counting?
4.  **Privacy threshold:** What minimum group size is required before
    showing an area-level volunteer count?
5.  **Area geography:** Are the existing area centroids sufficient for
    the first release, or is an approved polygon dataset available?
6.  **Demand/supply meaning:** Which request categories and volunteer
    skills/availability can legitimately be compared?
7.  **History:** What snapshot cadence and retention period are
    appropriate?
8.  **AI provider:** Which provider and deployment configuration are
    approved for the project?

Record decisions in `docs/DECISIONS.md` and update `docs/DATA_MODEL.md`,
`docs/API.md`, `docs/ARCHITECTURE.md`, `docs/TRUST_AND_SAFETY.md`,
`docs/TESTING.md` and `docs/PROGRESS.md` as appropriate.

------------------------------------------------------------------------

## 14. Non-negotiable project invariants

The implementation must preserve the existing safety rules, including:

-   Only verified NGOs can publish activities.
-   Group activities and approved venue constraints remain enforced.
-   Children/senior activities retain the required staff-presence
    safeguards.
-   Blood donation camps require a licensed partner blood centre.
-   No Aadhaar or unnecessary sensitive personal data.
-   Phone numbers and emails are not exposed to other users.
-   No beneficiary photos.
-   Passport hours are based only on NGO-confirmed attendance and remain
    capped as specified.
-   Audit logs remain append-only and server-controlled.
-   Volunteer location remains coarse area/geohash, never a live GPS
    trail.
-   Profiles continue to show positives only; do not add public
    reliability scoring.
-   Public request tracking remains minimal.

**The map is an aggregate planning tool, not a people-tracking tool.**

------------------------------------------------------------------------

## 15. Definition of done

The Community Intelligence Map is complete when:

-   Request aggregates are correct and automatically refreshed.
-   Volunteer aggregates are based on explicit, valid opt-in and are
    privacy-protected.
-   All three views work.
-   Demand/supply claims are appropriately qualified.
-   Historical trends are based on stored comparable snapshots.
-   AI insights are schema-validated, grounded and clearly labelled.
-   Mock mode works offline with the Firebase Emulator Suite.
-   Firestore rules and tests protect source and aggregate data.
-   English and Kannada are complete.
-   The interface works at 360px.
-   Existing application flows and safety invariants remain intact.
-   The full project check/build passes.
