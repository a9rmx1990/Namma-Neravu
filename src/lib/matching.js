// Rule-based, deterministic matching (MATCHING.md, D-004). Pure: no clocks, no randomness.
// Volunteers see activities in their chosen area only (D-016): no radius, no neighbours.

export const WEIGHTS = {
  sameArea: 3,
  fitsWindow: 2,
  skillMatch: 1,
  languageMatch: 1,
  fewSlotsLeft: 1,
  startsSoon: 1,
};
export const ACTIVE_CLAIM = ['booked', 'checked_in', 'checked_out'];

const MIN = 60000;
const overlapMs = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/**
 * Score posts for "I'm free now".
 * @param {object[]} posts @param {{ area: string, windowStart: Date, windowEnd: Date, skills?: string[] }} prefs
 * @param {{ skills?: string[], languages?: string[], claimLimit?: { paused: boolean, maxActive: number } }} volunteer
 * @param {{ postId: string, startAt: Date, endAt: Date }[]} activeClaims @param {object} areas @param {Date} now
 * @returns {{ post: object, score: number, reasons: { key: string, params?: object }[] }[]} max 3
 */
export function scoreActivities(posts, prefs, volunteer, activeClaims, areas, now) {
  const limit = volunteer.claimLimit ?? { paused: false, maxActive: Infinity };
  if (limit.paused || activeClaims.length >= limit.maxActive) return []; // H6
  const w0 = prefs.windowStart.getTime();
  const w1 = prefs.windowEnd.getTime();
  const skills = prefs.skills?.length ? prefs.skills : (volunteer.skills ?? []);
  const langs = volunteer.languages ?? [];

  const scored = [];
  for (const post of posts) {
    const s = post.startAt.getTime();
    const e = post.endAt.getTime();
    const left = post.slots - post.slotsTaken;
    if (post.status !== 'published' || left <= 0) continue; // H1
    if (s - now.getTime() < 30 * MIN) continue; // H2
    const fits = s >= w0 && e <= w1;
    if (e - s < 60 * MIN ? !fits : overlapMs(s, e, w0, w1) < 60 * MIN) continue; // H3
    if (post.area !== prefs.area) continue; // H4: same area only (D-016)
    if (activeClaims.some((c) => c.postId === post.id || (c.startAt < post.endAt && post.startAt < c.endAt))) continue; // H5

    const reasons = [];
    let score = 0;
    const add = (weight, key, params) => {
      score += weight;
      if (key) reasons.push({ key, params, weight });
    };
    add(WEIGHTS.sameArea, 'match.reason.sameArea');
    if (fits) add(WEIGHTS.fitsWindow, 'match.reason.fitsTime');
    const shared = (post.skills ?? []).filter((k) => skills.includes(k)).slice(0, 3);
    if (shared.length) add(WEIGHTS.skillMatch * shared.length, 'match.reason.skills', { skills: shared });
    const lang = (post.languages ?? []).filter((l) => langs.includes(l)).sort((a, b) => (a === 'en') - (b === 'en'))[0];
    if (lang) add(WEIGHTS.languageMatch, 'match.reason.language', { language: lang });
    if (left <= 3 || left <= post.slots * 0.2) add(WEIGHTS.fewSlotsLeft, 'match.reason.fewSlots', { count: left });
    if (s >= w0 && s - w0 <= 120 * MIN) add(WEIGHTS.startsSoon, 'match.reason.startsSoon', { time: post.startAt });

    reasons.sort((a, b) => b.weight - a.weight);
    scored.push({ post, score, reasons: reasons.map(({ key, params }) => ({ key, params })), left });
  }
  scored.sort((a, b) => b.score - a.score || a.post.startAt - b.post.startAt || a.left - b.left || (a.post.id < b.post.id ? -1 : 1));
  return scored.slice(0, 3).map(({ post, score, reasons }) => ({ post, score, reasons }));
}

/**
 * "I'm free now": top 3 in the chosen area, or CLAIM_LIMIT.
 * @returns {{ results: ReturnType<typeof scoreActivities>, error: string|null }}
 */
export function findMatches(posts, prefs, volunteer, activeClaims, areas, now) {
  const limit = volunteer.claimLimit;
  if (limit && (limit.paused || activeClaims.length >= limit.maxActive)) return { results: [], error: 'CLAIM_LIMIT' };
  return { results: scoreActivities(posts, prefs, volunteer, activeClaims, areas, now), error: null };
}

const IST_MS = 5.5 * 3600000;
const istIso = (d) => new Date(d.getTime() + IST_MS).toISOString();
/** Explore time-of-day buckets by IST start hour: [from, to). */
export const TIMES_OF_DAY = { morning: [0, 12], afternoon: [12, 17], evening: [17, 24] };
/** Explore length buckets in hours: (min, max]. */
export const LENGTHS = { short: [0, 2], medium: [2, 4], long: [4, Infinity] };

/**
 * Text search: every word of `query` must appear (case-insensitive) in the title, description, venue, address,
 * NGO name or area name, in English or Kannada. An empty query matches everything.
 */
export function matchesQuery(p, query = '', areas = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const area = areas[p.area]?.name;
  const text = [p.title?.en, p.title?.kn, p.description?.en, p.description?.kn, p.venueName, p.address, p.ngoName, area?.en, area?.kn]
    .filter(Boolean).join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
}

/** True if a post passes the Explore filters; empty filters match everything. */
export function matchesFilters(p, { type, date, timeOfDay, length, query, areas } = {}) {
  const hour = Number(istIso(p.startAt).slice(11, 13));
  const hours = (p.endAt - p.startAt) / 3600000;
  return (!type || p.type === type)
    && matchesQuery(p, query, areas)
    && (!date || istIso(p.startAt).slice(0, 10) === date)
    && (!timeOfDay || (hour >= TIMES_OF_DAY[timeOfDay][0] && hour < TIMES_OF_DAY[timeOfDay][1]))
    && (!length || (hours > LENGTHS[length][0] && hours <= LENGTHS[length][1]));
}

/**
 * Feed: published posts in the chosen area, soonest first, narrowed by type, date (IST YYYY-MM-DD),
 * time of day and length.
 * shortcut: filters all published posts client-side; query by `area` in Firestore when posts exceed a few thousand.
 * @returns {{ list: { post: object }[] }}
 */
export function nearbyPosts(posts, areaId, now, filters = {}) {
  const list = posts
    .filter((p) => ['published', 'full'].includes(p.status) && p.area === areaId && p.endAt > now && matchesFilters(p, filters))
    .sort((a, b) => a.startAt - b.startAt)
    .map((post) => ({ post }));
  return { list };
}
