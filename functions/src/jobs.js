import { db, snapData, audit, FieldValue } from './db.js';
import { notify } from './notify.js';
import { dueReminders, toAutoCheckout } from './lib/jobs.js';

const HOUR = 3600000;

/** Scheduled every 30 min: evening-before and hour-before reminders for booked claims. */
export async function sendReminders(now) {
  const snap = await db.collection('claims').where('status', '==', 'booked')
    .where('startAt', '>', now).where('startAt', '<=', new Date(now.getTime() + 36 * HOUR)).get();
  const due = dueReminders(snap.docs.map(snapData), now);
  for (const { claim, kind } of due) {
    await notify(claim.uid, `reminder.${kind}`, { postId: claim.postId, type: claim.type, area: claim.area, title: claim.title, startAt: claim.startAt }, now);
    // Marked sent even if the daily cap dropped it, so it is never retried.
    await db.doc(`claims/${claim.id}`).update({ remindersSent: FieldValue.arrayUnion(kind) });
  }
  return { sent: due.length };
}

/** Scheduled every 15 min: check out volunteers still checked in after the activity ended (hours = planned time, S8). */
export async function autoCheckout(now) {
  const snap = await db.collection('claims').where('status', '==', 'checked_in').get();
  const claims = toAutoCheckout(snap.docs.map(snapData), now);
  const batch = db.batch();
  for (const c of claims) {
    batch.update(db.doc(`claims/${c.id}`), { status: 'checked_out', checkedOutAt: c.endAt });
    audit(batch, 'checked_out', { actorUid: 'system', subjectId: c.id, ngoId: c.ngoId, meta: { auto: true } }, now);
  }
  await batch.commit();
  return { checkedOut: claims.length };
}
