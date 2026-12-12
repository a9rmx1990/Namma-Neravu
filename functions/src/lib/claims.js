import { AppError } from './errors.js';
import { claimLimit } from './reliability.js';
import { MAX_HOURS_PER_CLAIM } from './validation.js';

export const ACTIVE_CLAIM = ['booked', 'checked_in', 'checked_out'];
/** Claims that block a duplicate or overlapping application (waitlisted can be promoted at any time). */
export const HOLDING_CLAIM = [...ACTIVE_CLAIM, 'waitlisted'];
const FREE_CANCEL_MS = 3 * 3600 * 1000;

const overlaps = (a, b) => a.startAt < b.endAt && b.startAt < a.endAt;

/**
 * Decide whether a volunteer may apply. Throws the first failing app code. A full post still accepts
 * applications: they are waitlisted (D-019). `window` = the volunteer's allocated time (defaults to the post).
 * @param {{ post: object, window?: { startAt: Date, endAt: Date }, activeClaims: { postId: string, startAt: Date, endAt: Date }[], weight: number, now: Date }} args
 */
export function assertCanClaim({ post, window = post, activeClaims, weight, now }) {
  if (!['published', 'full'].includes(post.status) || post.startAt <= now) throw new AppError('POST_NOT_OPEN');
  if (activeClaims.some((c) => c.postId === post.id)) throw new AppError('ALREADY_CLAIMED');
  const limit = claimLimit(weight);
  if (limit.paused || activeClaims.length >= limit.maxActive) throw new AppError('CLAIM_LIMIT');
  if (activeClaims.some((c) => overlaps(c, window))) throw new AppError('TIME_CLASH');
}

/** `free` if cancelled ≥ 3 h before start, else `late`. */
export function cancelType(startAt, now) {
  return startAt.getTime() - now.getTime() >= FREE_CANCEL_MS ? 'free' : 'late';
}

/**
 * Confirmed hours for a claim (S8): actual check-in→out time if known and positive, else planned duration; capped at 8.
 * @returns {number} hours rounded to 0.5
 */
export function hoursFor({ checkedInAt, checkedOutAt }, { startAt, endAt }) {
  const ms = checkedInAt && checkedOutAt && checkedOutAt > checkedInAt ? checkedOutAt - checkedInAt : endAt - startAt;
  return Math.min(Math.round((ms / 3600000) * 2) / 2, MAX_HOURS_PER_CLAIM);
}
