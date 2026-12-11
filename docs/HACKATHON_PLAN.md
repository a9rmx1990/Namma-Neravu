# Build plan (24 hours, Team MEGA)

## 1. Roles (4+ people)
| Role | Owns |
|---|---|
| R1 Volunteer frontend | Login, feed, I'm free now, post detail, claim, passport |
| R2 NGO frontend | Requests, new post, show QR, attendance, impact |
| R3 Backend | Cloud Functions, rules, seed data, tests |
| R4 Design, i18n, pitch | Tailwind theme, Kannada, mobile polish, demo, slides |
| R5 (if present) | Maps, notifications, QA |

## 2. Timeline
```mermaid
gantt
    title Namma Neravu — 24 hours
    dateFormat HH:mm
    axisFormat %H:%M
    section All
    Bootstrap, rules baseline, seed      :a1, 00:00, 3h
    section Backend
    createPost, requests, claimSlot      :b1, 03:00, 6h
    checkin, confirm, passport           :b2, 09:00, 6h
    section Volunteer UI
    Login, feed, claim                   :c1, 03:00, 7h
    Free now, passport                   :c2, 10:00, 6h
    section NGO UI
    Requests, new post                   :d1, 03:00, 7h
    QR, attendance, impact               :d2, 10:00, 6h
    section Polish
    Kannada, mobile, map                 :e1, 16:00, 5h
    Freeze, test, rehearse               :f1, 21:00, 3h
```

## 3. Checkpoints
| Hour | Must be true |
|---|---|
| 3 | Emulators + seed + login screen running |
| 12 | Request → post → claim works with live slots |
| 18 | Full demo path works in English |
| 21 | Kannada done; feature freeze; Hardener mode |
| 24 | Rehearsed twice; backup screenshots ready |
