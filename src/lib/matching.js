// Rule-based, deterministic matching (MATCHING.md, D-004). Pure: no clocks, no randomness.
import { distanceBetween } from 'geofire-common';

export const WEIGHTS = {
  sameArea: 3,
  neighbourArea: 1,
  fitsWindow: 2,
  skillMatch: 1,
  languageMatch: 1,
  fewSlotsLeft: 1,
  startsSoon: 1,
  distancePenalty: -1,
};
export const RADIUS_STEPS = [5, 10, 20];
export const ACTIVE_CLAIM = ['booked', 'checked_in', 'checked_out'];

const MIN = 60000;
const overlapMs = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/** Distance in km from an area centroid to a post. */
export function distanceKm(areas, areaId, post) {
  const a = areas[areaId];
  return a ? distanceBetween([a.lat, a.lng], [post.lat, post.lng]) : Infinity;
}

/**
 * Score posts for "I'm free now".
 * @param {object[]} posts @param {{ area: string, windowStart: Date, windowEnd: Date, skills?: string[], radiusKm?: number }} prefs
 * @param {{ skills?: string[], languages?: string[], claimLimit?: { paused: boolean, maxActive: number } }} volunteer
 * @param {{ postId: string, startAt: Date, endAt: Date }[]} activeClaims @param {object} areas @param {Date} now
 * @returns {{ post: object, score: number, reasons: { key: string, params?: object }[] }[]} max 3
 */
export function scoreActivities(posts, prefs, volunteer, activeClaims, areas, now) {
  const limit = volunteer.claimLimit ?? { paused: false, maxActive: Infinity };
  if (limit.paused || activeClaims.length >= limit.maxActive) return []; // H6
  const radius = prefs.radiusKm ?? RADIUS_STEPS[0];
  const w0 = prefs.windowStart.getTime();
  const w1 = prefs.windowEnd.getTime();
  const skills = prefs.skills?.length ? prefs.skills : (volunteer.skills ?? []);
  const langs = volunteer.languages ?? [];

  const scored = [];
  for (const post of posts) {
    const s = post.startAt.getTime();
    const e = post.endAt.getTime();
    const left = post.slots - post.slotsTaken;
    const dist = distanceKm(areas, prefs.area, post);
    if (post.status !== 'published' || left <= 0) continue; // H1
    if (s - now.getTime() < 30 * MIN) continue; // H2
    const fits = s >= w0 && e <= w1;
    if (e - s < 60 * MIN ? !fits : overlapMs(s, e, w0, w1) < 60 * MIN) continue; // H3
    if (dist > radius) continue; // H4
    if (activeClaims.some((c) => c.postId === post.id || (c.startAt < post.endAt && post.startAt < c.endAt))) continue; // H5

    const reasons = [];
    let score = 0;
    const add = (weight, key, params) => {
      score += weight;
      if (key) reasons.push({ key, params, weight });
    };
    if (post.area === prefs.area) add(WEIGHTS.sameArea, 'match.reason.sameArea');
    else if (areas[prefs.area]?.neighbours.includes(post.area)) add(WEIGHTS.neighbourArea, 'match.reason.nearby', { area: post.area });
    if (fits) add(WEIGHTS.fitsWindow, 'match.reason.fitsTime');
    const shared = (post.skills ?? []).filter((k) => skills.includes(k)).slice(0, 3);
    if (shared.length) add(WEIGHTS.skillMatch * shared.length, 'match.reason.skills', { skills: shared });
    const lang = (post.languages ?? []).filter((l) => langs.includes(l)).sort((a, b) => (a === 'en') - (b === 'en'))[0];
    if (lang) add(WEIGHTS.languageMatch, 'match.reason.language', { language: lang });
    if (left <= 3 || left <= post.slots * 0.2) add(WEIGHTS.fewSlotsLeft, 'match.reason.fewSlots', { count: left });
    if (s >= w0 && s - w0 <= 120 * MIN) add(WEIGHTS.startsSoon, 'match.reason.startsSoon', { time: post.startAt });
    if (dist > 5) add(WEIGHTS.distancePenalty * Math.floor((dist - 5) / 5));

    reasons.sort((a, b) => b.weight - a.weight);
    scored.push({ post, score, reasons: reasons.map(({ key, params }) => ({ key, params })), left, dist });
  }
  scored.sort((a, b) => b.score - a.score || a.post.startAt - b.post.startAt || a.left - b.left || a.dist - b.dist || (a.post.id < b.post.id ? -1 : 1));
  return scored.slice(0, 3).map(({ post, score, reasons }) => ({ post, score, reasons }));
}

/**
 * Widen the radius 5 → 10 → 20 km until something matches (MATCHING §2.4, G7).
 * @returns {{ results: ReturnType<typeof scoreActivities>, radiusKm: number, error: string|null }}
 */
export function findMatches(posts, prefs, volunteer, activeClaims, areas, now) {
  const limit = volunteer.claimLimit;
  if (limit && (limit.paused || activeClaims.length >= limit.maxActive)) return { results: [], radiusKm: RADIUS_STEPS[0], error: 'CLAIM_LIMIT' };
  for (const radiusKm of RADIUS_STEPS) {
    const results = scoreActivities(posts, { ...prefs, radiusKm }, volunteer, activeClaims, areas, now);
    if (results.length) return { results, radiusKm, error: null };
  }
  return { results: [], radiusKm: RADIUS_STEPS.at(-1), error: null };
}

/**
 * Feed: published posts near an area, soonest first, widening the radius if empty.
 * shortcut: filters all published posts client-side; switch to geofire geohashQueryBounds when posts exceed a few thousand.
 */
export function nearbyPosts(posts, areaId, areas, now, { type } = {}) {
  for (const radiusKm of RADIUS_STEPS) {
    const list = posts
      .filter((p) => ['published', 'full'].includes(p.status) && p.endAt > now && (!type || p.type === type))
      .map((p) => ({ post: p, dist: distanceKm(areas, areaId, p) }))
      .filter((x) => x.dist <= radiusKm)
      .sort((a, b) => a.post.startAt - b.post.startAt || a.dist - b.dist);
    if (list.length || radiusKm === RADIUS_STEPS.at(-1)) return { list, radiusKm };
  }
}
