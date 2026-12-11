import { AppError } from './errors.js';
import { claimLimit } from './reliability.js';
import { MAX_HOURS_PER_CLAIM } from './validation.js';

export const ACTIVE_CLAIM = ['booked', 'checked_in', 'checked_out'];
const FREE_CANCEL_MS = 3 * 3600 * 1000;

const overlaps = (a, b) => a.startAt < b.endAt && b.startAt < a.endAt;

/**
 * Decide whether a volunteer may claim a slot. Throws the first failing app code.
 * @param {{ post: object, activeClaims: { postId: string, startAt: Date, endAt: Date }[], weight: number, now: Date }} args
 */
export function assertCanClaim({ post, activeClaims, weight, now }) {
  if (post.status === 'full' || (post.status === 'published' && post.slotsTaken >= post.slots)) throw new AppError('POST_FULL');
  if (post.status !== 'published' || post.startAt <= now) throw new AppError('POST_NOT_OPEN');
  if (activeClaims.some((c) => c.postId === post.id)) throw new AppError('ALREADY_CLAIMED');
  const limit = claimLimit(weight);
  if (limit.paused || activeClaims.length >= limit.maxActive) throw new AppError('CLAIM_LIMIT');
  if (activeClaims.some((c) => overlaps(c, post))) throw new AppError('TIME_CLASH');
}

/** `free` if cancelled ≥ 3 h before start, else `late`. */
export function cancelType(startAt, now) {
  return startAt.getTime() - now.getTime() >= FREE_CANCEL_MS ? 'free' : 'late';
}

/**
 * Confirmed hours for a claim (S8): actual check-in→out time if known, else planned duration; capped at 8.
 * @returns {number} hours rounded to 0.5
 */
export function hoursFor({ checkedInAt, checkedOutAt }, { startAt, endAt }) {
  const ms = checkedInAt && checkedOutAt ? checkedOutAt - checkedInAt : endAt - startAt;
  return Math.min(Math.round((ms / 3600000) * 2) / 2, MAX_HOURS_PER_CLAIM);
}
