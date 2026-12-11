import { describe, it, expect } from 'vitest';
import { computePassport } from './passport.js';
import { reliabilityWeight, claimLimit } from './reliability.js';

const now = new Date('2026-12-11T18:00:00+05:30');

describe('computePassport', () => {
  it('counts confirmed claims only (S8) and earns area/type badges', () => {
    const p = computePassport([
      { status: 'confirmed', hours: 3, area: 'jayanagar', type: 'cleanup_drive' },
      { status: 'booked', hours: 0, area: 'koramangala', type: 'blood_camp' },
      { status: 'checked_in', area: 'koramangala', type: 'blood_camp' },
      { status: 'no_show', area: 'whitefield', type: 'group_session' },
    ], now);
    expect(p).toEqual({ confirmedHours: 3, activities: 1, areas: ['jayanagar'], badges: ['area:jayanagar', 'type:cleanup_drive'], updatedAt: now });
  });
  it('caps each claim at 8 hours and adds milestones', () => {
    const claims = Array.from({ length: 4 }, () => ({ status: 'confirmed', hours: 12, area: 'jayanagar', type: 'cleanup_drive' }));
    const p = computePassport(claims, now);
    expect(p.confirmedHours).toBe(32);
    expect(p.badges).toEqual(expect.arrayContaining(['hours:5', 'hours:25']));
  });
  it('has no negative fields (S12)', () => {
    expect(Object.keys(computePassport([], now))).toEqual(['confirmedHours', 'activities', 'areas', 'badges', 'updatedAt']);
  });
});

describe('reliability', () => {
  it('weights no-shows 1, late cancels 0.5, within 30 days', () => {
    const events = [
      { type: 'no_show', at: new Date('2026-12-01T00:00:00+05:30') },
      { type: 'late_cancel', at: new Date('2026-12-05T00:00:00+05:30') },
      { type: 'no_show', at: new Date('2026-10-01T00:00:00+05:30') },
    ];
    expect(reliabilityWeight(events, now)).toBe(1.5);
  });
  it('limits at 2 and pauses at 3', () => {
    expect(claimLimit(1.5)).toEqual({ paused: false, maxActive: Infinity });
    expect(claimLimit(2)).toEqual({ paused: false, maxActive: 1 });
    expect(claimLimit(3).paused).toBe(true);
  });
});
