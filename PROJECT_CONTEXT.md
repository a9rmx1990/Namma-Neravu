# Namma Neravu (ನಮ್ಮ ನೆರವು): project context

> Give this file to an AI assistant so it understands the project before helping with it.
> It covers the idea, the people it serves, the rules it follows, the tech stack, what is built, and how it compares with iVolunteer.
> Written 2026-12-12. Sources: the repo's docs (`docs/PRD.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/TRUST_AND_SAFETY.md`, `docs/ARCHITECTURE.md`), the pitch deck, and iVolunteer's public pages (linked in section 10).

---

## 1. The project in one paragraph

**Namma Neravu** means "Our Help" in Kannada. It is a web app for Bengaluru. **Verified NGOs** turn community needs into **group activities**: clean-up drives, group sessions, blood donation camps and awareness campaigns. **Verified neighbours** claim a place in one tap, check in at the venue by scanning a QR code, and get **hours the NGO confirms**. The person who asked for help gets a tracking link and can follow the request until it is done.

- **Tagline:** Verified NGOs. Verified volunteers. Real help, nearby.
- **Team:** Team MEGA, Team ID 72
- **Hackathon theme:** Social wellbeing and goodness
- **Stage:** hackathon MVP. It runs locally on the Firebase emulators with fictional sample data. Nothing is deployed to production yet (see section 9).
- **Logo:** three people (the society, the NGO and the volunteer) joined in a circle around a heart, standing for a community coming together to help.

---

## 2. The problem

> People who want to volunteer can't easily find trusted, nearby NGO activities that fit their time, while NGOs struggle to find reliable, verified volunteers for their drives, camps and campaigns, and community requests for help often go unheard.

The demo story shows **one situation that causes three problems**:

| Who | Their problem |
|---|---|
| A **resident** sees waste piling up along a river | They have no easy way to ask for help, and rarely hear back |
| An **NGO** wants to clean the river | It can't find reliable volunteers or check who actually turns up |
| A **volunteer** wants to help | They don't know where to help or which NGOs to trust |

All three see the same dirty river. Namma Neravu connects them.

---

## 3. The solution: closing the loop

Other platforms list opportunities. Namma Neravu **closes the loop**, from a real request to confirmed help:

1. **Someone asks an NGO for help**, for example "waste along the river stretch". The NGO logs the request and shares a tracking link with them.
2. **The NGO publishes an activity** from that request, for example a clean-up drive on Saturday from 07:00 to 10:00 with 20 places at a public place.
3. **Nearby volunteers join in one tap.** There is no application to wait on. The count of places left updates live on every screen.
4. **Volunteers check in at the venue** by scanning the NGO's QR code. The code is signed and stops working after the event.
5. **The NGO confirms who helped.** The volunteer's hours go into their **Passport**, and the request is marked **Done**.

At every step, the person who asked can see the status: received → posted → volunteers found → done.

---

## 4. Who uses it

| User | What they need | What they get |
|---|---|---|
| **Volunteer** (student, working professional) | Trusted activities near them that fit their free time; a quick way to join; a record of their help | One-tap claiming, "I'm free now" matching, a Passport of confirmed hours and neighbourhood badges |
| **NGO staff** | Turn requests into activities; find reliable volunteers; check attendance; show impact | A dashboard, a QR check-in screen, attendance confirmation, impact numbers and a community map |
| **Person in need** (resident, community) | Ask a trusted NGO for help and find out what happened | A tracking link with a clear status until the request is done |
| **Admin** | Keep fake NGOs out; handle misuse | NGO review with decisions (verify, reject, suspend), decision history and platform analytics |

---

## 5. What NGOs can post (four types, all group-based)

| Type | Examples | Rules |
|---|---|---|
| **Group sessions** | Upskilling at children's homes; digital skills for seniors | Held at the NGO's centre; NGO staff present |
| **Clean-up drives** | Rivers, lakes, public places | Safety checklist |
| **Blood donation camps** | Run with a licensed blood centre | A partner blood centre is required; it screens donors on the day |
| **Awareness campaigns** | Health, safety and environment walks, stalls, street plays | Open to all |

**Group activities only. No one-on-one requests and no home visits.** Every activity is run by the NGO at its own premises, a public place or a partner facility. This keeps both volunteers and the people they help safe.

---

## 6. Trust and safety (the core of the product)

These rules are called **invariants S1–S13** in the code. They are enforced on the server (Cloud Functions and database security rules), not just in the screens.

### 6.1 Verified on both sides
- **NGOs** submit their PAN, NITI Aayog **NGO Darpan ID** and registration documents. The app checks the formats (PAN `ABCDE1234F`, Darpan `KA/2017/0123456`), and **an admin reviews every NGO by hand** before it can post. A correct format doesn't prove an ID is real, which is why the manual review stays. Someone who applies for an NGO stays a plain volunteer until an admin approves it.
- **Volunteers** sign in with a **phone OTP once**, and only Indian (+91) mobile numbers are accepted. They stay signed in, so claiming an activity needs no further OTP. Phone OTP is the only sign-in method; there is no Google login.

### 6.2 Safe by design
| Risk | How it is handled |
|---|---|
| Fake NGOs | PAN + Darpan ID + documents + admin review before posting |
| Volunteers alone with vulnerable people | Group activities only (at least 2 places), at NGO venues, public places or partner facilities. Staff must be present when the audience is children or seniors |
| Unsafe blood camps | Must name a licensed partner blood centre |
| Fraud and misuse of data | No Aadhaar, PINs or card numbers are ever collected. Contact details are never shared between users |
| Pictures of vulnerable people | No photos of beneficiaries. Activity posters are flat illustrations, never photographs |
| Inflated volunteer records | QR check-in + NGO confirmation. Only confirmed hours count, capped at 8 hours per activity |
| Tampering with records | An append-only audit log that nobody can edit from the app |
| Location tracking | Only the home **area** and a rough location cell are stored. There is no live GPS history |
| Public shaming | The Passport only shows positive things. No-shows are never public |
| Exposing the person who asked | Their tracking page shows only the category, area, status and last update time |

### 6.3 Accountability
Every check-in, check-out and confirmation is recorded in a log that **can't be edited**. If anything goes wrong there is a clear record. The log is shared with police **only on a lawful request** and deleted after a fixed retention period.

### 6.4 Gentle, private reliability rules
- A volunteer can cancel for free up to 3 hours before an activity starts.
- Over a rolling 30 days, a no-show counts 1 and a late cancellation counts 0.5. At a total of 2, the volunteer can hold only one booking at a time. At 3, they get a 7-day pause on new bookings but can still browse.
- None of this is ever shown to anyone else. Confirmed attendance gradually clears the record. Reminders and a "Can't make it" button come first.

### 6.5 Privacy
The data collected is the minimum needed: display name, home area, a rough location cell, skills and languages, plus NGO details and documents. Phone numbers stay inside Firebase Authentication and are never shown to anyone. The design follows India's DPDP Act and Rules: collect only what is needed, and use it only for its stated purpose.

---

## 7. Features (what is built)

### Volunteers
- **Explore feed** of activities **in the volunteer's chosen area**, with filters for type, date, time of day (morning, afternoon, evening) and length (up to 2 h, 2–4 h, over 4 h), plus a search bar. There is a **List/Map** switch; on the map, pins show upcoming activities.
- **"I'm free now":** the volunteer picks an area and a time window and gets the **3 best activities**, each with plain-language reasons such as "Same area", "Fits your time", "Matches: teaching", "Kannada spoken" and "Only 2 spots left". The matching uses fixed, explainable rules, not AI.
- **One-tap claiming** with live place counts. If an activity is full, the volunteer joins a **waitlist** in first-come order.
- **Hour ranges on shift activities:** for activities split into hourly shifts, a volunteer can choose the hours they can stay (from–to). If a booked volunteer can't cover every hour, the next person on the waitlist is given the hours still uncovered.
- **QR check-in and check-out** at the venue.
- **Live result popup:** confetti when the NGO confirms the volunteer was present, or a private "Activity Not Completed" message if not.
- **Passport:** confirmed hours, activities and neighbourhood badges. Hours still waiting for NGO confirmation are shown separately.
- **In-app notifications** for new activities in the volunteer's area and reminders before an activity, capped at 3 a day.

### NGO staff
- **Requests:** log a community need and share a tracking link with the person who asked.
- **New activity form**, which can be created straight from a request.
  - **"Describe it in a sentence":** AI fills in every field of the form, including the Kannada title and description. It also lists the fields it had to guess so staff can check them. Nothing is saved until staff review the form and publish it.
  - **AI poster art:** an illustrated poster for the activity. Each image is checked by AI to make sure it fits the activity and has no text, no recognisable faces and nothing unsafe. The app draws the real title, time, place and NGO name on top, so dates and Kannada text are always correct.
- **Dashboard:** live counts of booked and checked-in volunteers, warnings about hours nobody has covered, and buttons to edit, change the schedule, change the number of volunteers or cancel. Cancelling releases everyone booked at no penalty to them and notifies them.
- **QR screen** for check-in, with a 6-character code as a backup.
- **Attendance:** a live Present/Absent popup appears as each volunteer checks out, or staff can confirm everyone at once at the end.
- **Impact page and Community Intelligence Map:** a map of Bengaluru showing open requests and available volunteers by area, with shading for where people are concentrated. Areas with fewer than 3 people are hidden for privacy. An **"Explain this view"** button gives a short AI-written summary that is checked against the real numbers.

### Admin
- NGO review with Pending / Verified / Rejected / Suspended tabs, search, decisions that require a reason, and a history of past decisions.
- Suspending an NGO cancels its upcoming activities and releases booked volunteers for free.
- Platform analytics charts: activities by type, confirmed hours by area, and weekly applications vs confirmed.

### Public
- A landing page, the request tracking page and the check-in page.
- **English ⇄ Kannada** on every screen. A native speaker still needs to review the Kannada.

### Coverage
12 Bengaluru areas: Jayanagar, Basavanagudi, JP Nagar, Koramangala, HSR Layout, BTM Layout, Indiranagar, Whitefield, Malleshwaram, Rajajinagar, Yelahanka and Kengeri.

### Deliberately left out
One-on-one requests · home visits · money payments or rewards · photos of beneficiaries · public ratings · AI in core matching · collecting Aadhaar · native mobile apps (it is a web app that works well on phones instead).

### Tried and rejected by the team (do not suggest again)
- Picking individual hourly slots with checkboxes
- Automatically releasing a booked volunteer who hasn't checked in 15 minutes after the start

---

## 8. Tech stack (summary)

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite, JavaScript with JSDoc |
| Styling | Tailwind CSS v4. Brand colours: navy `#0F2949` leads, with orange `#F2A33A`, green `#3A8E5C` and blue `#0070C0` as accents |
| Routing / languages | React Router, react-i18next (English, Kannada) |
| Icons | lucide-react |
| Maps | Google Maps JavaScript API through `@vis.gl/react-google-maps` |
| Location search | geofire-common (geohash). Venues currently use the area's centre point; real address lookup is still to do |
| Login | Firebase Authentication, phone OTP only (+91) |
| Database | Cloud Firestore, with live updates on every device |
| Server logic | Cloud Functions for Firebase (Node.js 20). Every important change goes through a function that checks the safety rules; users' devices can't change protected data directly |
| Files | Cloud Storage (NGO documents, poster art) |
| QR check-in | `qrcode` library + tokens signed with HMAC-SHA256 that expire after the event |
| AI: form filling and map insights | Claude (`claude-opus-5-5` through `@anthropic-ai/sdk`), with structured output and code that checks every answer. Falls back to Cloudflare Workers AI Llama 3.3 70B when there is no Claude key, then to simple keyword guesses |
| AI: poster images | Cloudflare Workers AI, FLUX.1 schnell. Claude checks each image before it is kept |
| Hosting | Firebase Hosting (prepared, not yet deployed) |
| Local development and tests | Firebase Emulator Suite, Vitest, Testing Library, `@firebase/rules-unit-testing` |

**Design choices worth knowing**
- **Two people can't take the last place.** Bookings run in a database transaction, so places are handed out first-come, first-served and an hour is never over its limit.
- **AI never makes decisions.** It only drafts form values, poster art and map summaries. Matching, safety checks and confirmation are fixed rules in code. Each AI feature has a daily usage limit (10 to 20 calls per NGO), and the app keeps working if the AI is unavailable.
- **The demo runs without paid services.** All the demo data is fictional and labelled "(Sample)", for example "Hasiru Haadi Trust (Sample)".

---

## 9. Current status and known gaps (as of 2026-12-12)

- Everything above runs locally on the Firebase emulators. **The app is not deployed.** The Firebase project `coderush-2ae2e` needs the paid Blaze plan for real SMS and for Cloud Functions.
- **No real SMS OTP has been sent yet.** Real SMS needs a public HTTPS domain (localhost isn't allowed) and billing turned on.
- **Still open:**
  - a full demo walk-through in a browser at phone size (360 px) in both languages
  - native-speaker review of the Kannada
  - uploading NGO documents during onboarding
  - finding each venue's real location (pins currently sit at the area's centre)
  - badges and milestones, group sign-ups for colleges and companies, blood donor reminders, working offline
- The pitch deck exists in two versions: the original image-based `Namma Neravu final deck.pptx` and the editable `Namma Neravu deck - redesigned.pptx`. The deck describes the product as a plan ("what we will build").

---

## 10. Why Namma Neravu, compared with iVolunteer

### 10.1 What iVolunteer is (from its public pages)
- iVolunteer is a social enterprise founded in **2001**, registered as Mitra Technology Foundation, that matches volunteers with NGOs across India.
- Volunteers make a profile with their availability, interests and skills, then choose opportunities. Some opportunities are run by iVolunteer and others are posted by partner NGOs, **where volunteers apply directly to the NGO**. Teams can sign up together through a team captain, and volunteering is free.
- NGOs get a Volunteer Management System. Its **Impact Projects** and the **Whiteboard** programme match skilled professionals (marketing, HR and so on) to NGO needs. There is also **iVolunteer Overseas** for Indians living abroad, and the **iVolunteer Awards**.
- Reported scale varies by source: roughly 10,000–17,000+ volunteers a year and 300–350+ partner NGOs.

**Be fair:** iVolunteer is established, national, and strong at **formal, skill-based and remote volunteering**. It has two decades of NGO partnerships that a new app doesn't have. Namma Neravu should not claim to be "better" across the board.

### 10.2 Where Namma Neravu is different
Namma Neravu targets a narrower job: **local, on-the-ground group activities in your own neighbourhood, from a real community request through to confirmed help.**

| | iVolunteer (public description) | Namma Neravu |
|---|---|---|
| **Focus** | National, many formats including skill-based, remote and overseas | Hyperlocal (12 Bengaluru areas), in-person group activities |
| **Joining** | Apply to an opportunity; the NGO handles the application | **One tap**: a place is booked instantly, or the volunteer goes on a first-come waitlist. No application to wait on |
| **Finding something to do** | Browse opportunities that match your profile | **"I'm free now"**: pick an area and time window, get the 3 best matches with the reasons |
| **Where needs come from** | NGOs and iVolunteer post opportunities | **Community requests come first.** An NGO logs a resident's need, turns it into an activity, and the resident tracks it to "Done" through a private link |
| **Proof of hours** | Not described in the sources we read | **QR check-in at the venue + NGO confirmation.** Only confirmed hours count (max 8 per activity), recorded in a log that can't be edited |
| **NGO trust check** | Partner NGOs (process not described in the sources we read) | PAN + NGO Darpan ID format checks + **manual admin review** before an NGO can post; admins can suspend an NGO |
| **Safety model** | Not described in the sources we read | **Group-only, no home visits**, staff present for children and seniors, blood camps only with a licensed centre, no beneficiary photos, no Aadhaar |
| **Language** | English website | **English and Kannada** on every screen, for seniors and local communities |
| **Neighbourhood view** | Not described in the sources we read | **Community map** of open needs and available volunteers by area, with an AI summary checked against the real numbers |
| **Help for NGO staff** | Volunteer Management System | Describe an activity in one sentence and AI fills the whole form (Kannada included), plus checked poster art |

### 10.3 How to pitch the difference
Use this framing, which matches the team's demo script:

> "iVolunteer is great for formal and remote volunteering. We focus on local, on-the-ground group activities: one-tap claiming, 'I'm free now', verified check-ins, and people in need raising requests and seeing them resolved. We're complementary and open to partnering."

**The one-line difference:** *other platforms list opportunities; Namma Neravu closes the loop, from a real request to verified help.*

Partnering with existing platforms such as iVolunteer, for example by listing their verified NGOs, is a parked idea in the decision log.

> Caveat: the "Not described in the sources we read" cells mean the public pages we checked didn't mention that feature. They don't prove iVolunteer lacks it. Check iVolunteer's current site before making a claim like "iVolunteer doesn't do X" in front of judges.

---

## 11. Impact and link to the theme

| Group | What they gain |
|---|---|
| **Volunteers** | A verified record of hours for college and work, and badges for each neighbourhood |
| **NGOs** | Reliable, verified volunteers, and impact reports for donors and CSR partners |
| **People in need** | One trusted place to ask for help, with a clear status until it's done |

> We turn good intentions into safe, verified help for children, seniors, patients and the environment, close to home.

**Pilot targets (goals, not results):**
- under 60 seconds from opening the app to booking a place with "I'm free now"
- at least 80% of bookings confirmed by the NGO
- at least 70% of requests reaching "Done" within 30 days

---

## 12. Judge Q&A (from the demo script)

- **How do you verify people?** NGOs: PAN, Darpan ID, documents and admin review. Volunteers: phone OTP once.
- **What if someone misbehaves?** Every visit is logged with check-in times and NGO confirmation in a log that can't be edited. It is shared with police only on a lawful request.
- **Why no one-on-one help?** Safety. Everything is group-based, at NGO venues or public places, with staff present for children and seniors.
- **Where's the AI?** Matching is rule-based, so it is transparent and testable. AI is used only where it clearly helps NGO staff (filling in the form, Kannada drafts, poster art, summarising the map), always checked by code and reviewed by a person.
- **Can two people take the last spot?** No. Bookings run in a database transaction.

---

## 13. Glossary

| Term | Meaning |
|---|---|
| Request | A community need an NGO logs, which the person who asked can track by link |
| Post / activity | A group activity published by a verified NGO |
| Slot / spot | One volunteer place in an activity |
| Claim | A volunteer's booking of a place. It can also be a waitlist entry |
| Check-in / check-out | Scanning the NGO's QR code on arrival / leaving |
| Confirmation | The NGO marking who actually helped |
| Passport | A volunteer's record of confirmed hours and badges |
| I'm free now | The feature that suggests the 3 best activities for your area and free time |
| Need map / Community map | Open requests and available volunteers counted by area |
| Audit log | The record of key events, which can only be added to, never edited |
| Sample | The label on fictional demo data |

---

## 14. Rules for an assistant helping with this project

- **Keep the safety rules.** Never suggest one-on-one help, home visits, collecting Aadhaar, beneficiary photos, public ratings or public no-show lists.
- **Don't invent claims, numbers or results.** The success metrics are targets, not results. The app isn't deployed and has no real users yet.
- **In the pitch deck, keep the original wording, Kannada text and speaker notes.** Use the brand: navy leads, with orange, green and blue as accents; Cambria headings and Calibri body; lucide icons in filled circles as the only decoration. No footer bars, edge stripes or title underlines; titles left-aligned. It must not look AI-generated.
- **Don't bring back rejected ideas:** hourly checkbox slots and automatic 15-minute no-show release.
- All sample organisations and people are fictional and labelled "(Sample)".

---

### Sources for section 10
- [iVolunteer: how iVolunteer supports volunteers](https://www.ivolunteer.in/how-ivolunteer-supports-volunteers)
- [Give.do: iVolunteer profile](https://discover.give.do/185E/ivolunteer/)
- [ReliefWeb: iVolunteer](https://reliefweb.int/organization/ivolunteer)
- [Benevity: iVolunteer (Mitra Technology Foundation)](https://causes.benevity.org/causes/356-5833016853041_e960?lang=en)
- [Idealist: iVolunteer India](https://www.idealist.org/en/nonprofit/f2ae0dc6f25144e39957f9ad06c31082-ivolunteer-india-delhi)
- [YourStory: iVolunteer connects citizens with NGOs](https://yourstory.com/2022/01/ivolunteer-social-enterprise-connects-citizens-ngos/amp)
