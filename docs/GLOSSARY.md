# Glossary

| Term | Meaning | Code name |
|---|---|---|
| Person in need / requester | Resident or community who asks an NGO for help | — |
| Request | A need logged by an NGO, trackable by link | `requests` |
| Verified NGO | NGO approved after PAN, Darpan ID and document review | `ngos.status = verified` |
| Verified volunteer | User who completed phone OTP sign-up | `users.role = volunteer` |
| Post / activity | A group activity published by a verified NGO | `posts` |
| Post type | Group session, clean-up drive, blood donation camp, awareness campaign | `post.type` |
| Slot / spot | One volunteer place in an activity | `slots`, `slotsTaken` |
| Claim | A volunteer's booking of a slot | `claims` |
| Check-in / check-out | Scanning the NGO's QR at the venue / leaving | `checkIn`, `checkOut` |
| Confirmation | NGO marking who helped | `confirmAttendance` |
| Passport | Volunteer's record of confirmed hours and badges | `users.passport` |
| I'm free now | Matching feature returning the 3 best nearby activities | `scoreActivities` |
| Need map | Open requests counted by area | `needMap` |
| Audit log | Append-only record of key events | `auditLog` |
| Reliability | Private no-show/late-cancel count affecting claim limits | `users.reliability` |
| Sample | Fictional seed data label | `sample: true` |
