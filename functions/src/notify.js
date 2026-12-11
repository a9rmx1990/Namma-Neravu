import { db, requireUser, snapData } from './db.js';
import { buildNotification, underDailyCap, istDayStart, isNewlyPublished, newPostTargets } from './lib/notify.js';
import { AREAS } from './lib/areas.js';

/**
 * Write an in-app notification to `users/{uid}/notifications` unless the user already got the daily cap (SKILL A12).
 * Awaited one at a time so the cap sees earlier writes. Returns true if written.
 * shortcut: in-app only (AGENTS R7); add FCM push when a real project exists.
 */
export async function notify(uid, kind, params, now) {
  const col = db.collection(`users/${uid}/notifications`);
  const today = await col.where('createdAt', '>=', istDayStart(now)).count().get();
  if (!underDailyCap(today.data().count)) return false;
  await col.doc().set(buildNotification(kind, params, now));
  return true;
}

/** Callable: mark all of the caller's unread notifications as read (banner dismiss). */
export async function markNotificationsRead(_data, ctx) {
  await requireUser(ctx);
  const unread = await db.collection(`users/${ctx.uid}/notifications`).where('read', '==', false).get();
  const batch = db.batch();
  unread.forEach((d) => batch.update(d.ref, { read: true }));
  await batch.commit();
  return { marked: unread.size };
}

/**
 * Trigger handler for `posts/{id}` writes: when a post becomes published, tell nearby opted-in volunteers.
 * @param {object|null} before @param {object|null} after (with `id`) @param {Date} now
 */
export async function onPostPublished(before, after, now) {
  if (!isNewlyPublished(before, after)) return { notified: 0 };
  const areas = [after.area, ...(AREAS[after.area]?.neighbours ?? [])];
  const users = db.collection('users');
  const [byArea, byCell] = await Promise.all([
    users.where('homeArea', 'in', areas).get(),
    users.where('homeGeohash', '==', after.geohash.slice(0, 5)).get(),
  ]);
  const found = new Map([...byArea.docs, ...byCell.docs].map((d) => [d.id, snapData(d)]));
  const targets = newPostTargets(after, [...found.values()]);
  let notified = 0;
  for (const u of targets) {
    if (await notify(u.id, 'newPost', { postId: after.id, type: after.type, area: after.area, title: after.title }, now)) notified += 1;
  }
  return { notified };
}
