import { istDayStart } from './notify.js';

const MIN = 60000;
const DAY = 86400000;

/**
 * Reminders due for booked claims (job runs every 30 min):
 * `eveningBefore` when now is 18:00–18:30 IST the day before start; `hourBefore` when start is 60–90 min away.
 * Kinds already in `claim.remindersSent` are skipped.
 * @returns {{ claim: object, kind: 'eveningBefore' | 'hourBefore' }[]}
 */
export function dueReminders(claims, now) {
  const today = istDayStart(now).getTime();
  const sinceDayStart = now.getTime() - today;
  const evening = sinceDayStart >= 18 * 60 * MIN && sinceDayStart < 18.5 * 60 * MIN;
  const due = [];
  for (const claim of claims) {
    if (claim.status !== 'booked') continue;
    const sent = claim.remindersSent ?? [];
    const toStart = claim.startAt.getTime() - now.getTime();
    if (evening && istDayStart(claim.startAt).getTime() === today + DAY && !sent.includes('eveningBefore')) due.push({ claim, kind: 'eveningBefore' });
    if (toStart >= 60 * MIN && toStart < 90 * MIN && !sent.includes('hourBefore')) due.push({ claim, kind: 'hourBefore' });
  }
  return due;
}

/** Checked-in claims whose activity has ended: auto check-out at `endAt`, so hours = planned time (S8). */
export const toAutoCheckout = (claims, now) => claims.filter((c) => c.status === 'checked_in' && c.endAt <= now);
