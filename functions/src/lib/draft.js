// AI "describe it in a sentence" helper for the New Post form. Pure: no Firebase, no network.
// The model proposes a value for every form field; cleanDraft keeps the ones the form accepts and the staff member reviews
// every field. Publishing still needs every field filled (missingForPublish, D-035).
import { AREAS } from './areas.js';
import { POST_TYPES, AUDIENCES, VENUE_TYPES, SKILLS, LANGUAGES, SAFETY_ITEMS } from './validation.js';

export const DRAFT_DAILY_CAP = 20; // provider calls per NGO per IST day
export const DRAFT_MAX_INPUT = 1000;

const str = (description) => ({ type: 'string', description });
const oneOf = (values, description) => ({ type: 'string', enum: values, description });
const listOf = (values, description) => ({ type: 'array', items: { type: 'string', enum: values }, description });
/** Every form field, in form order; `guessed` may name any of them. */
export const DRAFT_FIELDS = ['type', 'titleEn', 'titleKn', 'description', 'descriptionKn', 'audience', 'staffPresent', 'venueType', 'venueName',
  'address', 'area', 'date', 'start', 'end', 'slots', 'shifts', 'perSlot', 'partnerBloodCentre', 'safetyChecklist', 'skills', 'languages'];
/** Structured-output schema (`output_config.format`): a value for every form field, plus which ones were not in the text. */
export const DRAFT_SCHEMA = {
  type: 'object', additionalProperties: false, required: [...DRAFT_FIELDS, 'guessed'],
  properties: {
    type: oneOf(POST_TYPES), titleEn: str('Short English title, at most 80 characters'), titleKn: str('The same title in Kannada script'),
    description: str('What volunteers will do, 1-3 sentences, at most 500 characters'), descriptionKn: str('The same description in Kannada script'),
    audience: oneOf(AUDIENCES, 'Who the activity is with'), staffPresent: { type: 'boolean', description: 'NGO staff present throughout' },
    venueType: oneOf(VENUE_TYPES), venueName: str(''), address: str(''), area: oneOf(Object.keys(AREAS)),
    date: str('YYYY-MM-DD'), start: str('HH:MM, 24-hour'), end: str('HH:MM, 24-hour'),
    slots: { type: 'integer', description: 'Volunteers needed, 2-200' }, shifts: { type: 'boolean', description: 'Volunteers may come for part of the time' },
    perSlot: { type: 'integer', description: 'With shifts: volunteers needed at any one time; else 0' },
    partnerBloodCentre: str('Blood camps only, and only if the text names it; else ""'),
    safetyChecklist: listOf(SAFETY_ITEMS, 'At least one'), skills: listOf(SKILLS, 'At least one'), languages: listOf(LANGUAGES, 'At least one'),
    guessed: listOf(DRAFT_FIELDS, 'Fields whose value is not stated in the text'),
  },
};

export const DRAFT_SYSTEM = `You fill in EVERY field of a volunteer-activity form for a verified NGO in Bengaluru from the staff member's description.
The user message is JSON: "today" (the current IST date and weekday), "ngo" (the NGO's name, address and area) and "text" (the description).
Every field must have a value; choose the best option for every choice and list. Use what the text says; when it doesn't say, pick a sensible default and list that field in "guessed":
- venue: the place the text names (venueType public_place or partner_facility, address as given, or "<place>, <area>" if no address). If no place is named, the NGO's own centre: venueType ngo_premises, venueName and address and area from "ngo".
- area: the area of the named place if it is one of the allowed ids, else the NGO's area.
- date: the coming Saturday. start/end: usual times for this kind of activity (e.g. 07:00-10:00 for a clean-up).
- slots: a sensible number for this activity (usually 10-25). shifts false and perSlot 0 unless the text says people can come for part of the time.
- audience: public unless the text implies otherwise. staffPresent: true if stated, or if the audience is children or seniors.
- safetyChecklist and skills: what fits this activity (e.g. gloves, closed shoes and water for a clean-up; guardian_for_minors when children take part).
- languages: the ones named, else en and kn.
- titleKn and descriptionKn: faithful Kannada translations of titleEn and description, in Kannada script.
- partnerBloodCentre is the one exception: never guess it. Fill it only if the text names the blood centre, else "".
Other rules: resolve relative dates against "today"; times are IST, 24-hour. Group activities only, never at a private home: if the text names a home, use the NGO's own centre instead. Never copy phone numbers or email addresses into any field.`;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** True when the letters are (almost) all Kannada script: rejects mixed-script model output. */
export function isKannada(s) {
  const letters = [...String(s ?? '')].filter((c) => /\p{L}|\p{M}/u.test(c));
  return letters.length > 0 && letters.filter((c) => c >= '\u0C80' && c <= '\u0CFF').length / letters.length >= 0.9;
}
/** The area the text names, if any (stated facts beat model guesses). */
export const areaNamed = (text) => Object.keys(AREAS).find((id) => String(text).toLowerCase().includes(AREAS[id].name.en.toLowerCase()));
const inList = (v, allowed) => (Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : []);

/** The model's (or mock's) answer reduced to fields the form accepts; anything missing or invalid is left out. */
export function cleanDraft(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  const pick = (key, ok) => { if (ok) out[key] = ok === true ? raw[key] : ok; };
  pick('type', POST_TYPES.includes(raw.type));
  pick('audience', AUDIENCES.includes(raw.audience));
  pick('venueType', VENUE_TYPES.includes(raw.venueType));
  pick('area', Object.hasOwn(AREAS, raw.area ?? ''));
  pick('titleEn', text(raw.titleEn, 80));
  pick('titleKn', isKannada(raw.titleKn) && text(raw.titleKn, 80));
  pick('description', text(raw.description, 500));
  pick('descriptionKn', isKannada(raw.descriptionKn) && text(raw.descriptionKn, 500));
  pick('venueName', text(raw.venueName, 80));
  pick('address', text(raw.address, 120));
  pick('partnerBloodCentre', text(raw.partnerBloodCentre, 80));
  pick('date', DATE.test(raw.date ?? '') && !Number.isNaN(Date.parse(raw.date)));
  pick('start', TIME.test(raw.start ?? ''));
  pick('end', TIME.test(raw.end ?? ''));
  pick('slots', Number.isInteger(raw.slots) && raw.slots >= 2 && raw.slots <= 200);
  for (const key of ['staffPresent', 'shifts']) if (typeof raw[key] === 'boolean') out[key] = raw[key];
  if (out.shifts) pick('perSlot', Number.isInteger(raw.perSlot) && raw.perSlot >= 1 && raw.perSlot <= 200);
  for (const [key, allowed] of [['safetyChecklist', SAFETY_ITEMS], ['skills', SKILLS], ['languages', LANGUAGES]]) {
    const list = inList(raw[key], allowed);
    if (list.length) out[key] = list;
  }
  const guessed = inList(raw.guessed, DRAFT_FIELDS);
  if (guessed.length) out.guessed = guessed;
  return out;
}

const DEFAULTS = {
  cleanup_drive: { start: '07:00', end: '10:00', slots: 20, safetyChecklist: ['gloves', 'closed_shoes', 'water'], skills: ['cleanup', 'logistics'] },
  blood_camp: { start: '09:00', end: '13:00', slots: 10, safetyChecklist: ['water'], skills: ['first_aid', 'logistics'] },
  awareness_campaign: { start: '10:00', end: '13:00', slots: 12, safetyChecklist: ['water'], skills: ['public_speaking', 'kannada'] },
  group_session: { start: '10:00', end: '12:00', slots: 8, safetyChecklist: ['water'], skills: ['teaching'] },
};

/** The Saturday after `today` (YYYY-MM-DD); a week ahead when today is Saturday. */
export function comingSaturday(today) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (((6 - d.getUTCDay() + 7) % 7) || 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Fill every form field still empty after cleanDraft with a sensible default (D-036), and list it in `guessed`.
 * Never guesses the partner blood centre (S4) or Kannada text (needs a translation).
 * @param {object} fields cleanDraft output @param {{ today: string, text: string, ngo?: { name?: string, address?: string, area?: string } }} ctx
 */
export function completeDraft(fields, { today, text, ngo }) {
  const out = { ...fields };
  const guessed = new Set(fields.guessed ?? []);
  const named = areaNamed(text);
  if (named) {
    out.area = named;
    guessed.delete('area');
    const other = Object.keys(AREAS).find((id) => id !== named && out.address?.toLowerCase().includes(AREAS[id].name.en.toLowerCase()));
    const areaName = AREAS[named].name.en;
    const place = out.venueName && out.venueName.toLowerCase() !== areaName.toLowerCase() ? `${out.venueName}, ${areaName}` : areaName;
    if (other) { out.address = place; guessed.add('address'); } // model mixed in another area
  }
  const fill = (key, value) => { if (out[key] === undefined && value !== undefined && value !== '') { out[key] = value; guessed.add(key); } };
  fill('type', 'group_session');
  const d = DEFAULTS[out.type];
  fill('titleEn', text.split(/[.!?\n]/)[0].trim().slice(0, 80));
  fill('description', text.trim().slice(0, 500));
  fill('audience', 'public');
  fill('staffPresent', ['children', 'seniors'].includes(out.audience));
  const ownCentre = out.venueName === undefined && out.address === undefined;
  fill('venueType', ownCentre ? 'ngo_premises' : 'public_place');
  fill('area', Object.hasOwn(AREAS, ngo?.area ?? '') ? ngo.area : undefined);
  fill('venueName', ownCentre ? ngo?.name : undefined);
  fill('address', ownCentre ? ngo?.address : out.venueName && out.area ? `${out.venueName}, ${AREAS[out.area].name.en}` : undefined);
  fill('date', comingSaturday(today));
  fill('start', d.start);
  fill('end', d.end);
  fill('slots', d.slots);
  fill('shifts', false);
  if (out.shifts) fill('perSlot', Math.min(out.slots, 5));
  fill('safetyChecklist', out.audience === 'children' ? [...d.safetyChecklist, 'guardian_for_minors'] : d.safetyChecklist);
  fill('skills', d.skills);
  fill('languages', ['en', 'kn']);
  out.guessed = DRAFT_FIELDS.filter((k) => guessed.has(k) && out[k] !== undefined);
  return out;
}

/** Offline stand-in for when there is no API key: keyword guesses only; completeDraft fills the rest. */
export function mockDraft(input) {
  const t = input.text.toLowerCase();
  const type = /blood/.test(t) ? 'blood_camp' : /clean|litter|garbage|plastic/.test(t) ? 'cleanup_drive' : /awareness|campaign/.test(t) ? 'awareness_campaign' : 'group_session';
  const area = Object.keys(AREAS).find((id) => t.includes(id)) ?? '';
  const slots = Number(t.match(/(\d+)\s*(volunteers|people|spots)/)?.[1] ?? 0);
  return {
    type, titleEn: '', titleKn: '', description: '', descriptionKn: '', audience: '', staffPresent: false, venueType: '', venueName: '', address: '',
    area, date: '', start: '', end: '', slots, shifts: false, perSlot: 0, partnerBloodCentre: '', safetyChecklist: [], skills: [], languages: [], guessed: [],
  };
}
