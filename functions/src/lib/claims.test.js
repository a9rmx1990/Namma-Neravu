import { describe, it, expect } from 'vitest';
import { assertCanClaim, cancelType, hoursFor } from './claims.js';

const now = new Date('2026-12-11T18:00:00+05:30');
const post = { id: 'p1', status: 'published', slots: 20, slotsTaken: 0, startAt: new Date('2026-12-12T07:00:00+05:30'), endAt: new Date('2026-12-12T10:00:00+05:30') };
const ok = (over = {}) => () => assertCanClaim({ post, activeClaims: [], weight: 0, now, ...over });

describe('assertCanClaim', () => {
  it('allows an open post', () => expect(ok()).not.toThrow());
  it('a full post still accepts applications (waitlist, D-019)', () => expect(ok({ post: { ...post, slotsTaken: 20, status: 'full' } })).not.toThrow());
  it('POST_NOT_OPEN for drafts and started posts', () => {
    expect(ok({ post: { ...post, status: 'draft' } })).toThrow('POST_NOT_OPEN');
    expect(ok({ now: new Date('2026-12-12T08:00:00+05:30') })).toThrow('POST_NOT_OPEN');
  });
  it('ALREADY_CLAIMED for a duplicate', () => expect(ok({ activeClaims: [{ postId: 'p1', startAt: post.startAt, endAt: post.endAt }] })).toThrow('ALREADY_CLAIMED'));
  it('TIME_CLASH with an overlapping claim', () => {
    const other = { postId: 'p2', startAt: new Date('2026-12-12T09:00:00+05:30'), endAt: new Date('2026-12-12T11:00:00+05:30') };
    expect(ok({ activeClaims: [other] })).toThrow('TIME_CLASH');
  });
  it('CLAIM_LIMIT at weight 2 with an active claim, and at 3 always', () => {
    const other = { postId: 'p2', startAt: new Date('2026-12-13T09:00:00+05:30'), endAt: new Date('2026-12-13T11:00:00+05:30') };
    expect(ok({ weight: 2, activeClaims: [other] })).toThrow('CLAIM_LIMIT');
    expect(ok({ weight: 2 })).not.toThrow();
    expect(ok({ weight: 3 })).toThrow('CLAIM_LIMIT');
  });
});

describe('cancelType', () => {
  it('free at ≥ 3 h, late under', () => {
    expect(cancelType(post.startAt, new Date('2026-12-12T04:00:00+05:30'))).toBe('free');
    expect(cancelType(post.startAt, new Date('2026-12-12T04:01:00+05:30'))).toBe('late');
  });
});

describe('hoursFor (S8)', () => {
  it('uses planned duration when no check-out', () => expect(hoursFor({}, post)).toBe(3));
  it('uses actual time when known', () => {
    expect(hoursFor({ checkedInAt: new Date('2026-12-12T07:10:00+05:30'), checkedOutAt: new Date('2026-12-12T09:10:00+05:30') }, post)).toBe(2);
  });
  it('falls back to planned duration when check-out is not after check-in', () => {
    const t = new Date('2026-12-12T07:00:00+05:30');
    expect(hoursFor({ checkedInAt: t, checkedOutAt: new Date(t.getTime() - 60000) }, post)).toBe(3);
  });
  it('caps at 8 hours', () => {
    expect(hoursFor({}, { startAt: new Date('2026-12-12T06:00:00+05:30'), endAt: new Date('2026-12-12T20:00:00+05:30') })).toBe(8);
  });
});
