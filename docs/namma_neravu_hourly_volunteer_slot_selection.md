# Namma Neravu
## Implementation Specification: Volunteer Hour-by-Hour Availability Selection

**Purpose:** Add a simple hourly time-slot selection feature to the existing Namma Neravu platform. An NGO defines an activity time range. The system divides that range into one-hour slots, and each volunteer chooses exactly which hourly slots they can serve.

**Scope boundary:** This document covers only the hourly slot creation, volunteer selection, validation, storage, and display described below. Do not implement the separate confirmation, reminder, automatic waiting-list promotion, or advanced volunteer allocation workflow from other specifications as part of this task. Those can be considered later.

---

# A. Non-negotiable implementation rules

Claude, follow these rules strictly:

1. Inspect the existing Namma Neravu repository, Git status, activity creation flow, volunteer application flow, user model, database schema, backend routes/services, frontend components, and tests before editing.
2. Do not assume the framework, database, ORM, or project structure. Use the existing stack and conventions discovered in the repository.
3. This is an incremental feature addition. Do not rebuild or redesign the platform.
4. Preserve all existing functionality, data, routes, authentication, dashboards, styles, and activity workflows.
5. Do not modify unrelated files or features. Do not drop tables, reset databases, delete records, or rename existing fields.
6. Reuse existing activity and application models where possible. Do not create duplicate activity, user, or registration systems.
7. Check the current Git status before editing. Do not overwrite uncommitted user changes. Keep changes small and review the diff.
8. Do not add unnecessary packages or infrastructure. Use the existing database and ORM.
9. Do not fake selections or allocation results in the frontend. Persist actual volunteer selections through the backend.
10. Validate all selections on the backend. Frontend checkbox validation is only for user experience.
11. If a required business rule cannot be implemented safely with the current architecture, stop and explain the issue before making a major architectural change.
12. Implement in small stages and run tests after each stage. Do not claim success unless tests pass.

---

# 1. NGO creates an activity and defines its duration

When an NGO creates an activity, it specifies:
- Activity title and existing activity details.
- Activity start time.
- Activity end time.
- The number of volunteers required for each one-hour slot, if the existing product requires a staffing target.

The system must divide the activity duration into consecutive one-hour slots.

### Example

The NGO creates an activity from **2:00 PM to 6:00 PM**.

The system creates four selectable hourly slots:

| Slot | Time |
|---|---|
| Slot 1 | 2:00 PM–3:00 PM |
| Slot 2 | 3:00 PM–4:00 PM |
| Slot 3 | 4:00 PM–5:00 PM |
| Slot 4 | 5:00 PM–6:00 PM |

Show these slots as four separate selection boxes or checkboxes on the volunteer application screen.

Do not show only two large blocks (2–4 PM and 4–6 PM) when the activity is four hours long. The volunteer must be able to select each individual hour.

### Slot generation rules

1. Generate slots from the activity's start and end time in one-hour increments.
2. Use a consistent timezone for the activity.
3. Store exact start and end timestamps for every slot.
4. Do not generate duplicate slots if the activity is edited or the page is refreshed.
5. Validate that the activity end is later than its start.
6. If the duration is not an exact multiple of one hour, do not silently round or discard time. Preserve the remaining partial interval as a clearly labelled shorter final slot, or ask the product owner to confirm the desired rule before implementing.
7. If the activity start/end time changes after volunteers have selected slots, do not silently delete or move their selections. Detect the impact and require a safe update/reconfirmation flow, or ask before implementing the change.

---

# 2. Volunteer chooses the hours they can contribute

On the activity application screen, show every generated hourly slot as a separate checkbox.

For the 2:00 PM–6:00 PM example:

- [ ] 2:00 PM–3:00 PM
- [ ] 3:00 PM–4:00 PM
- [ ] 4:00 PM–5:00 PM
- [ ] 5:00 PM–6:00 PM

The volunteer can select any combination:

| Volunteer availability | Selection |
|---|---|
| 1 hour | Select any one checkbox |
| 2 hours | Select any two checkboxes |
| 3 hours | Select any three checkboxes |
| 4 hours | Select all four checkboxes |

Examples:
- A volunteer who can serve from 2:00 PM–4:00 PM selects the first and second boxes.
- A volunteer who can serve from 3:00 PM–5:00 PM selects the second and third boxes.
- A volunteer who can serve for the full activity selects all four boxes.
- A volunteer who can serve only from 5:00 PM–6:00 PM selects only the fourth box.

**Important:** Do not force volunteers to select consecutive hours unless an existing, explicit product rule requires it. In this feature, any combination of available hourly slots is allowed.

The volunteer must be able to review their selected hours before submitting the application.

---

# 3. Prevent duplicate selections and registrations

Duplicate prevention is essential.

For one volunteer applying to one activity:

1. The same hourly slot can be selected only once.
2. Submitting the application multiple times must not create duplicate records.
3. Refreshing the page or retrying a request must not duplicate the volunteer's selected slots.
4. If the volunteer edits their availability, update the existing selection safely instead of creating duplicate selections.
5. A volunteer must not be able to submit slot IDs belonging to another activity.
6. The backend must verify that every selected slot belongs to the activity being applied for.
7. Reject invalid, expired, or unavailable slot IDs according to the activity's current state.

Use a database uniqueness constraint or equivalent safe mechanism for the combination of:
- activity ID,
- volunteer ID,
- hourly slot ID.

Adapt this to the existing schema. If the current schema stores selected slot IDs in an application record, enforce uniqueness and validate the list server-side. Do not introduce a duplicate data model without first checking the existing one.

Normalize the selected slot list on the backend:
- Remove duplicate slot IDs in the submitted payload or reject the request clearly.
- Verify every slot exists and belongs to the activity.
- Save the final selection atomically.
- Ensure retrying the same submission is idempotent.

---

# 4. Capacity per hourly slot

If the NGO specifies how many volunteers are required, interpret that number as the capacity/target for **each hourly slot**, unless the existing product requirements clearly say otherwise.

Example:
- Activity: 2:00 PM–6:00 PM.
- Required volunteers per hour: 5.
- Each of the four hourly slots has its own capacity of five volunteers.

The backend must count volunteers separately for each slot.

A volunteer selecting two hourly slots occupies one place in each of those two slots, not two places in one slot.

If a slot is full:
- Do not exceed its configured capacity.
- Show that the slot is full or unavailable.
- Do not silently accept an over-capacity selection.
- If the project already has a waiting-list feature, inspect and reuse it only if it fits this per-slot model. Otherwise, do not build a new waiting-list system in this task; report the limitation for a later stage.

If the NGO has not specified a per-slot volunteer count, do not invent one. Ask for clarification or follow the existing platform's capacity rule.

### Concurrency protection

Two volunteers may submit their selections at nearly the same time. The backend/database must prevent the last available place from being assigned twice.

Use the transaction, row lock, atomic conditional update, or equivalent concurrency control supported by the actual database. Re-check slot capacity inside the protected operation before saving.

Do not rely on:
- frontend checkbox state,
- in-memory counters,
- an unprotected read-then-write sequence,
- browser timestamps.

Do not assume a particular database. Inspect the actual database and explain how the chosen method prevents overbooking.

---

# 5. Display selections clearly

### Volunteer view

For each activity, show:
- All available hourly checkboxes.
- Which hours the volunteer selected.
- Which hours are full/unavailable.
- A clear summary of total selected hours.

Example summary: **You selected 2 hours: 2:00 PM–3:00 PM and 3:00 PM–4:00 PM.**

After submission, show the saved selection from the backend, not only the local checkbox state.

### NGO view

For each activity, show the hourly slots and volunteer count for each one.

Example:

| Hourly slot | Volunteers selected | Capacity |
|---|---:|---:|
| 2:00 PM–3:00 PM | 4 | 5 |
| 3:00 PM–4:00 PM | 5 | 5 |
| 4:00 PM–5:00 PM | 3 | 5 |
| 5:00 PM–6:00 PM | 2 | 5 |

Use actual database counts. Do not hardcode example numbers.

Keep the existing dashboard design. Add the smallest necessary UI elements.

---

# 6. Time handling

1. Use the existing project date/time library and timezone conventions.
2. Store timestamps consistently, preferably in UTC, and display them in the activity's timezone.
3. Use exact slot start and end timestamps; do not compare formatted display strings.
4. Treat slots as half-open intervals `[start, end)` so adjacent slots do not overlap.
5. Validate that a selected slot belongs to the activity and is within its start/end range.
6. Do not add confirmation countdowns, scheduled jobs, reminder notifications, or deadline automation in this task. Those belong to a separate future feature.

---

# 7. Implementation stages

Follow this sequence. Do not implement everything as one large change.

## Stage 0 — Repository audit
- Inspect Git status and repository structure.
- Identify the existing activity, application, user, and database models.
- Identify the activity creation and volunteer application routes/components.
- Explain the smallest safe implementation plan.
- Do not edit code before completing the audit.

## Stage 1 — Generate hourly slots
- Implement one-hour slot generation from NGO activity start/end.
- Persist or derive slots using the existing architecture.
- Prevent duplicate slot generation.
- Test exact-hour and partial-final-hour durations.

## Stage 2 — Volunteer checkbox selection
- Display one checkbox per hourly slot.
- Allow any combination of slots.
- Show a selected-hours summary.
- Save the selected slots through the existing backend application flow.

## Stage 3 — Duplicate prevention and capacity
- Prevent duplicate volunteer-slot selections.
- Validate activity/slot ownership.
- Enforce per-slot capacity using database-safe concurrency control.
- Add tests for repeated submissions and concurrent applications.

## Stage 4 — NGO and volunteer views
- Show the volunteer's saved selected hours.
- Show actual volunteer counts for each hourly slot in the NGO dashboard.
- Preserve existing UI patterns and unrelated dashboard behavior.

## Stage 5 — Regression testing
- Verify existing registration, login, activity creation, applications, and dashboards.
- Inspect the final Git diff.
- Confirm no unrelated files or data were changed.

---

# 8. Mandatory test cases

The feature is not complete until these cases pass or failures are explicitly reported:

1. A four-hour activity from 2:00 PM–6:00 PM creates exactly four one-hour slots.
2. A volunteer can select only the first hour.
3. A volunteer can select any two hours, including non-consecutive hours.
4. A volunteer can select three hours.
5. A volunteer can select all four hours.
6. The selected-hours summary matches the saved backend records.
7. Repeated submission does not create duplicate selections.
8. Refreshing and resubmitting does not create duplicate records.
9. Editing availability updates the existing selection safely.
10. A slot ID from another activity is rejected.
11. An invalid slot ID is rejected.
12. The same volunteer cannot occupy the same activity slot more than once.
13. A volunteer selecting two different slots occupies one place in each slot.
14. Per-slot capacity is enforced independently.
15. Concurrent applications cannot exceed a slot's capacity.
16. Activity time edits do not silently corrupt existing volunteer selections.
17. Partial final-hour activities are handled according to the agreed rule.
18. Existing platform features continue to work.

Use the real backend and test database. Include concurrency tests for capacity enforcement; sequential tests alone are insufficient.

---

# 9. Final report required

After implementation, report:

1. The actual technology stack and existing models discovered.
2. How hourly slots are generated and stored.
3. How volunteers select any combination of hours.
4. How duplicate selections are prevented.
5. How per-slot capacity and concurrency are enforced.
6. Exact files changed.
7. Dependencies added (if any) and why.
8. Tests run with actual pass/fail results.
9. Any unresolved business rules or limitations.

**Final instruction:** Implement only this hourly checkbox selection feature. Do not start the separate confirmation, reminder, waiting-list promotion, or advanced allocation project. Keep the implementation minimal, reversible, and compatible with the existing Namma Neravu platform.
