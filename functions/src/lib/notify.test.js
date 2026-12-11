import { describe, it, expect } from 'vitest';
import { buildNotification, underDailyCap, istDayStart, isNewlyPublished, newPostTargets, DAILY_CAP } from './notify.js';

const NOW = new Date('2026-12-11T18:00:00+05:30');

describe('notifications', () => {
  it('buildNotification has kind, params, unread, createdAt', () => {
    expect(buildNotification('newPost', { postId: 'p1' }, NOW)).toEqual({ kind: 'newPost', params: { postId: 'p1' }, read: false, createdAt: NOW });
  });
  it('daily cap is 3', () => {
    expect(DAILY_CAP).toBe(3);
    expect(underDailyCap(2)).toBe(true);
    expect(underDailyCap(3)).toBe(false);
  });
  it('istDayStart is IST midnight, also just after midnight IST (UTC previous day)', () => {
    expect(istDayStart(NOW)).toEqual(new Date('2026-12-11T00:00:00+05:30'));
    expect(istDayStart(new Date('2026-12-12T00:10:00+05:30'))).toEqual(new Date('2026-12-12T00:00:00+05:30'));
  });
  it('isNewlyPublished: draft/new → published only; not reopen, not sample', () => {
    expect(isNewlyPublished(null, { status: 'published' })).toBe(true);
    expect(isNewlyPublished({ status: 'draft' }, { status: 'published' })).toBe(true);
    expect(isNewlyPublished({ status: 'full' }, { status: 'published' })).toBe(false);
    expect(isNewlyPublished({ status: 'published' }, { status: 'published' })).toBe(false);
    expect(isNewlyPublished(null, { status: 'draft' })).toBe(false);
    expect(isNewlyPublished(null, null)).toBe(false);
    expect(isNewlyPublished(null, { status: 'published', sample: true })).toBe(false);
  });
  it('newPostTargets: same cell or same/neighbour area, opted-in volunteers only, not the poster', () => {
    const post = { area: 'jayanagar', geohash: 'tdr1vabcd', createdBy: 'staff' };
    const users = [
      { id: 'a', role: 'volunteer', homeArea: 'jayanagar', notifyOptIn: true },
      { id: 'b', role: 'volunteer', homeArea: 'btm_layout', notifyOptIn: true },
      { id: 'c', role: 'volunteer', homeArea: 'whitefield', homeGeohash: 'tdr1v' },
      { id: 'd', role: 'volunteer', homeArea: 'whitefield', homeGeohash: 'tdr1y' },
      { id: 'e', role: 'volunteer', homeArea: 'jayanagar', notifyOptIn: false },
      { id: 'staff', role: 'ngo_staff', homeArea: 'jayanagar' },
    ];
    expect(newPostTargets(post, users).map((u) => u.id)).toEqual(['a', 'b', 'c']);
  });
});
