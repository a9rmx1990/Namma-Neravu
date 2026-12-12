// Community Intelligence Map (docs/MAPS_PLAN.md, D-030): area-level aggregates only. Pure: no Firebase, `now` passed in.
import { AREAS } from './areas.js';
import { REQUEST_CATEGORIES } from './validation.js';

export const OPEN_REQUEST_STATUSES = ['received', 'posted', 'volunteers_found'];
/** Recurring availability buckets a volunteer can opt into (same ids and labels as "I'm free now"). */
export const AVAILABILITY_WINDOWS = ['evening', 'satMorning', 'sunMorning'];
export const AVAILABILITY_DAYS = 14; // an opt-in counts this long after the volunteer last confirmed it
export const MIN_GROUP = 3; // smaller volunteer groups are never stored as numbers
export const SNAPSHOT_DAYS = 90;
export const STALE_AFTER_MIN = 60; // jobs run every 30 min: older than two runs is stale

const DAY = 86400000;
const IST = 5.5 * 3600000;

/** YYYY-MM-DD in IST for `now + days`: the snapshot id. */
export const istDateKey = (now, days = 0) => new Date(now.getTime() + IST + days * DAY).toISOString().slice(0, 10);

const zeroCategories = () => Object.fromEntries(REQUEST_CATEGORIES.map((c) => [c, 0]));

/**
 * Open requests per area and category, for every known area (zeros included, so stale counts are overwritten).
 * Unknown areas, categories and statuses are ignored.
 * @param {{ area?: string, category?: string, status?: string }[]} requests
 * @returns {Record<string, { openRequests: number, byCategory: Record<string, number> }>}
 */
export function aggregateNeeds(requests) {
  const out = Object.fromEntries(Object.keys(AREAS).map((id) => [id, { openRequests: 0, byCategory: zeroCategories() }]));
  for (const r of requests) {
    if (!out[r.area] || !OPEN_REQUEST_STATUSES.includes(r.status) || !REQUEST_CATEGORIES.includes(r.category)) continue;
    out[r.area].openRequests += 1;
    out[r.area].byCategory[r.category] += 1;
  }
  return out;
}

/**
 * A volunteer counts only with an explicit opt-in confirmed within AVAILABILITY_DAYS and a known home area.
 * @param {{ role?: string, homeArea?: string, availability?: { optIn?: boolean, confirmedAt?: Date|null } }} user
 * @param {Date} now
 */
export function isAvailable(user, now) {
  const a = user?.availability;
  const at = a?.confirmedAt instanceof Date ? a.confirmedAt : a?.confirmedAt?.toDate?.();
  return user?.role === 'volunteer' && a?.optIn === true && Boolean(AREAS[user.homeArea])
    && at instanceof Date && at <= now && now.getTime() - at.getTime() <= AVAILABILITY_DAYS * DAY;
}

/**
 * Opted-in volunteers per area. Below MIN_GROUP the area is `suppressed` and holds no number at all. The per-window
 * breakdown is kept only when every window is 0 or ≥ MIN_GROUP, so no small group can be worked out from the total.
 * @returns {Record<string, { suppressed: boolean, availableVolunteers: number|null, byWindow: Record<string, number>|null }>}
 */
export function aggregateVolunteers(users, now) {
  const counts = Object.fromEntries(Object.keys(AREAS).map((id) => [id, { total: 0, byWindow: Object.fromEntries(AVAILABILITY_WINDOWS.map((w) => [w, 0])) }]));
  for (const u of users) {
    if (!isAvailable(u, now)) continue;
    const c = counts[u.homeArea];
    c.total += 1;
    for (const w of new Set(u.availability.windows ?? [])) if (w in c.byWindow) c.byWindow[w] += 1;
  }
  return Object.fromEntries(Object.entries(counts).map(([id, c]) => {
    if (c.total < MIN_GROUP) return [id, { suppressed: c.total > 0, availableVolunteers: c.total > 0 ? null : 0, byWindow: null }];
    const safe = Object.values(c.byWindow).every((n) => n === 0 || n >= MIN_GROUP);
    return [id, { suppressed: false, availableVolunteers: c.total, byWindow: safe ? c.byWindow : null }];
  }));
}

/**
 * Indicative demand-vs-supply label for one area (D-030). Never a score: the page always shows both counts beside it.
 * @param {number} requests open requests
 * @param {{ suppressed?: boolean, availableVolunteers?: number|null }|undefined} vol
 * @returns {'shortage'|'balanced'|'capacity'|null} null when there is nothing to compare
 */
export function demandSupply(requests, vol) {
  const hidden = !vol || vol.suppressed;
  const v = hidden ? 0 : vol.availableVolunteers ?? 0;
  if (requests === 0) return v > 0 ? 'capacity' : null;
  if (hidden || v < requests) return 'shortage';
  return v >= 2 * requests ? 'capacity' : 'balanced';
}

/** Change against a comparable earlier value; null when either side is missing or hidden. */
export function trend(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  const delta = current - previous;
  return { dir: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same', delta };
}

/** Snapshot body: totals per area only (suppressed volunteer counts stay null). */
export function snapshotAreas(needs, volunteers) {
  return Object.fromEntries(Object.keys(AREAS).map((id) => [id, {
    openRequests: needs[id]?.openRequests ?? 0,
    availableVolunteers: volunteers?.[id]?.suppressed ? null : volunteers?.[id]?.availableVolunteers ?? null,
  }]));
}

/**
 * One row per area for the page: the count for the chosen category, volunteer state, label and weekly trends.
 * @param {Record<string, object>} needMap docs by area id @param {Record<string, object>|null} volunteerMap
 * @param {string} category 'all' or a request category @param {{ areas?: Record<string, object> }|null} weekAgo snapshot
 */
export function areaRows(needMap, volunteerMap, category, weekAgo) {
  return Object.keys(AREAS).map((id) => {
    const need = needMap[id];
    const requests = need ? (category === 'all' ? need.openRequests : need.byCategory?.[category] ?? 0) : null;
    const vol = volunteerMap?.[id] ?? null;
    const volunteers = vol && !vol.suppressed ? vol.availableVolunteers : null;
    const past = weekAgo?.areas?.[id];
    return {
      id, requests, byCategory: need?.byCategory ?? null, suppressed: Boolean(vol?.suppressed), volunteers, byWindow: vol?.byWindow ?? null,
      band: requests === null || !volunteerMap ? null : demandSupply(requests, vol ?? undefined),
      requestTrend: category === 'all' && past ? trend(requests, past.openRequests) : null,
      volunteerTrend: past ? trend(volunteers, past.availableVolunteers) : null,
    };
  });
}

/** True when the newest `updatedAt` is older than STALE_AFTER_MIN (or missing). */
export const isStale = (updatedAt, now) => !(updatedAt instanceof Date) || now.getTime() - updatedAt.getTime() > STALE_AFTER_MIN * 60000;

/**
 * City-wide heat for one measure (D-032): `requests` (open requests) or `volunteers` (opted-in, shown counts only).
 * Area totals at area centres: no person's position exists (S11). Hidden (suppressed), zero and unknown areas get no heat.
 * `weight` is 0–1 against the largest count on the map.
 * @param {{ id: string, requests: number|null, volunteers: number|null }[]} rows @param {'requests'|'volunteers'} key
 * @returns {{ id: string, lat: number, lng: number, count: number, weight: number }[]}
 */
export function areaHeat(rows, key) {
  const spots = rows.filter((r) => Object.hasOwn(AREAS, r.id) && r[key] > 0);
  const max = Math.max(...spots.map((r) => r[key]));
  return spots.map((r) => ({ id: r.id, lat: AREAS[r.id].lat, lng: AREAS[r.id].lng, count: r[key], weight: r[key] / max }));
}
