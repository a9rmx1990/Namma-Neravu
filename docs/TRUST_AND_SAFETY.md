# Trust and safety — Namma Neravu

> Invariants S1–S13 are defined in `AGENTS.md §3` and mirrored here with the reasoning. They are enforced in security rules, Cloud Functions and the UI.

## 1. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Fake NGOs | PAN + Darpan ID + documents + admin review before posting (S1) |
| Volunteers alone with vulnerable people | Group activities only, at NGO premises, public places or partner facilities; staff present for children and seniors (S2, S3) |
| Unsafe blood camps | Must name a licensed partner blood centre (S4) |
| Fraud and data misuse | No PINs, card numbers or Aadhaar collected (S5); no contact details shared (S6) |
| Images of vulnerable people | No beneficiary photos (S7) |
| Inflated volunteer records | QR check-in + NGO confirmation; only confirmed hours count (S8) |
| Tampering with records | Append-only audit log (S10) |
| Location tracking | Area + coarse geohash only (S11) |
| Public shaming | Positive-only passport (S12) |
| Requester exposure | Minimal public tracking page (S13) |

## 2. NGO verification
1. NGO staff submit name, address, PAN, NITI Aayog Darpan ID and documents (registration certificate; 12A/80G optional).
2. Status `pending`. The applicant stays a volunteer: no NGO tools, no drafts, until an admin verifies the NGO; verifying makes them NGO staff (D-028).
3. Admin reviews documents (PAN format, Darpan ID present, name match, address plausible).
4. `verified` → staff get the `ngo_staff` role and can publish. `rejected` → reason shown.
5. Admin can `suspend` an NGO; its published posts are hidden and booked volunteers are notified.

> The Darpan ID is issued from information NGOs declare themselves, so the manual review stays even after an automated lookup is added.

## 3. Volunteer verification
- **Phone OTP once** at sign-up (Firebase Authentication). The session persists; no OTP for claiming.
- OTP again only after logout, on a new device, or after long inactivity.
- Every volunteer is tied to a verified phone number held by Firebase Auth (not shown to anyone).
- Admins can disable an account if it's misused.

## 4. Group-only activities
- Four post types: group sessions, clean-up drives, blood donation camps, awareness campaigns.
- `slots ≥ 2`; venue type is NGO premises, a public place or a partner facility. There is no home or private-residence option.
- Children or seniors ⇒ staff present (checkbox pre-ticked and locked).

## 5. QR check-in
- `issueCheckinToken` signs `postId | windowStart | windowEnd` with HMAC-SHA256 using a server secret.
- QR shows `https://<host>/checkin?t=<token>` and a 6-character manual code.
- Valid from 30 minutes before start until the end time.
- `checkIn` rejects tampered, expired or reused tokens and volunteers without a booked claim.
- Check-in and check-out times go into the audit log.

## 6. No-shows and reliability (private)
| Event (rolling 30 days) | Weight |
|---|---|
| No-show | 1 |
| Late cancel (< 3 h before start) | 0.5 |
| Free cancel (≥ 3 h before) | 0 |

| Weighted total | Effect |
|---|---|
| ≥ 2 | Max 1 active claim |
| ≥ 3 | 7-day pause on new claims (can still browse) |

Nothing is public (S12). Confirmed attendance gradually clears the record. Reminders and a "Can't make it" button come first.

## 7. Accountability
- Audit log records verification, publishing, claims, check-ins and confirmations.
- Clients can't write or change it.
- Shared only with police on a lawful request; deleted after the retention period.

## 8. Data protection
- Collected: display name, home area, coarse geohash, skills, languages; NGO details and documents.
- Not collected: Aadhaar, PINs, card numbers, beneficiary photos, live GPS history.
- Phone numbers stay inside Firebase Auth.
- Purpose limitation and data minimisation follow India's DPDP Act and Rules.
