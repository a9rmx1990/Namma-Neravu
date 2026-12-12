import { describe, it, expect } from 'vitest';
import { istWeekStart, summarize } from './analytics.js';

const NOW = new Date('2026-12-11T18:00:00+05:30'); // Friday
const d = (s) => new Date(`${s}+05:30`);

describe('istWeekStart', () => {
  it('is Monday 00:00 IST', () => {
    expect(istWeekStart(NOW)).toEqual(d('2026-12-07T00:00:00'));
    expect(istWeekStart(d('2026-12-07T00:00:00'))).toEqual(d('2026-12-07T00:00:00'));
    expect(istWeekStart(d('2026-12-06T23:59:00'))).toEqual(d('2026-11-30T00:00:00')); // Sunday night belongs to the week before
    expect(istWeekStart(new Date('2026-12-06T19:00:00Z'))).toEqual(d('2026-12-07T00:00:00')); // Sunday UTC, Monday 00:30 IST
  });
});

describe('summarize', () => {
  const posts = [
    { type: 'cleanup_drive', status: 'published' }, { type: 'cleanup_drive', status: 'closed' },
    { type: 'blood_camp', status: 'full' }, { type: 'blood_camp', status: 'draft' }, { type: 'group_session', status: 'cancelled' },
  ];
  const claims = [
    { uid: 'a', status: 'confirmed', hours: 3, area: 'jayanagar', bookedAt: d('2026-12-01T10:00:00'), confirmedAt: d('2026-12-07T10:00:00') },
    { uid: 'a', status: 'confirmed', hours: 12, area: 'kengeri', bookedAt: d('2026-12-08T10:00:00'), confirmedAt: d('2026-12-09T10:00:00') },
    { uid: 'b', status: 'booked', area: 'jayanagar', bookedAt: d('2026-12-10T10:00:00') },
    { uid: 'c', status: 'no_show', area: 'jayanagar', bookedAt: d('2025-01-01T10:00:00') }, // outside the 12 weeks
  ];
  const s = summarize({ ngos: [{ status: 'verified' }, { status: 'pending' }, { status: 'verified' }], posts, claims, now: NOW });

  it('totals: drafts/cancelled are not activities; hours capped at 8 (S8); distinct confirmed volunteers', () => {
    expect(s.totals).toEqual({ ngos: { pending: 1, verified: 2, rejected: 0, suspended: 0 }, activities: 3, applications: 4, confirmed: 2, hours: 11, volunteers: 1 });
  });
  it('posts by type and hours by area, largest first', () => {
    expect(s.byType).toEqual([{ key: 'cleanup_drive', value: 2 }, { key: 'blood_camp', value: 1 }]);
    expect(s.hoursByArea).toEqual([{ key: 'kengeri', value: 8 }, { key: 'jayanagar', value: 3 }]);
  });
  it('weekly: 12 IST weeks ending this week; applications by bookedAt, confirmed by confirmedAt', () => {
    expect(s.weekly).toHaveLength(12);
    expect(s.weekly[11]).toEqual({ week: d('2026-12-07T00:00:00'), applications: 2, confirmed: 2 });
    expect(s.weekly[10]).toEqual({ week: d('2026-11-30T00:00:00'), applications: 1, confirmed: 0 });
    expect(s.weekly.reduce((n, w) => n + w.applications, 0)).toBe(3);
  });
  it('empty input', () => {
    const e = summarize({ posts: [], claims: [], now: NOW });
    expect(e.totals.hours).toBe(0);
    expect(e.byType).toEqual([]);
    expect(e.weekly.every((w) => w.applications === 0)).toBe(true);
  });
});
