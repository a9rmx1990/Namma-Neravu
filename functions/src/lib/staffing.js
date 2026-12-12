// Smart volunteer allocation (D-019, D-021). Pure: callers pass the post and its claims read inside a transaction.
// Hard rule: no hour ever has more allocated volunteers than it needs (`perSlot`; `post.slots` for full staffing).

const HOUR = 3600000;
/** Claim statuses that hold one of the post's `slots` (an allocation). */
export const ALLOCATED = ['booked', 'checked_in', 'checked_out', 'confirmed'];

/** `full`: every volunteer covers the whole activity. `shifts`: hourly slots, each needing `perSlot` people. */
export function staffingOf(post) {
  const s = post.staffing ?? {};
  return s.mode === 'shifts' ? { mode: 'shifts', perSlot: s.perSlot } : { mode: 'full', perSlot: post.slots };
}

/** The activity's time slots: one slot (full), or hour slots with a shorter last one (shifts). */
export function slotsOf(post) {
  if (staffingOf(post).mode === 'full') return [{ startAt: post.startAt, endAt: post.endAt }];
  const out = [];
  for (let t = post.startAt.getTime(); t < post.endAt.getTime(); t += HOUR) {
    out.push({ startAt: new Date(t), endAt: new Date(Math.min(t + HOUR, post.endAt.getTime())) });
  }
  return out;
}

/**
 * The window a volunteer is allocated for: the whole activity (full), or the slots that fit
 * entirely inside their availability (shifts). Null when nothing fits.
 */
export function windowFor(post, availableFrom, availableTo) {
  if (staffingOf(post).mode === 'full' || !availableFrom || !availableTo) return { startAt: post.startAt, endAt: post.endAt };
  if (!(availableFrom < availableTo)) return null;
  const fit = slotsOf(post).filter((s) => s.startAt >= availableFrom && s.endAt <= availableTo);
  return fit.length ? { startAt: fit[0].startAt, endAt: fit.at(-1).endAt } : null;
}

const covers = (c, s) => c.startAt <= s.startAt && c.endAt >= s.endAt;

/** Per-slot coverage by allocated claims: `short` = people still needed in that slot. */
export function coverageOf(post, claims) {
  const { perSlot } = staffingOf(post);
  const allocated = claims.filter((c) => ALLOCATED.includes(c.status));
  return slotsOf(post).map((s) => {
    const assigned = allocated.filter((c) => covers(c, s)).length;
    return { ...s, assigned, needed: perSlot, short: Math.max(0, perSlot - assigned) };
  });
}

/** The first unbroken run of still-short slots inside claim `c`'s window, or null. */
function firstShortRun(coverage, c) {
  const i = coverage.findIndex((s) => s.short > 0 && covers(c, s));
  if (i < 0) return null;
  let j = i;
  while (j + 1 < coverage.length && coverage[j + 1].short > 0 && covers(c, coverage[j + 1])) j += 1;
  return { startAt: coverage[i].startAt, endAt: coverage[j].endAt };
}

/**
 * Dynamic FIFO allocation (D-021). Allocated claims keep their place and hours. Waitlisted claims are considered in
 * `seq` order; each is allocated only the first unbroken run of hours that are still short inside their availability
 * (e.g. the 4th volunteer can stay 2 of 4 hours → the earliest waitlisted volunteer who is free gets the other 2).
 * Hard cap: never more than `perSlot` people in any hour (`full` staffing: one slot needing `post.slots` people).
 * @param {object} post @param {{ id: string, seq: number, status: string, startAt: Date, endAt: Date }[]} claims
 * @returns {{ promote: string[], windows: Record<string, { startAt: Date, endAt: Date }>, waitlist: string[], coverage: object[], gaps: object[], allocated: number }}
 */
export function allocate(post, claims) {
  const live = claims.filter((c) => c.status === 'waitlisted' || ALLOCATED.includes(c.status)).map((c) => ({ ...c }));
  const promote = [];
  const windows = {};
  for (const c of live.filter((x) => x.status === 'waitlisted').sort((a, b) => a.seq - b.seq)) {
    const run = firstShortRun(coverageOf(post, live), c);
    if (!run) continue;
    Object.assign(c, { status: 'booked', ...run });
    promote.push(c.id);
    windows[c.id] = run;
  }
  const coverage = coverageOf(post, live);
  const gaps = coverage.filter((s) => s.short > 0);
  const waitlist = live.filter((c) => c.status === 'waitlisted').sort((a, b) => a.seq - b.seq).map((c) => c.id);
  return { promote, windows, waitlist, coverage, gaps, allocated: live.filter((c) => ALLOCATED.includes(c.status)).length };
}

/** True if any hour would have more allocated people than it needs (the hard cap). */
export const overCap = (post, claims) => coverageOf(post, claims).some((s) => s.assigned > s.needed);

/** Validate staffing input for a post; returns field codes. */
export function validateStaffing(staffing, slots) {
  if (staffing == null || staffing.mode === 'full') return [];
  if (staffing.mode !== 'shifts' || !Number.isInteger(staffing.perSlot) || staffing.perSlot < 1 || staffing.perSlot > slots) return ['staffing'];
  return [];
}

/**
 * New windows for a post's live claims after a schedule or staffing change. `full` (or a mode change): the whole
 * new activity. Same shift mode: each window moves with the start time and is clipped to the new activity, so
 * volunteers keep their relative slot. A window that no longer fits gets `drop: true` (released without penalty).
 * @returns {{ id: string, startAt: Date, endAt: Date, drop?: true }[]}
 */
export function rescheduleClaims(oldPost, newPost, claims) {
  const whole = staffingOf(newPost).mode === 'full' || staffingOf(oldPost).mode !== 'shifts';
  const delta = newPost.startAt - oldPost.startAt;
  return claims.map((c) => {
    if (whole) return { id: c.id, startAt: newPost.startAt, endAt: newPost.endAt };
    const startAt = new Date(Math.max(+c.startAt + delta, +newPost.startAt));
    const endAt = new Date(Math.min(+c.endAt + delta, +newPost.endAt));
    return startAt < endAt ? { id: c.id, startAt, endAt } : { id: c.id, startAt, endAt, drop: true };
  });
}
