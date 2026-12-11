# Product requirements — Namma Neravu

| | |
|---|---|
| Product | Namma Neravu (ನಮ್ಮ ನೆರವು, "Our Help") |
| Team | MEGA · Team ID 72 |
| Theme | Social wellbeing and goodness |
| Version | 1.0 (hackathon MVP) |

## 1. Problem statement
> People who want to volunteer can't easily find trusted, nearby NGO activities that fit their time, while NGOs struggle to find reliable, verified volunteers for their drives, camps and campaigns, and community requests for help often go unheard.

**One situation, three problems:** a resident wants the dirty river cleaned, an NGO wants to clean it but has no volunteers, and a volunteer wants to help but can't reach the NGO.

## 2. Solution
Verified NGOs turn community needs into group activities. Verified neighbours claim them in one tap. Every visit is checked in by QR and confirmed by the NGO.

## 3. Users
| User | Needs |
|---|---|
| **Volunteer** (student, professional) | Find trusted activities nearby that fit their time; join quickly; get a record of their help |
| **NGO staff** | Turn requests into activities; find reliable volunteers; confirm attendance; show impact |
| **Person in need** (resident, community) | Ask for help through a trusted NGO; know what happened |
| **Admin** | Verify NGOs; handle misuse |

## 4. Differentiators
1. One-tap claiming (no application wait)
2. "I'm free now": 3 best nearby activities for your free time
3. Request tracking for people in need
4. Verified on both sides (PAN + Darpan ID; phone OTP)
5. QR check-in + NGO confirmation (proven hours)
6. Neighbourhood need map
7. English and Kannada

## 5. Features
Priority from `AGENTS.md §9`.

| ID | Feature | Priority | Acceptance criteria |
|---|---|---|---|
| F1 | Phone login (OTP once) | P0 | Test number logs in; reload keeps session; no OTP on claim |
| F2 | NGO onboarding + admin verification | P1 (seeded verified NGO covers P0) | Pending NGO can't publish; admin approval enables publishing |
| F3 | Requests + public tracking | P0 | NGO logs request; tracking link shows status only; status moves received → posted → volunteers_found → done |
| F4 | Post an activity (4 types) | P0 | S1–S4 enforced server-side; geocoded once; appears in feed |
| F5 | Feed with nearby filter + map | P0 (list), P1 (map) | Shows published posts within 5 km; widens radius if empty |
| F6 | I'm free now | P1 | Top 3 with reasons; golden test G1 passes |
| F7 | One-tap claim with live slots | P0 | Two simultaneous claims on the last slot → one succeeds; counts update live |
| F8 | QR check-in / check-out | P0 | Valid token checks in; expired or tampered rejected |
| F9 | NGO confirmation + passport | P0 | Helped → confirmed hours and badge; pending shown separately |
| F10 | Need map + NGO impact summary | P2 | Open requests per area shown on map; NGO sees volunteers, activities, hours |
| F11 | Notifications | P1 | New nearby post and reminders; in-app fallback |
| F12 | Cancel claim + reliability limits | P1 | Free cancel ≥ 3 h; limits per TRUST_AND_SAFETY §6 |
| F13 | English ⇄ Kannada | P0 | Every screen switches; no clipped text |
| F14 | Group sign-ups (colleges/companies) | P2 | One leader books several spots with names |
| F15 | Blood donor eligibility reminder | P3 | Opt-in reminder after the interval set by the partner blood centre |

## 6. What NGOs can post
| Type | Examples | Rules |
|---|---|---|
| Group sessions | Upskilling at children's homes; digital skills for seniors | At NGO centre; staff present |
| Clean-up drives | Rivers, lakes, public places | Safety checklist |
| Blood donation camps | With a licensed blood centre | Partner required; blood centre screens donors |
| Awareness campaigns | Walks, stalls, street plays | Open to all |

## 7. Benefits
- **Volunteers:** verified record of hours, neighbourhood badges.
- **NGOs:** reliable volunteers, impact summaries for donors and CSR partners.
- **People in need:** one trusted place to ask, with status until done.

## 8. Success metrics (pilot targets, not results)
- Time from opening the app to a claim < 60 s with "I'm free now".
- ≥ 80% of booked claims confirmed.
- ≥ 70% of requests reach `done` within 30 days.

## 9. Out of scope
One-on-one requests · home visits · payments or rewards in money · beneficiary photos · public ratings · AI in core matching · collecting Aadhaar numbers · native mobile apps (PWA instead).
