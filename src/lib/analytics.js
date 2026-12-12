// Pure analytics for the admin site and NGO charts. Inputs are plain docs with Dates (fromFirestore); `now` is injected.
const IST = 5.5 * 3600000;
const DAY = 86400000;
const MAX_HOURS = 8; // S8: confirmed hours are capped at 8 per claim

/** Monday 00:00 IST of the week containing `d`. */
export function istWeekStart(d) {
  const day = Math.floor((d.getTime() + IST) / DAY);
  return new Date((day - ((day + 3) % 7)) * DAY - IST); // day 0 (1970-01-01) was a Thursday
}

const countBy = (items, key, value = () => 1) => {
  const m = {};
  for (const it of items) m[key(it)] = (m[key(it)] ?? 0) + value(it);
  return m;
};
const ranked = (m) => Object.entries(m).map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
const hoursOf = (c) => Math.min(c.hours ?? 0, MAX_HOURS);

/**
 * Platform (or one NGO's) numbers. Pass only one NGO's posts and claims for per-NGO charts.
 * Drafts and cancelled posts are not activities; applications = every claim ever made (booked, waitlisted or later).
 * @param {{ ngos?: object[], posts: object[], claims: object[], now: Date, weeks?: number }} input
 */
export function summarize({ ngos = [], posts, claims, now, weeks = 12 }) {
  const activities = posts.filter((p) => !['draft', 'cancelled'].includes(p.status));
  const confirmed = claims.filter((c) => c.status === 'confirmed');
  const first = istWeekStart(now).getTime() - (weeks - 1) * 7 * DAY;
  const weekly = Array.from({ length: weeks }, (_, i) => ({ week: new Date(first + i * 7 * DAY), applications: 0, confirmed: 0 }));
  const bump = (d, field) => {
    if (!d) return;
    const i = Math.floor((istWeekStart(d).getTime() - first) / (7 * DAY));
    if (i >= 0 && i < weeks) weekly[i][field] += 1;
  };
  for (const c of claims) bump(c.bookedAt, 'applications');
  for (const c of confirmed) bump(c.confirmedAt, 'confirmed');
  return {
    totals: {
      ngos: { pending: 0, verified: 0, rejected: 0, suspended: 0, ...countBy(ngos, (n) => n.status) },
      activities: activities.length,
      applications: claims.length,
      confirmed: confirmed.length,
      hours: Math.round(confirmed.reduce((s, c) => s + hoursOf(c), 0) * 10) / 10,
      volunteers: new Set(confirmed.map((c) => c.uid)).size,
    },
    byType: ranked(countBy(activities, (p) => p.type)),
    hoursByArea: ranked(countBy(confirmed, (c) => c.area, hoursOf)),
    weekly,
  };
}
