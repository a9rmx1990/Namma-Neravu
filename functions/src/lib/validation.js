import { AREAS } from './areas.js';

export const POST_TYPES = ['group_session', 'cleanup_drive', 'blood_camp', 'awareness_campaign'];
export const AUDIENCES = ['children', 'seniors', 'adults', 'public'];
export const VENUE_TYPES = ['ngo_premises', 'public_place', 'partner_facility']; // S2: no home option
export const REQUEST_CATEGORIES = ['cleanup', 'education', 'eldercare', 'health', 'awareness', 'other'];
export const SKILLS = ['teaching', 'music', 'art_craft', 'sports', 'computers', 'smartphones', 'english', 'kannada', 'first_aid', 'logistics', 'cleanup', 'public_speaking'];
export const LANGUAGES = ['en', 'kn', 'hi', 'ta', 'te', 'ml'];
export const SAFETY_ITEMS = ['gloves', 'water', 'closed_shoes', 'guardian_for_minors'];
export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/; // format only: no government lookup (D-029)
/** NGO Darpan unique ID: state code / year / 7-digit number, e.g. KA/2017/0123456. Format only (D-029). */
export const DARPAN_RE = /^[A-Z]{2}\/[0-9]{4}\/[0-9]{7}$/;
export const MAX_HOURS_PER_CLAIM = 8;

const PHONE_RE = /(\+?\d[\d\s-]{8,}\d)/;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/;

/** True when free text contains something that looks like a phone number or email (S6, S13). */
export function containsContact(text = '') {
  return PHONE_RE.test(text) || EMAIL_RE.test(text);
}

const nonEmpty = (s) => typeof s === 'string' && s.trim().length > 0;

/**
 * Fields that must be filled before a post is published (team rule, D-035); drafts may be incomplete. Fields that are
 * always required (title, venue, time, slots, …) are checked by validatePost; this adds the rest of the form.
 * @returns {string[]} field names, in form order
 */
export function missingForPublish(input) {
  const missing = [];
  if (!nonEmpty(input.title?.kn)) missing.push('titleKn');
  if (!nonEmpty(input.description?.en)) missing.push('description');
  if (!nonEmpty(input.description?.kn)) missing.push('descriptionKn');
  for (const k of ['safetyChecklist', 'skills', 'languages']) if (!Array.isArray(input[k]) || input[k].length === 0) missing.push(k);
  return missing;
}

/**
 * Validate a post against field rules and invariants S1–S4.
 * @returns {{ fieldErrors: string[], invariantErrors: string[] }}
 *   fieldErrors → INVALID_INPUT; invariantErrors are app codes in priority order.
 */
export function validatePost(input, ngo) {
  const fieldErrors = [];
  const invariantErrors = [];
  if (!ngo || ngo.status !== 'verified') invariantErrors.push('NGO_NOT_VERIFIED');
  if (!POST_TYPES.includes(input.type)) fieldErrors.push('type');
  if (!AUDIENCES.includes(input.audience)) fieldErrors.push('audience');
  if (!nonEmpty(input.title?.en)) fieldErrors.push('title');
  if (!nonEmpty(input.venueName)) fieldErrors.push('venueName');
  if (!nonEmpty(input.address)) fieldErrors.push('address');
  if (!AREAS[input.area]) fieldErrors.push('area');
  const start = new Date(input.startAt);
  const end = new Date(input.endAt);
  if (Number.isNaN(+start) || Number.isNaN(+end) || end <= start) fieldErrors.push('time');
  if (!Number.isInteger(input.slots) || input.slots > 200) fieldErrors.push('slots');

  if (!VENUE_TYPES.includes(input.venueType) || !(input.slots >= 2)) invariantErrors.push('GROUP_ONLY');
  if (['children', 'seniors'].includes(input.audience) && input.staffPresent !== true) invariantErrors.push('STAFF_REQUIRED');
  if (input.type === 'blood_camp' && !nonEmpty(input.partnerBloodCentre)) invariantErrors.push('BLOOD_PARTNER_REQUIRED');
  const text = [input.title?.en, input.title?.kn, input.description?.en, input.description?.kn, input.venueName, input.address].join(' ');
  if (containsContact(text)) invariantErrors.push('CONTACT_DETAILS_NOT_ALLOWED');
  return { fieldErrors, invariantErrors };
}

/** Validate an NGO request (S13: no contact details). @returns {string|null} app code */
export function validateRequest({ category, area, description }) {
  if (!REQUEST_CATEGORIES.includes(category) || !AREAS[area] || !nonEmpty(description)) return 'INVALID_INPUT';
  if (containsContact(description)) return 'CONTACT_DETAILS_NOT_ALLOWED';
  return null;
}

/** Validate NGO onboarding details. @returns {string[]} bad field names */
export function validateNgo({ name, pan, darpanId, address, area }) {
  const bad = [];
  if (!nonEmpty(name)) bad.push('name');
  if (!PAN_RE.test(pan ?? '')) bad.push('pan');
  if (!DARPAN_RE.test(darpanId ?? '')) bad.push('darpanId');
  if (!nonEmpty(address)) bad.push('address');
  if (!AREAS[area]) bad.push('area');
  return bad;
}

/**
 * A decoded Firebase ID token from a phone sign-in with an Indian mobile number (+91, 10 digits starting 6–9) (D-025).
 * @param {{ firebase?: { sign_in_provider?: string }, phone_number?: string }} token
 */
export const isIndianPhoneSignIn = (token) =>
  token?.firebase?.sign_in_provider === 'phone' && /^\+91[6-9]\d{9}$/.test(token.phone_number ?? '');
