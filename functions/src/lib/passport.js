const HOUR_MILESTONES = [5, 25, 100];

/**
 * Compute a volunteer passport from claims (S8: confirmed only; S12: positives only).
 * @param {{ status: string, hours: number, area: string, type: string }[]} claims claims joined with post area/type
 */
export function computePassport(claims, now) {
  const confirmed = claims.filter((c) => c.status === 'confirmed');
  const confirmedHours = confirmed.reduce((s, c) => s + Math.min(c.hours ?? 0, 8), 0);
  const areas = [...new Set(confirmed.map((c) => c.area))].sort();
  const types = [...new Set(confirmed.map((c) => c.type))].sort();
  const badges = [
    ...areas.map((a) => `area:${a}`),
    ...types.map((t) => `type:${t}`),
    ...HOUR_MILESTONES.filter((m) => confirmedHours >= m).map((m) => `hours:${m}`),
  ];
  return { confirmedHours, activities: confirmed.length, areas, badges, updatedAt: now };
}
