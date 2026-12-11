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
| NGO staff (pending NGO) | +91 90000 00011 | 123456 |
| Admin | +91 90000 00099 | 123456 |

These are fictional and work only in the Auth emulator.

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
