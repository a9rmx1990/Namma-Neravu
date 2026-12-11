import { AREAS } from './areas.js';

export const DAILY_CAP = 3; // SKILL A12: never more than 3 notifications per user per day
const IST_MS = 5.5 * 3600 * 1000;

/** Start of the IST calendar day containing `now`. */
export const istDayStart = (now) => new Date(Math.floor((now.getTime() + IST_MS) / 86400000) * 86400000 - IST_MS);

/** A notification doc. `params` hold ids, types and titles only, never contact details (S6). */
export const buildNotification = (kind, params, now) => ({ kind, params, read: false, createdAt: now });

/** True if a user who already got `sentToday` notifications today may get another. */
export const underDailyCap = (sentToday) => sentToday < DAILY_CAP;

/** A write turned a post into `published` (not a full → published reopen) and it isn't seed data. */
export const isNewlyPublished = (before, after) =>
  after?.status === 'published' && !['published', 'full'].includes(before?.status) && !after.sample;

/**
 * Volunteers to tell about a post: opted in, home cell = post cell (geohash 5) or home area = post area / a neighbour.
 * @param {{ area: string, geohash: string, createdBy?: string }} post @param {object[]} users
 */
export function newPostTargets(post, users) {
  const areas = [post.area, ...(AREAS[post.area]?.neighbours ?? [])];
  const cell = post.geohash?.slice(0, 5);
  return users.filter((u) => u.role === 'volunteer' && u.notifyOptIn !== false && u.id !== post.createdBy
    && ((cell && u.homeGeohash === cell) || areas.includes(u.homeArea)));
}
