const WINDOW_MS = 30 * 24 * 3600 * 1000;
const WEIGHTS = { no_show: 1, late_cancel: 0.5 };

/**
 * Weighted reliability score over the last 30 days (TRUST_AND_SAFETY §6). Private (S12).
 * @param {{ type: 'no_show'|'late_cancel', at: Date }[]} events
 */
export function reliabilityWeight(events = [], now) {
  return events
    .filter((e) => now.getTime() - e.at.getTime() <= WINDOW_MS)
    .reduce((sum, e) => sum + (WEIGHTS[e.type] ?? 0), 0);
}

/**
 * Claim limit for a weight. ≥ 2 → max 1 active claim; ≥ 3 → paused.
 * shortcut: "paused" lasts while the 30-day weight stays ≥ 3, not an exact 7-day pause; track pausedUntil if NGOs ask.
 */
export function claimLimit(weight) {
  return { paused: weight >= 3, maxActive: weight >= 2 ? 1 : Infinity };
}
