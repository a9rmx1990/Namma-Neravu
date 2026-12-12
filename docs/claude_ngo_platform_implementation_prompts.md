# Claude Pro Implementation Prompts
## NGO–Volunteer Welfare Platform

**Instructions:** Give Prompt 1 and Prompt 2 to Claude Pro separately. The existing GitHub repository has already been shared with Claude Pro. Claude should inspect the current codebase and extend it rather than creating a new project or replacing working features.

---

# Prompt 1 — Smart Volunteer Allocation System with Dynamic Allocation

You are working on my existing NGO–Volunteer Welfare Platform repository. Implement a production-conscious **Smart Volunteer Allocation System with dynamic allocation** in the existing codebase.

## 1. First inspect the existing project

Before changing anything:

- Inspect the repository structure, frontend, backend, database models/schema, API routes, authentication, and existing volunteer registration flow.
- Identify the existing activity/event creation flow used by NGOs and the volunteer application/registration flow.
- Reuse the existing architecture, naming conventions, components, middleware, and database connection.
- Do not create a parallel backend, duplicate models, or replace existing working functionality.
- Do not make unrelated UI or code changes.
- Explain briefly which files you intend to modify and why, then implement the feature.

## 2. Business requirement

An NGO creates an activity and specifies:

- Required number of volunteers (the maximum number of unique volunteers who may be allocated).
- Activity start and end time, or required duration.
- Any required skills, eligibility criteria, or other existing activity constraints.
- Whether the NGO needs volunteers for the full activity or permits different approved time slots.

Volunteers apply and provide their availability, including the time intervals during which they can participate.

The system must allocate eligible volunteers using **FIFO (first come, first served)** priority, while considering availability and activity requirements.

### Critical capacity rule

**The number of unique allocated volunteers must never exceed the number requested by the NGO.**

For example, if an NGO requests 5 volunteers, the system must never allocate 6 volunteers automatically.

Do not confuse volunteer-hours with the number of unique volunteers. A total of 10 volunteer-hours does not automatically mean that any number of people can be assigned to produce those hours.

If the first five applicants cannot collectively cover the required time:

- Do not exceed the NGO's requested headcount.
- Try to form a valid allocation from eligible applicants in FIFO order, subject to the availability and scheduling rules.
- If the requirements cannot be satisfied within the headcount limit, clearly mark the activity as partially covered or requiring NGO action.
- Show the remaining uncovered time/slots to the NGO.
- Allow the NGO to explicitly increase the requested headcount or modify the schedule if more volunteers are needed. Never increase capacity silently.

### Example

An NGO requests 5 volunteers for an activity running from 10:00 AM to 12:00 PM.

- The maximum unique allocated volunteers is 5.
- Each volunteer submits their available time interval.
- The allocation engine must check whether the selected volunteers cover the required staffing/time slots.
- If a one-hour availability gap cannot be covered without selecting a sixth person, do not assign the sixth person automatically. Report the gap and request an NGO decision.

If the NGO permits shift-based participation, model the time slots explicitly. A volunteer may be assigned to an eligible slot, but the total number of distinct allocated volunteers must still remain within the NGO's stated limit.

## 3. FIFO priority and registration order

- Assign every application a stable, server-generated sequence/priority number for that activity.
- Determine order using the database's serialized registration operation or another reliable server-side ordering mechanism.
- Do not trust a timestamp or priority number supplied by the browser.
- Handle simultaneous applications safely.
- Prevent the same volunteer from applying or being allocated more than once to the same activity.
- Make the ordering rule clear and consistent. If two requests arrive nearly simultaneously, use the order in which the database successfully serializes them; do not claim to know the exact order in which users clicked.

## 4. Concurrency control and data integrity

Implement the allocation and registration logic so concurrent requests cannot:

- Exceed the NGO's requested volunteer capacity.
- Allocate the same slot to multiple volunteers where only one is available.
- Create duplicate applications for the same volunteer and activity.
- Assign a volunteer to overlapping activities if the platform's existing rules prohibit that.
- Produce inconsistent allocated counts or time-slot coverage.

Use the transaction and atomicity features supported by the repository's actual database. For example, if the project uses PostgreSQL, consider transactions and row-level locks; if it uses MongoDB, use atomic conditional updates and transactions where appropriate.

Do not assume the database is PostgreSQL or MongoDB until you inspect the repository. Do not rely only on an in-memory JavaScript counter, because it is not safe across concurrent requests or multiple server instances.

Add appropriate database constraints/indexes as well as backend validation. Keep all related allocation changes in a transaction where supported. Handle transaction conflicts and retryable errors safely.

## 5. Allocation lifecycle

Use or adapt the existing status conventions. If new statuses are needed, use a clear lifecycle such as:

- `APPLIED` — application received.
- `WAITLISTED` — not currently allocated.
- `ALLOCATED` — selected within the NGO's capacity and schedule.
- `CONFIRMED` — confirmed by the NGO, if NGO approval is part of the current workflow.
- `CANCELLED` — application or allocation cancelled.
- `COMPLETED` — participation completed.

Do not introduce contradictory statuses or duplicate fields if equivalent ones already exist.

When an allocated volunteer cancels:

1. Process cancellation safely and transactionally.
2. Recalculate capacity and schedule coverage.
3. Consider the earliest eligible waitlisted volunteer.
4. Promote that volunteer only if the headcount limit and time-slot constraints remain satisfied.
5. Never promote someone in a way that exceeds the NGO's requested headcount.
6. If no valid replacement exists, show the uncovered slot/time to the NGO.

## 6. NGO and volunteer interfaces

Implement the feature consistently with the existing UI.

**NGO dashboard should show:**
- Requested volunteer count and maximum allowed allocations.
- Number of applications received.
- Number allocated/confirmed.
- Number waitlisted.
- Schedule or time-slot coverage.
- Uncovered time slots or hours, if any.
- A clear warning if the activity cannot be fully staffed within the requested headcount.
- An explicit action for the NGO to increase capacity or modify the schedule, with confirmation.

**Volunteer interface should show:**
- Application status.
- FIFO priority/queue position where appropriate.
- Allocated time slot or hours, if selected.
- Clear information when waitlisted, allocated, confirmed, or cancelled.

Do not expose other volunteers' personal information.

## 7. API, validation, and security

- Follow the existing API conventions.
- Validate activity IDs, volunteer identity, availability intervals, and requested capacity on the backend.
- Derive the volunteer identity from the authenticated session/token, not an arbitrary client-supplied volunteer ID.
- Enforce role-based access: volunteers can manage their own applications; only authorized NGO users can manage their organization's activities and capacity.
- Prevent negative durations, invalid time ranges, overlapping slot assignments, and capacity tampering.
- Use server-side validation even if the frontend also validates.
- Avoid leaking personal data in API responses or logs.

## 8. Tests required

Add or update automated tests for at least these cases:

1. NGO requests 5 volunteers; 5 eligible volunteers are allocated.
2. A sixth applicant is waitlisted and is not allocated.
3. Ten simultaneous applications for capacity 5 never result in more than 5 allocations.
4. Duplicate application by the same volunteer is rejected or handled idempotently.
5. FIFO ordering is stable under concurrent registration.
6. Volunteer availability is insufficient to cover a required slot.
7. A one-hour availability gap would require a sixth person: the system must not exceed the five-person cap and must report the gap.
8. NGO explicitly increases capacity; the system can then reconsider eligible waitlisted applicants.
9. An allocated volunteer cancels; the next eligible waitlisted person is considered safely.
10. Two activities with independent capacities can process registrations concurrently.

Use the project's existing test framework. If none exists, recommend and add a minimal suitable test setup without disrupting the application.

## 9. Deliverables

After implementation:

- Summarize the existing architecture you reused.
- List every file created or modified.
- Explain the allocation algorithm and concurrency protection.
- Explain how FIFO priority is generated.
- Explain how the hard headcount cap is enforced.
- Provide any database migration or setup commands.
- Provide API endpoints and example request/response bodies.
- Provide steps to run the application and tests.
- State clearly what is implemented and what still needs configuration.

Do not claim the feature is complete unless the implementation and tests support that claim.

---

# Prompt 2 — Indian Organization PAN Format Validation and Firebase Phone Verification for NGO Registration

You are working on my existing NGO–Volunteer Welfare Platform repository. Implement organization PAN **format validation** and integrate NGO owner phone verification into the existing Firebase Authentication flow.

The repository has already been shared with you. The existing volunteer phone verification system uses Firebase Authentication. **Reuse the same Firebase project/configuration and established authentication flow for NGO owners wherever appropriate. Do not create a separate Firebase project or duplicate phone-authentication implementation.**

## 1. First inspect the existing project

Before changing anything:

- Inspect the current Firebase setup, phone OTP flow, authentication context/provider, backend token verification, user model, role handling, NGO/firm registration pages, routes, and database schema.
- Trace how a volunteer verifies a phone number and how the backend knows that the phone verification succeeded.
- Reuse the existing Firebase configuration, OTP components/services, token handling, and backend verification middleware.
- Do not break volunteer registration or login.
- Do not create a second, disconnected authentication flow.
- Identify the files to modify and explain the integration plan before implementation.

## 2. Required NGO owner registration flow

The NGO owner must verify their phone number **before** registering an NGO/firm.

Implement this sequence:

1. User chooses the NGO/Organization registration option.
2. User enters their mobile number.
3. Firebase Authentication sends an OTP using the existing phone authentication implementation.
4. User enters the OTP.
5. Firebase verifies the OTP.
6. The frontend obtains a Firebase ID token for the authenticated user.
7. The backend verifies the ID token using the project's trusted Firebase Admin SDK setup.
8. Only after successful verification may the owner proceed to the NGO/firm registration form.
9. The owner enters the organization details, including legal name and organization PAN.
10. The backend validates the PAN format and saves the organization with a clearly labelled verification status.
11. The NGO/firm is linked to the authenticated owner account.

**Important:** Hiding the registration form in the frontend is not sufficient. Every backend NGO/firm creation endpoint must independently require a valid authenticated Firebase user and enforce that the phone number has been verified. Never trust a client-supplied field such as `phoneVerified: true`.

Use the existing Firebase authentication state and verified phone claim/property as appropriate. Verify the Firebase ID token server-side. Do not treat a phone number merely stored in the database as proof of OTP verification.

## 3. Indian organization PAN format validation

For the hackathon demonstration, we do not have access to a suitable real organization PAN or an official PAN verification integration. Therefore, implement **format validation only**, using a backend validation function/regular expression for the standard Indian PAN structure.

Use this format pattern:

```regex
^[A-Z]{5}[0-9]{4}[A-Z]$
```

The standard structure is:

- First 3 characters: alphabetic series.
- 4th character: PAN holder category character.
- 5th character: first letter of the holder's name (for an individual) or the relevant name convention for the entity.
- Next 4 characters: digits.
- Final character: alphabetic check character.

For this platform, the PAN is intended to belong to the organization. Do not incorrectly apply individual-person name matching rules to an organization PAN.

At minimum:

- Trim whitespace.
- Normalize input to uppercase.
- Validate the complete value against the format pattern on the backend.
- Validate on the frontend for user experience as well, but backend validation is authoritative.
- Return a clear validation error for malformed input.
- Add tests for valid-format and invalid-format examples.

If practical, validate the 4th character against the applicable PAN holder category for the organization type selected by the NGO, but first confirm the correct category mapping and do not invent one. If the mapping is uncertain, perform the general format check and clearly flag category matching as a future enhancement.

## 4. Critical distinction: format validation is not PAN verification

This is essential for the user interface, database, admin dashboard, API responses, and documentation:

**A regex check proves only that the entered value has the expected PAN format. It does not prove that the PAN was issued, is active, belongs to the submitting organization, or matches its legal name.**

Do not label a regex-validated organization as `PAN_VERIFIED`, `GOVERNMENT_VERIFIED`, or equivalent.

Use explicit statuses such as:

- `NOT_SUBMITTED`
- `FORMAT_VALID`
- `FORMAT_INVALID`
- `PENDING_MANUAL_REVIEW`
- `VERIFIED_BY_AUTHORIZED_SOURCE` — only if a genuine authorized verification integration is added in the future.
- `REJECTED_AFTER_REVIEW`

For the hackathon demo, display wording such as **“PAN format validated — government PAN authenticity not verified.”**

Do not fabricate a government API response, verification certificate, official seal, or verified badge.

## 5. NGO organization data and ownership

Reuse or adapt the existing NGO/firm model. Store only fields needed by the application, such as:

- Organization legal name.
- Organization type, if already supported.
- PAN value, protected appropriately.
- PAN format-validation status.
- PAN submission/validation timestamp.
- Owner's authenticated Firebase UID.
- Owner's verified phone number or a reference to the authenticated user record.
- Organization registration status and review status.

Requirements:

- Link the NGO to the Firebase-authenticated owner UID on the backend.
- Do not accept an arbitrary owner UID from the browser.
- Prevent unauthorized users from creating organizations under another person's identity.
- Enforce the project's intended rule for whether one owner can register multiple organizations.
- Add suitable unique constraints only after checking the existing business rules and data.
- Mask PAN in normal UI views and logs; reveal the full value only where strictly necessary and authorized.
- Do not log OTPs, Firebase tokens, or full PAN values.
- Apply appropriate access control to organization records.

## 6. Firebase integration and security

- Reuse the current Firebase client configuration and Firebase Admin SDK initialization.
- Never expose service-account credentials or private keys in frontend code or commit them to Git.
- Verify Firebase ID tokens on the backend for protected routes.
- Derive the owner identity from the verified token.
- Ensure phone authentication is complete before allowing NGO creation.
- Preserve existing volunteer authentication behavior.
- Handle OTP expiry, incorrect OTP, resend limits, network failures, and already-registered users using the existing implementation's patterns.
- Do not create custom OTP storage or verification if Firebase already performs this responsibility.
- Ensure that a user cannot bypass the phone verification step by calling the backend endpoint directly.

## 7. UI requirements

The NGO registration experience should clearly show the stages:

1. Phone number entry.
2. OTP verification.
3. NGO/firm details form.
4. PAN format validation result.
5. Registration submission.
6. Pending/manual review status, if applicable.

The NGO owner should not be able to submit the firm registration until phone verification succeeds.

Show clear messages:

- Phone not verified.
- OTP sent.
- Phone verified.
- PAN format valid, authenticity not verified.
- Invalid PAN format.
- Organization registration submitted.
- Organization pending review.

Do not show a government-verified badge based only on regex validation.

## 8. Tests required

Add or update tests for:

1. Existing volunteer Firebase phone authentication still works.
2. NGO owner can verify a phone number using the existing Firebase flow.
3. NGO registration form is unavailable or blocked until phone verification succeeds.
4. Direct backend NGO creation without authentication is rejected.
5. Direct backend NGO creation with an invalid/expired Firebase token is rejected.
6. A valid Firebase-authenticated owner can submit NGO registration.
7. Malformed PAN values are rejected by backend validation.
8. Valid-format PAN values pass format validation but are not marked as government verified.
9. Owner UID cannot be spoofed through request data.
10. Unauthorized users cannot access or modify another organization's details.
11. PAN values and authentication tokens are not exposed in logs or ordinary API responses.
12. Existing volunteer registration and login regressions are not introduced.

Use the existing test framework and project conventions.

## 9. Deliverables

After implementation:

- Explain how the existing Firebase volunteer authentication was reused for NGO owners.
- List every file created or modified.
- Explain the frontend and backend registration flow.
- Explain how the backend verifies the Firebase ID token.
- Show the PAN regex and test cases.
- Explain the difference between PAN format validation and genuine PAN verification.
- Describe the database changes and any migration/setup commands.
- Provide API endpoints and example request/response bodies.
- Explain any required Firebase console settings or environment variables without exposing secrets.
- Provide steps to run the application and tests.
- Confirm that volunteer authentication remains functional.

Do not claim that PAN authenticity has been verified. The hackathon implementation performs format validation only unless a genuine authorized verification source is integrated later.

---

## Final implementation instructions for Claude

- Implement Prompt 1 and Prompt 2 as extensions to the same existing repository.
- Preserve all working features and existing user data.
- Do not replace the authentication system or database architecture without a clear technical reason.
- Avoid unnecessary dependencies.
- Keep secrets in environment variables.
- Add migrations and tests where required.
- Do not use mock success responses for real security checks.
- If an existing implementation conflicts with a requirement, explain the conflict and propose the smallest safe change before proceeding.
- At the end, provide a concise implementation report, test results, changed-file list, and any remaining manual configuration steps.
