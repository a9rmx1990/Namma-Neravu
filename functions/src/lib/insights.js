// AI insight narrator for the Community Intelligence Map (docs/MAPS_PLAN.md §5, D-031). Pure: no Firebase, no network.
// Code computes every number; the model (or the mock) only puts them into words, and checkInsight rejects anything else.
import { AREAS } from './areas.js';
import { REQUEST_CATEGORIES } from './validation.js';
import { areaRows } from './communityMap.js';

export const INSIGHT_VIEWS = ['needs', 'volunteers', 'demand'];
export const INSIGHT_DAILY_CAP = 10; // provider calls per NGO (or admin) per IST day; cache hits are free
const MAX_ITEMS = 5;
const MAX_TEXT = 400;

const NUMBER_WORDS = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|dozens?|half|double|twice|triple|percent)\b/i;
const TREND_WORDS = /\b(increas\w*|decreas\w*|ris(e|es|ing|en)|rose|fell|fall(s|ing)?|grow(s|ing|n)?|grew|drop(s|ped|ping)?|declin\w*|trend\w*|surg\w*|spik\w*|improv\w*|wors\w*|last week|previous week|since|compared to|than before|week[- ]on[- ]week)\b/i;

const item = { type: 'object', additionalProperties: false, required: ['text', 'areaIds'], properties: { text: { type: 'string' }, areaIds: { type: 'array', items: { type: 'string', enum: Object.keys(AREAS) } } } };
/** Structured-output schema (`output_config.format`). Lengths are checked in checkInsight. */
export const INSIGHT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['summary', 'observations', 'recommendations', 'limitations'],
  properties: { summary: { type: 'string' }, observations: { type: 'array', items: item }, recommendations: { type: 'array', items: item }, limitations: { type: 'array', items: { type: 'string' } } },
};

export const INSIGHT_SYSTEM = `You explain a community map to staff of a verified NGO in Bengaluru. The user message is JSON with area-level totals: open help requests and volunteers who opted in to be counted. It never contains people.
Rules:
- Use only numbers that appear in the JSON, written as digits. Never spell a number as a word, never compute a new number (no sums, differences or ratios of your own).
- If "historicalComparisonAvailable" is false, say nothing about change over time: no increase, decrease, rising, falling, trend, since, last week.
- "volunteersTooFewToShow" means a small group is hidden on purpose: say "too few to show", never guess a number.
- "indicativeLabel" values are indicative only (shortage, balanced, capacity); never present them as certain.
- areaIds must list the area ids each item is about (empty when none).
- summary: 1-2 short sentences. observations: up to ${MAX_ITEMS} facts from the data. recommendations: up to ${MAX_ITEMS} gentle, practical suggestions for the NGO (group activities only, never about individuals). limitations: up to ${MAX_ITEMS} caveats about the data.
- Plain, warm English, short sentences.`;

const share = (n, total) => (total ? Math.round((100 * n) / total) : 0);
const topIds = (areas, key) => areas.filter((a) => a[key] > 0).sort((a, b) => b[key] - a[key] || a.areaId.localeCompare(b.areaId)).slice(0, 3).map((a) => a.areaId);

/**
 * The model's whole input: area totals for one view, rankings and shares computed here. No uids, names of people or
 * hidden counts (a suppressed area only says `volunteersTooFewToShow`).
 * @param {Record<string, object>} needMap @param {Record<string, object>} volunteerMap docs by area id
 * @param {{ areas?: object }|null} weekAgo snapshot from exactly 7 days earlier @param {string} view @param {string} category
 */
export function insightInput(needMap, volunteerMap, weekAgo, view, category) {
  const history = Boolean(weekAgo?.areas);
  const rows = areaRows(needMap, volunteerMap, view === 'needs' ? category : 'all', weekAgo);
  const totalRequests = rows.reduce((s, r) => s + (r.requests ?? 0), 0);
  const areas = rows.map((r) => {
    const a = { areaId: r.id, name: AREAS[r.id].name.en };
    if (view !== 'volunteers') Object.assign(a, { openRequests: r.requests ?? 0, shareOfOpenRequestsPct: share(r.requests ?? 0, totalRequests) });
    if (view !== 'needs') Object.assign(a, r.suppressed ? { volunteersTooFewToShow: true } : { availableVolunteers: r.volunteers ?? 0 });
    if (view === 'demand' && r.band) a.indicativeLabel = r.band;
    if (history && view !== 'volunteers' && r.requestTrend) a.openRequestsChangeSinceLastWeek = r.requestTrend.delta;
    if (history && view !== 'needs' && r.volunteerTrend) a.volunteersChangeSinceLastWeek = r.volunteerTrend.delta;
    return a;
  });
  const totals = { areaCount: areas.length };
  if (view !== 'volunteers') {
    Object.assign(totals, { openRequests: totalRequests, areasWithOpenRequests: areas.filter((a) => a.openRequests > 0).length });
    if (category === 'all') totals.openRequestsByCategory = Object.fromEntries(REQUEST_CATEGORIES.map((c) => [c, rows.reduce((s, r) => s + (r.byCategory?.[c] ?? 0), 0)]));
  }
  if (view !== 'needs') Object.assign(totals, {
    visibleVolunteers: areas.reduce((s, a) => s + (a.availableVolunteers ?? 0), 0),
    areasWithVisibleVolunteers: areas.filter((a) => a.availableVolunteers > 0).length,
    areasTooFewToShow: areas.filter((a) => a.volunteersTooFewToShow).length,
  });
  if (view === 'demand') totals.areasByLabel = Object.fromEntries(['shortage', 'balanced', 'capacity'].map((b) => [b, areas.filter((a) => a.indicativeLabel === b).length]));
  return {
    view, category, historicalComparisonAvailable: history, totals, areas,
    rankings: { ...(view !== 'volunteers' && { mostOpenRequests: topIds(areas, 'openRequests') }), ...(view !== 'needs' && { mostVisibleVolunteers: topIds(areas, 'availableVolunteers') }) },
  };
}

/** Every number in the input, and its absolute value (a change of -2 may be written "2 fewer"). */
function inputNumbers(value, out = new Set()) {
  if (typeof value === 'number') out.add(value).add(Math.abs(value));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => inputNumbers(v, out));
  return out;
}

const isItem = (x) => x && typeof x.text === 'string' && x.text.trim() && x.text.length <= MAX_TEXT
  && Array.isArray(x.areaIds) && x.areaIds.every((id) => Object.hasOwn(AREAS, id));
const isList = (xs, ok) => Array.isArray(xs) && xs.length <= MAX_ITEMS && xs.every(ok);

/**
 * Check an answer against its input before anyone sees it. @returns {string|null} why it was rejected, or null if it's fine
 */
export function checkInsight(out, input) {
  if (!out || typeof out.summary !== 'string' || !out.summary.trim() || out.summary.length > 2 * MAX_TEXT) return 'shape: summary';
  if (!isList(out.observations, isItem) || !isList(out.recommendations, isItem)) return 'shape: items or areaIds';
  if (!isList(out.limitations, (s) => typeof s === 'string' && s.trim() && s.length <= MAX_TEXT)) return 'shape: limitations';
  const texts = [out.summary, ...out.observations.map((o) => o.text), ...out.recommendations.map((o) => o.text), ...out.limitations];
  const allowed = inputNumbers(input);
  for (const text of texts) {
    // \p{Nd}: any script's digits; Number() of a non-ASCII digit is NaN, so those are rejected too.
    const bad = (text.match(/\p{Nd}+(?:[.,]\p{Nd}+)*/gu) ?? []).find((m) => !allowed.has(Number(m.replace(/,/g, ''))));
    if (bad) return `number not in input: ${bad}`;
    if (NUMBER_WORDS.test(text)) return 'number written as a word';
    if (!input.historicalComparisonAvailable && TREND_WORDS.test(text)) return 'trend words without history';
  }
  return null;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Fixed, data-derived answer for the emulators and when no API key is set. Passes checkInsight by construction. */
export function mockInsight(input) {
  const { view, totals: t, areas, rankings } = input;
  const byId = Object.fromEntries(areas.map((a) => [a.areaId, a]));
  const what = input.category === 'all' ? 'open request' : `open ${input.category} request`;
  const obs = [];
  const recs = [];
  let summary;
  if (view === 'needs') {
    summary = `${plural(t.openRequests, what)} across ${t.areasWithOpenRequests} of ${t.areaCount} areas.`;
    for (const id of rankings.mostOpenRequests) obs.push({ text: `${byId[id].name} has ${plural(byId[id].openRequests, what)} (${byId[id].shareOfOpenRequestsPct}% of the total).`, areaIds: [id] });
    const top = rankings.mostOpenRequests[0];
    if (top) recs.push({ text: `Consider a group activity in ${byId[top].name}, where open requests are highest.`, areaIds: [top] });
  } else if (view === 'volunteers') {
    summary = `${plural(t.visibleVolunteers, 'opted-in volunteer')} visible across ${t.areasWithVisibleVolunteers} areas; ${t.areasTooFewToShow} areas have too few to show.`;
    for (const id of rankings.mostVisibleVolunteers) obs.push({ text: `${byId[id].name} has ${plural(byId[id].availableVolunteers, 'volunteer')} available.`, areaIds: [id] });
    const top = rankings.mostVisibleVolunteers[0];
    if (top) recs.push({ text: `Volunteers are most available in ${byId[top].name}: a good place for your next group activity.`, areaIds: [top] });
  } else {
    const { shortage, capacity } = t.areasByLabel;
    summary = `Indicative only: ${shortage} areas show a potential volunteer shortage and ${capacity} show potential spare capacity.`;
    for (const a of areas.filter((x) => x.indicativeLabel === 'shortage').slice(0, 3)) {
      const vols = a.volunteersTooFewToShow ? 'too few volunteers to show' : plural(a.availableVolunteers, 'volunteer');
      obs.push({ text: `${a.name}: ${plural(a.openRequests, 'open request')}, ${vols}.`, areaIds: [a.areaId] });
      recs.push({ text: `Consider inviting volunteers from nearby areas to activities in ${a.name}.`, areaIds: [a.areaId] });
    }
  }
  if (!recs.length) recs.push({ text: 'Nothing stands out right now. Check again after the next update.', areaIds: [] });
  return {
    summary, observations: obs, recommendations: recs.slice(0, 3),
    limitations: [
      'Volunteer numbers count only people who chose to be counted, and small groups are hidden.',
      input.historicalComparisonAvailable ? 'Weekly comparisons use the snapshot from exactly a week ago.' : 'There is no snapshot from a week ago, so nothing is said about change over time.',
    ],
  };
}
