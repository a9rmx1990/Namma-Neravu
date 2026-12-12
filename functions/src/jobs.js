import { db, snapData, audit, FieldValue } from './db.js';
import { notify } from './notify.js';
import { dueReminders, toAutoCheckout } from './lib/jobs.js';
import { aggregateNeeds, aggregateVolunteers, snapshotAreas, istDateKey, OPEN_REQUEST_STATUSES, SNAPSHOT_DAYS } from './lib/communityMap.js';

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
  let checkedOut = 0;
  for (const candidate of toAutoCheckout(snap.docs.map(snapData), now)) {
    // Re-read in a transaction: the volunteer may have checked out or the NGO confirmed since the query.
    checkedOut += await db.runTransaction(async (tx) => {
      const c = snapData(await tx.get(db.doc(`claims/${candidate.id}`)));
      if (!toAutoCheckout([c], now).length) return 0;
      tx.update(db.doc(`claims/${c.id}`), { status: 'checked_out', checkedOutAt: c.endAt });
      audit(tx, 'checked_out', { actorUid: 'system', subjectId: c.id, ngoId: c.ngoId, meta: { auto: true } }, now);
      return 1;
    });
  }
  return { checkedOut };
}

/** Write every area's doc in one batch (zeros included, so no stale count survives a re-run). */
async function writeAreas(col, byArea, now) {
  const batch = db.batch();
  for (const [areaId, data] of Object.entries(byArea)) batch.set(db.doc(`${col}/${areaId}`), { areaId, ...data, updatedAt: now });
  await batch.commit();
  return byArea;
}
const refreshNeedMap = async (now) => writeAreas('needMap',
  aggregateNeeds((await db.collection('requests').where('status', 'in', OPEN_REQUEST_STATUSES).select('area', 'category', 'status').get()).docs.map((d) => d.data())), now);
const refreshVolunteerMap = async (now) => writeAreas('volunteerMap',
  aggregateVolunteers((await db.collection('users').where('availability.optIn', '==', true).select('role', 'homeArea', 'availability').get()).docs.map(snapData), now), now);

/** Scheduled every 30 min: open requests per area and category into needMap (D-030). */
export async function aggregateNeedMap(now) {
  const byArea = await refreshNeedMap(now);
  return { areas: Object.keys(byArea).length, openRequests: Object.values(byArea).reduce((s, a) => s + a.openRequests, 0) };
}

/** Scheduled every 30 min: opted-in volunteers per area into volunteerMap; small groups stored without a number (D-030). */
export async function aggregateVolunteerMap(now) {
  const byArea = await refreshVolunteerMap(now);
  return { areas: Object.keys(byArea).length, suppressed: Object.values(byArea).filter((a) => a.suppressed).length };
}

/** Scheduled daily: fresh aggregates → communityMapSnapshots/{IST day} (totals only); drops snapshots older than 90 days. */
export async function snapshotCommunityMap(now) {
  const day = istDateKey(now);
  const areas = snapshotAreas(await refreshNeedMap(now), await refreshVolunteerMap(now));
  await db.doc(`communityMapSnapshots/${day}`).set({ day, areas, createdAt: now });
  const old = await db.collection('communityMapSnapshots').where('day', '<', istDateKey(now, -SNAPSHOT_DAYS)).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  return { day, purged: old.size };
}
