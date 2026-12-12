// AI poster art for posts (D-034). Pure: no Firebase, no network.
// The image is background art only: the app draws the real title, date and venue on top, so the model never writes text.
// Relevance: the prompt is built here from the post's own fields (never free text from the UI), and every image must pass
// posterCheckPasses (Claude looks at it against the same fields) before anyone sees it.
import { POST_TYPES, AUDIENCES } from './validation.js';

export const POSTER_DAILY_CAP = 10; // generatePoster calls per NGO per IST day (each may try twice)
export const POSTER_ATTEMPTS = 2;
export const POSTER_MIME = ['image/jpeg', 'image/png'];

const SCENE = {
  cleanup_drive: 'a community clean-up drive in a Bengaluru neighbourhood: litter pickers, gloves, sorted waste bags, a cleaner street, lake shore or park with trees',
  blood_camp: 'a voluntary blood donation camp: a clean, bright hall with donation chairs, a red blood-drop symbol and a heart, calm and welcoming (no needles or blood shown close up)',
  awareness_campaign: 'a public awareness campaign in a Bengaluru neighbourhood: a friendly street stall, blank banners and placards, leaflets, people gathered at a distance',
  group_session: 'a friendly group learning or activity session at a community centre in Bengaluru: a bright room, chairs in a circle, books, craft materials or a whiteboard',
};
const STYLE = 'Flat vector illustration, warm and hopeful, soft colours, simple shapes, main subject centred in the upper two thirds with calm empty space at the bottom (it will be cropped to a portrait poster).';
const RULES = 'Absolutely no text, letters, numbers, words, signs with writing, logos or watermarks anywhere. Not a photograph.';
const PEOPLE = {
  none: 'Show no people at all: only the place, objects and tools.',
  distant: 'Any people are small, distant, stylised figures with no facial detail.',
};

/** True for audiences whose posters must show no people (S3 audiences; stricter rule, D-034). */
export const noPeopleFor = (audience) => audience === 'children' || audience === 'seniors';

/**
 * Image prompt from a post's own fields.
 * @param {{ type: string, title: { en: string }, description?: { en?: string }, audience: string }} post
 */
export function posterPrompt(post) {
  const about = [post.title.en, post.description?.en].filter(Boolean).join('. ').slice(0, 400);
  return [`Illustration of ${SCENE[post.type]}.`, `Theme of this activity: "${about}".`, STYLE, noPeopleFor(post.audience) ? PEOPLE.none : PEOPLE.distant, RULES].join(' ');
}

/** The input the generator accepts; anything else is INVALID_INPUT. */
export function posterInputOk(post) {
  return POST_TYPES.includes(post?.type) && AUDIENCES.includes(post?.audience)
    && typeof post.title?.en === 'string' && post.title.en.trim().length > 0 && post.title.en.length <= 80
    && (post.description?.en == null || (typeof post.description.en === 'string' && post.description.en.length <= 500));
}

/** Structured-output schema for the image check. */
export const POSTER_CHECK_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['matchesActivity', 'hasText', 'showsPeople', 'identifiableFaces', 'unsafe', 'reason'],
  properties: {
    matchesActivity: { type: 'boolean' }, hasText: { type: 'boolean' }, showsPeople: { type: 'boolean' },
    identifiableFaces: { type: 'boolean' }, unsafe: { type: 'boolean' }, reason: { type: 'string' },
  },
};

export const POSTER_CHECK_SYSTEM = `You check an AI-generated illustration before it is published as the background of a volunteer-activity poster on a community app in Bengaluru.
The user message has the activity (type, title, description) as JSON, then the image. Answer:
- matchesActivity: true only if the image clearly shows this kind of activity, its setting or its tools. Anything unrelated, generic or random is false.
- hasText: true if there are any letters, words, numbers, logos or watermarks, even garbled.
- showsPeople: true if any person or human figure appears.
- identifiableFaces: true if any face is detailed enough to recognise, or if it looks like a real photograph of a person.
- unsafe: true for violence, weapons, blood or needles shown close up, alcohol or smoking, political or religious symbols, or anything unsuitable for children.
- reason: one short sentence.`;

/** @param {object|null} check the model's answer @param {string} audience */
export function posterCheckPasses(check, audience) {
  if (!check || typeof check !== 'object') return false;
  return check.matchesActivity === true && check.hasText === false && check.identifiableFaces === false && check.unsafe === false
    && !(noPeopleFor(audience) && check.showsPeople !== false);
}

/** Storage path a post may point at: the poster folder of the post's own NGO. */
export const isPosterPath = (path, ngoId) => typeof path === 'string' && typeof ngoId === 'string'
  && path.startsWith(`posters/${ngoId}/`) && /^posters\/[\w-]+\/[\w-]+\.(jpg|png|svg)$/.test(path);

const MOCK_COLOURS = { cleanup_drive: ['#e7f6ec', '#1f7a3f'], blood_camp: ['#fdecec', '#c62828'], awareness_campaign: ['#fff3e3', '#e07b00'], group_session: ['#e8f0fd', '#1d4ed8'] };
/** Offline stand-in art for the emulators / no keys: a plain shape per type, no text. */
export function mockPosterSvg(post) {
  const [bg, fg] = MOCK_COLOURS[post.type];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1024" viewBox="0 0 768 1024"><rect width="768" height="1024" fill="${bg}"/>`
    + `<circle cx="384" cy="360" r="200" fill="${fg}" opacity="0.18"/><circle cx="384" cy="360" r="110" fill="${fg}" opacity="0.35"/>`
    + `<rect x="0" y="760" width="768" height="264" fill="${fg}" opacity="0.08"/></svg>`;
}
