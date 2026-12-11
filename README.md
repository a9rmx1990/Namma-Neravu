# Namma Neravu · ನಮ್ಮ ನೆರವು

**Verified NGOs. Verified volunteers. Real help, nearby.**
Team MEGA · Team ID 72 · Theme: Social wellbeing and goodness

A web app where verified NGOs turn community needs into group activities (clean-up drives, group sessions, blood donation camps and awareness campaigns), and verified neighbours claim them in one tap, check in by QR and earn confirmed hours.

> All sample organisations and people in the seed data are fictional.

## Quick start
```bash
npm install && npm --prefix functions install
cp .env.example .env.local
npm run emulators        # terminal 1
npm run seed             # terminal 2
npm run dev              # terminal 2 → http://localhost:5173
npm run check            # lint, tests, rules, functions, build, i18n, data
```
Log in with emulator test numbers from `docs/TESTING.md §3` (code `123456`).

## Documentation
| File | Purpose |
|---|---|
| [AGENTS.md](./AGENTS.md) | Autonomous operating harness for AI agents: decision ladder, defaults, invariants, loop, recovery playbooks |
| [CLAUDE.md](./CLAUDE.md) | Pointer for Claude Code |
| [SKILL.md](./SKILL.md) | Step-by-step playbooks, checklists and coding conventions |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | System diagrams, flows, state machines, security, deployment |
| [docs/PRD.md](./docs/PRD.md) | Problem, users, features, acceptance criteria, scope |
| [docs/DATA_MODEL.md](./docs/DATA_MODEL.md) | Firestore collections, fields, rules summary |
| [docs/API.md](./docs/API.md) | Cloud Functions contracts and error codes |
| [docs/MATCHING.md](./docs/MATCHING.md) | Nearby search and "I'm free now" scoring |
| [docs/TRUST_AND_SAFETY.md](./docs/TRUST_AND_SAFETY.md) | Verification, QR check-in, reliability, privacy |
| [docs/UI_SPEC.md](./docs/UI_SPEC.md) | Screens, components, design tokens |
| [docs/I18N.md](./docs/I18N.md) | English ⇄ Kannada rules and glossary |
| [docs/TESTING.md](./docs/TESTING.md) | Test layers, emulator config, test accounts |
| [docs/DECISIONS.md](./docs/DECISIONS.md) | Decision log |
| [docs/PROGRESS.md](./docs/PROGRESS.md) | Task list agents work through |
| [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) | Demo story, seed records, judge Q&A |
| [docs/HACKATHON_PLAN.md](./docs/HACKATHON_PLAN.md) | 24-hour plan and roles |
| [docs/GLOSSARY.md](./docs/GLOSSARY.md) | Shared vocabulary |

## Starting an agent
> Read AGENTS.md §0–§6 and docs/PROGRESS.md. Work through the tasks in priority order without stopping, following the operating loop. Report after each task using AGENTS.md §13.
