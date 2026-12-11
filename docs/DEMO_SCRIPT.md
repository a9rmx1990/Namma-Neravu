# Demo script

## 1. Story (based on the opening skit)
A resident, an NGO and a volunteer all see the same dirty river. Namma Neravu connects them.

| # | Who | Action | What judges see |
|---|---|---|---|
| 1 | NGO staff | Opens Requests | Resident's request "Waste along the river stretch near [Sample] Layout" — `received` |
| 2 | NGO staff | Create post from request | Clean-up drive, Sat 07:00–10:00, 20 spots, public place; request → `posted` |
| 3 | Volunteer | Logs in once with phone OTP | Stays signed in |
| 4 | Volunteer | I'm free now: Jayanagar, Saturday morning | Drive is #1: "Same area", "Fits your time" |
| 5 | Volunteer | Claim | Spots 20 → 19 live on the NGO screen; request → `volunteers_found` |
| 6 | NGO + volunteer | Show QR → scan | Volunteer `checked in` |
| 7 | NGO staff | Helped → Confirm | Claim `confirmed` |
| 8 | Volunteer + resident | Passport + tracking link | +3 hours, Jayanagar badge; request **Done** |
| 9 | Anyone | Toggle Kannada | Same screens in Kannada |

## 2. Required seed records
| ID | Record |
|---|---|
| `ngo_demo_green` | "Hasiru Haadi Trust (Sample)", Jayanagar, `verified` |
| `ngo_demo_pending` | "Kiran Seva Collective (Sample)", Koramangala, `pending` |
| `req_demo_river` | Category `cleanup`, area Jayanagar, status `received`, tracking token `demo-river-track-0001` |
| `post_demo_cleanup` | Created live in the demo (also seeded as `post_demo_cleanup_seed` for rehearsal): `cleanup_drive`, Jayanagar, Sat 07:00–10:00, 20 slots, `public_place` |
| `post_demo_session` | `group_session`, children's home (Sample), Basavanagudi, staffPresent true |
| `post_demo_blood` | `blood_camp`, partner "City Blood Centre (Sample)", Koramangala |
| `post_demo_awareness` | `awareness_campaign`, Malleshwaram |
| `user_vol_new` | Volunteer, Jayanagar, skills `[cleanup, teaching]`, languages `[en, kn]`, phone +91 90000 00001 |
| `user_vol_regular` | Volunteer with 4 confirmed activities, Koramangala, phone +91 90000 00002 |
| `user_ngo_staff` | Staff of `ngo_demo_green`, phone +91 90000 00010 |
| `user_admin` | Admin, phone +91 90000 00099 |

All names are fictional; check before the demo that none matches a real organisation.

## 3. Before going on stage
- [ ] `npm run seed`; two browsers logged in (volunteer, NGO staff)
- [ ] QR page tested; manual code ready as backup
- [ ] Kannada strings reviewed by a native speaker
- [ ] Screenshots in the slides as a backup if the network fails

## 4. Judge Q&A
**How is this different from iVolunteer?** iVolunteer is great for formal and remote volunteering. We focus on local, on-the-ground group activities: one-tap claiming, "I'm free now", verified check-ins, and people in need raising requests and seeing them resolved. We're complementary and open to partnering.

**How do you verify people?** NGOs: PAN, Darpan ID, documents and admin review. Volunteers: phone OTP once.

**What if someone misbehaves?** Every visit is logged with check-in times and NGO confirmation in an audit log that can't be edited, shared with police only on a lawful request.

**Why no one-on-one help?** Safety. Everything is group-based, at NGO venues or public places, with staff present for children and seniors.

**Where's the AI?** Matching is rule-based so it's transparent and works offline. We plan to use AI where it clearly helps: understanding requests, translation and forecasting needs.

**Is it built?** We'll build it with React and Firebase; this deck and the docs describe the plan and the MVP scope.
