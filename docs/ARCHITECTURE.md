# Architecture — Namma Neravu

> How the system fits together. Diagrams are **Mermaid** (render on GitHub, GitLab and VS Code with the Mermaid extension). Key diagrams also have an ASCII version for plain-text readers and AI agents.

---

## 1. Goals

| Goal | What it means |
|---|---|
| **Trusted on both sides** | Verified NGOs (PAN + Darpan ID + admin review) and verified volunteers (phone OTP) |
| **Safe by construction** | Invariants enforced in security rules and Cloud Functions, not just the UI |
| **Live** | Slot counts and request statuses update instantly on every device |
| **Local** | Nearby discovery by geohash; neighbourhood need map |
| **Simple to build** | One React app + Firebase serverless backend; no servers to manage |
| **Runs locally without credentials** | Full Firebase Emulator Suite + fictional seed data |
| **Bilingual** | English and Kannada everywhere |

---

## 2. System context

```mermaid
flowchart LR
    R["Person in need<br/>(resident, community)"]
    V["Volunteer<br/>(verified by phone OTP)"]
    N["NGO staff<br/>(verified NGO)"]
    A["Platform admin"]

    subgraph NN["Namma Neravu"]
        WEB["React web app (PWA)"]
        FB["Firebase backend"]
    end

    OSM["OpenStreetMap tiles<br/>+ Nominatim geocoding"]
    BC["Licensed blood centre<br/>(partner, off-platform)"]

    R -- "asks NGO for help,<br/>tracks status by link" --> WEB
    V -- "finds, claims, checks in,<br/>sees passport" --> WEB
    N -- "logs requests, posts activities,<br/>shows QR, confirms" --> WEB
    A -- "reviews NGO documents" --> WEB
    WEB <--> FB
    WEB --> OSM
    N -. "partners for blood camps" .- BC
```

**ASCII**
```
Resident ─┐                         ┌─► OpenStreetMap / Nominatim
Volunteer ┼─► [ React PWA ] ◄──► [ Firebase backend ]
NGO staff ┤
Admin ────┘
```

---

## 3. Containers and components

```mermaid
flowchart TB
    subgraph Client["Client — React PWA (Vite, Tailwind, React Router, react-i18next, Leaflet)"]
        direction TB
        VOL["Volunteer pages<br/>Feed · FreeNow · PostDetail · MyClaims · Passport"]
        NGO["NGO pages<br/>Dashboard · Requests · NewPost · ShowQr · Attendance · Impact"]
        ADM["Admin pages<br/>NgoReview"]
        PUB["Public pages<br/>Landing · TrackRequest · CheckIn"]
        HOOKS["Hooks<br/>useAuth · usePosts · useClaims · useRequests · useLocation"]
        LIB["Pure logic<br/>matching · geo · format · validation"]
    end

    subgraph Firebase["Firebase"]
        AUTH["Authentication<br/>phone OTP"]
        FS[("Cloud Firestore")]
        ST[("Cloud Storage<br/>NGO documents")]
        subgraph CF["Cloud Functions (Node.js 20)"]
            F1["posts: createPost · updatePost · closePost"]
            F2["claims: claimSlot · cancelClaim"]
            F3["checkin: issueCheckinToken · checkIn · checkOut"]
            F4["confirm: confirmAttendance"]
            F5["requests: createRequest · linkRequestToPost · trackRequest"]
            F6["ngos: submitNgo · verifyNgo"]
            F7["triggers: onPostPublished → notify<br/>scheduled: aggregateNeedMap"]
        end
        FCM["Cloud Messaging"]
        HOST["Hosting"]
    end

    VOL & NGO & ADM & PUB --> HOOKS
    VOL & NGO --> LIB
    HOOKS --> AUTH
    HOOKS -- "reads + live listeners" --> FS
    HOOKS -- "callable functions" --> CF
    CF --> FS
    CF --> ST
    CF --> FCM
    HOST --> Client
```

**ASCII**
```
React pages ──► hooks ──► Firebase Auth (phone OTP)
     │            ├────► Firestore (reads, live listeners)
     │            └────► Cloud Functions (all sensitive writes) ──► Firestore / Storage / FCM
     └──► src/lib (pure: matching, geo, format, validation)
```

### 3.1 The rule that keeps it safe
- **Clients read** Firestore directly (fast, live).
- **Clients never write** anything that matters (post publish, claim, check-in, confirmation, verification, audit log). Those go through **callable Cloud Functions**, which validate input, enforce invariants and write with admin privileges.
- **Security rules** back this up: they reject direct client writes to protected fields and collections.

---

## 4. Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, JavaScript with JSDoc |
| Styling | Tailwind CSS |
| App type | PWA (manifest + service worker via `vite-plugin-pwa`, P3) |
| Routing | React Router |
| Languages | react-i18next (English, Kannada) |
| Maps | Leaflet + react-leaflet + OpenStreetMap tiles |
| Geocoding | Nominatim (once per saved address, cached) |
| Nearby queries | geofire-common (geohash) |
| QR | `qrcode` (generate), phone camera (scan), signed HMAC tokens |
| Auth | Firebase Authentication — phone provider |
| Database | Cloud Firestore |
| Backend logic | Cloud Functions for Firebase (Node.js 20) |
| Files | Cloud Storage (NGO verification documents only) |
| Notifications | Firebase Cloud Messaging |
| Hosting | Firebase Hosting |
| Local dev | Firebase Emulator Suite |
| Tests | Vitest, Testing Library, @firebase/rules-unit-testing |
| Version control | Git + GitHub |

---

## 5. Key flows

### 5.1 One-time phone login
```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant App as React app
    participant Auth as Firebase Auth
    participant FS as Firestore

    U->>App: Enter phone number
    App->>Auth: signInWithPhoneNumber (reCAPTCHA)
    Auth-->>U: SMS code (emulator: fixed test code)
    U->>App: Enter code
    App->>Auth: confirm(code)
    Auth-->>App: ID token + refresh token (persisted on device)
    App->>FS: create users/{uid} if missing (role: volunteer)
    Note over App,Auth: Later sessions: token refreshes silently.<br/>No OTP again unless logged out or on a new device.
```

### 5.2 NGO onboarding and verification
```mermaid
sequenceDiagram
    autonumber
    actor N as NGO staff
    participant App
    participant CF as submitNgo / verifyNgo
    participant ST as Storage
    participant FS as Firestore
    actor A as Admin

    N->>App: Fill NGO details (name, PAN, Darpan ID, address)
    App->>ST: Upload documents (registration, PAN, 12A/80G optional)
    App->>CF: submitNgo(details, documentPaths)
    CF->>CF: Validate formats (PAN pattern, Darpan ID present)
    CF->>FS: ngos/{id} status = pending
    A->>App: Open NgoReview
    App->>CF: verifyNgo(ngoId, decision, note)
    CF->>FS: status = verified | rejected; auditLog entry
    CF->>FS: users/{staffUid}.role = ngo_staff, ngoId
```

### 5.3 Request → post
```mermaid
sequenceDiagram
    autonumber
    actor R as Resident
    actor N as NGO staff
    participant CF as Functions
    participant FS as Firestore

    R->>N: Reports dirty river (form, call or visit)
    N->>CF: createRequest(category, area, description)
    CF->>FS: requests/{id} status = received, trackingToken
    CF-->>N: tracking link to share with resident
    N->>CF: createPost(type: cleanup_drive, venue, time, slots, requestId)
    CF->>CF: Enforce S1–S4 (verified NGO, group, staff, blood partner)
    CF->>FS: posts/{id} status = published
    CF->>FS: requests/{id} status = posted
```

### 5.4 Find, claim (atomic) and live slots
```mermaid
sequenceDiagram
    autonumber
    actor V as Volunteer
    participant App
    participant M as lib/matching
    participant CF as claimSlot
    participant FS as Firestore
    participant O as Other devices

    V->>App: I'm free now (area, time window)
    App->>FS: geohash query for published posts near area
    App->>M: scoreActivities(posts, prefs, now)
    M-->>App: top 3 + reasons
    V->>App: Tap Claim
    App->>CF: claimSlot(postId)
    CF->>FS: runTransaction: read post, check slotsTaken < slots,<br/>check no existing claim, check reliability limit
    alt slot free
        CF->>FS: create claims/{id} status = booked; slotsTaken + 1
        CF->>FS: if first claim → request status = volunteers_found
        FS--)O: live update: slots left −1
        CF-->>App: ok
    else full / already claimed / limit
        CF-->>App: error code (POST_FULL | ALREADY_CLAIMED | CLAIM_LIMIT)
    end
```

### 5.5 QR check-in, confirmation, passport, request done
```mermaid
sequenceDiagram
    autonumber
    actor N as NGO staff
    actor V as Volunteer
    participant CF as Functions
    participant FS as Firestore

    N->>CF: issueCheckinToken(postId)
    CF-->>N: token = HMAC(postId, windowStart, windowEnd) → shown as QR (URL)
    V->>CF: checkIn(token) via scanned URL
    CF->>CF: verify HMAC, window (start −30 min … end), booked claim
    CF->>FS: claim → checked_in; auditLog
    V->>CF: checkOut(claimId) (or auto at post end)
    N->>CF: confirmAttendance(postId, [{claimId, outcome}])
    CF->>FS: claim → confirmed (hours = min(actual, 8)) or no_show; auditLog
    CF->>FS: users/{uid}.passport recomputed (confirmed only)
    CF->>FS: post closed → linked request status = done
```

---

## 6. Notifications
- `onPostPublished` (Firestore trigger) finds volunteers whose `homeGeohash` prefix matches the post's area cell and who opted in, then sends an FCM message.
- Reminder the evening before and 1 hour before an activity (scheduled function).
- Fallback: write to `users/{uid}/notifications`, shown as in-app banners.

---

## 7. State machines

### 7.1 Request
```mermaid
stateDiagram-v2
    [*] --> received: createRequest
    received --> posted: linked to a published post
    posted --> volunteers_found: first claim booked
    volunteers_found --> done: post closed with ≥1 confirmed claim
    received --> closed: NGO closes (duplicate / not feasible)
    posted --> closed: post cancelled, not reposted
    done --> [*]
    closed --> [*]
```

### 7.2 Post
```mermaid
stateDiagram-v2
    [*] --> draft: saved (unverified NGO or missing fields)
    draft --> published: createPost/updatePost passes S1–S4
    published --> full: slotsTaken == slots
    full --> published: a claim is cancelled
    published --> closed: confirmAttendance completed / end time passed
    full --> closed
    published --> cancelled: NGO cancels
    closed --> [*]
    cancelled --> [*]
```

### 7.3 Claim
```mermaid
stateDiagram-v2
    [*] --> booked: claimSlot
    booked --> cancelled: cancelClaim (≥ 3 h before = free; < 3 h = late)
    booked --> checked_in: checkIn with valid token
    booked --> no_show: confirmAttendance outcome no_show / window passed
    checked_in --> checked_out: checkOut or auto at post end
    checked_in --> confirmed: confirmAttendance helped
    checked_out --> confirmed: confirmAttendance helped
    checked_out --> no_show: confirmAttendance outcome absent
    confirmed --> [*]
    cancelled --> [*]
    no_show --> [*]
```

---

## 8. Data overview
Collections (full schemas in `DATA_MODEL.md`):

```mermaid
erDiagram
    USERS ||--o{ CLAIMS : makes
    NGOS ||--o{ POSTS : publishes
    NGOS ||--o{ REQUESTS : receives
    REQUESTS ||--o| POSTS : "becomes"
    POSTS ||--o{ CLAIMS : has
    USERS }o--o| NGOS : "staff of"
    POSTS ||--o{ AUDITLOG : records
    CLAIMS ||--o{ AUDITLOG : records
```

---

## 9. Security model
| Layer | What it does |
|---|---|
| **Auth** | Every write needs a signed-in user; roles stored in `users/{uid}.role` and mirrored in custom claims by `verifyNgo` |
| **Firestore rules** | Read scopes per role; deny client writes to `posts.status`, `claims.*`, `auditLog`, `ngos.status`, `requests.status` |
| **Cloud Functions** | All sensitive writes; validate every field; enforce S1–S13 |
| **Storage rules** | NGO documents writable by the uploading staff member, readable only by admins |
| **Tokens** | QR tokens signed with a secret held in Functions config; never shipped to the client |
| **Rate limits** | OTP per phone handled by Firebase; functions reject > N claims per user per hour |
| **Audit log** | Append-only; retained for a fixed period; shared only with police on a lawful request |

---

## 10. Deployment

```mermaid
flowchart LR
    DEV["Developer / agent<br/>emulators + seed"] -->|git push| GH["GitHub"]
    GH -->|CI: npm run check| CI["GitHub Actions"]
    CI -->|preview channel| PREV["Firebase Hosting preview"]
    PREV -->|team approves| PROD["Firebase Hosting live + Functions + Rules"]
```

- Local: `npm run emulators` + `npm run seed` + `npm run dev`.
- CI runs `npm run check` (rules and functions tests against emulators).
- Agents deploy only to preview channels (AGENTS.md §2.2). Production deploys are done by humans.

---

## 11. Future (not in MVP)
- Python option: functions can be ported to Python Cloud Functions or a FastAPI service without changing the client contract in `API.md`.
- AI where it helps: understanding free-text requests, English ⇄ Kannada translation, need forecasting (see `DECISIONS.md`, D-010).
- Darpan lookup via a verification provider; WhatsApp/SMS reminders; BigQuery analytics.
