# UI spec — screens, components, design tokens

> Mobile first (360–430 px), works to desktop. Matches the pitch deck: white background, navy headings, blue accents, orange heart.

## 1. Design tokens
| Token | Hex | Use |
|---|---|---|
| `navy` | `#0F2949` | Headings, primary buttons, header |
| `blue` | `#0070C0` | Links, accents, footer band, selected states |
| `blue-50` | `#E9F2FB` | Info boxes |
| `green` | `#3A8E5C` | Success, confirmed (always with text) |
| `green-50` | `#E8F3EC` | Success boxes |
| `orange` | `#F2A33A` | Heart, highlights, "I'm free now" button (navy text on it) |
| `ink` | `#1F2A37` | Body text |
| `muted` | `#5A6675` | Secondary text |
| `line` | `#DCE2EA` | Borders |
| `surface` | `#FCFDFE` | App background |
| `card` | `#F3F5F8` | Cards |
| `danger` | `#B42318` | Errors (with text) |

Fonts: `Carlito` / Calibri-style sans for UI, `Caladea` for display titles, `Noto Sans Kannada` in every stack.

Logo: three people (navy, blue, green) in a circle around an orange heart, standing for the society, the NGO and the volunteer coming together.

## 2. App shell
- Header: logo + "Namma Neravu", language toggle (EN | ಕನ್ನಡ).
- Bottom nav (volunteer): **Explore · Free now · My activities · Passport**.
- Bottom nav (NGO staff): **Dashboard · Requests · New post · Impact**.
- Admin: single "NGO review" page.

## 3. Screens
| Route | Screen | Key elements |
|---|---|---|
| `/` | Landing | Tagline, "I want to help" / "We're an NGO", sample label |
| `/login` | Phone login | Phone field, OTP field, reCAPTCHA (invisible) |
| `/explore` | Feed | Filters (type, date, skill), list/map toggle, post cards with slots left |
| `/free-now` | I'm free now | Area, time window, skills → top 3 cards with reason chips |
| `/post/:id` | Post detail | Type, NGO (verified badge), venue, time, slots, safety checklist, Claim / Can't make it |
| `/me/activities` | My activities | Upcoming, checked in, awaiting confirmation, completed |
| `/me/passport` | Passport | Confirmed hours, activities, areas, badges; pending listed separately |
| `/me/profile` | Profile | Name, area, skills, languages, notifications |
| `/checkin` | Check-in | Result of scanning QR; manual code fallback; check-out button |
| `/track/:token` | Track request (public) | Category, area, status timeline |
| `/ngo` | NGO dashboard | Today's activities, slots, quick links |
| `/ngo/requests` | Requests | List by status; create request; "Create post from request" |
| `/ngo/new-post` | New post | Type picker, structured form (no home option), staff checkbox, blood partner field |
| `/ngo/post/:id/qr` | Show QR | Large QR + manual code + countdown |
| `/ngo/post/:id/attendance` | Attendance | Checked-in list; Helped / Absent; Confirm all |
| `/ngo/impact` | Impact | Volunteers, activities, hours; need map |
| `/ngo/onboarding` | Onboarding | NGO details + document upload; pending state |
| `/admin/ngos` | NGO review | Pending list, documents, approve/reject with note |

## 4. Components
`PageShell`, `LanguageToggle`, `PostCard`, `SlotCounter` (`aria-live="polite"`), `ReasonChip`, `TypeBadge`, `VerifiedBadge`, `SampleTag`, `StatusTimeline`, `QrPanel`, `StatTile`, `Badge`, `MapView`, `EmptyState`, `ErrorState`, `Toast`.

## 5. Accessibility
Contrast ≥ 4.5:1 · status by text and colour · labels on every input · focus visible · tap targets ≥ 44 px · `lang` attribute switches with the toggle · respects reduced motion.
