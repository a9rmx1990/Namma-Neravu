import { describe, it, expect } from 'vitest';
import { dueReminders, toAutoCheckout } from './jobs.js';

const at = (iso) => new Date(`${iso}+05:30`);
const claim = (startIso, o = {}) => ({ id: startIso, status: 'booked', startAt: at(startIso), ...o });
const kinds = (claims, now) => dueReminders(claims, at(now)).map((d) => `${d.claim.id}:${d.kind}`);

describe('dueReminders', () => {
  const sat7 = claim('2026-12-12T07:00:00');
  it('evening before: 18:00 ≤ now < 18:30 IST on the previous day', () => {
    expect(kinds([sat7], '2026-12-11T18:00:00')).toEqual(['2026-12-12T07:00:00:eveningBefore']);
    expect(kinds([sat7], '2026-12-11T18:29:00')).toHaveLength(1);
    expect(kinds([sat7], '2026-12-11T17:59:00')).toEqual([]);
    expect(kinds([sat7], '2026-12-11T18:30:00')).toEqual([]);
    expect(kinds([claim('2026-12-13T07:00:00')], '2026-12-11T18:00:00')).toEqual([]); // two days away
  });
  it('hour before: 60 ≤ minutes to start < 90', () => {
    expect(kinds([sat7], '2026-12-12T06:00:00')).toEqual(['2026-12-12T07:00:00:hourBefore']);
    expect(kinds([sat7], '2026-12-12T05:31:00')).toHaveLength(1);
    expect(kinds([sat7], '2026-12-12T05:30:00')).toEqual([]);
    expect(kinds([sat7], '2026-12-12T06:01:00')).toEqual([]);
  });
  it('a 19:00 start the next day gets only the evening reminder in the 18:00 run', () => {
    expect(kinds([claim('2026-12-12T19:00:00')], '2026-12-11T18:00:00')).toEqual(['2026-12-12T19:00:00:eveningBefore']);
  });
  it('no duplicates: already-sent kinds and non-booked claims are skipped', () => {
    expect(kinds([{ ...sat7, remindersSent: ['eveningBefore'] }], '2026-12-11T18:00:00')).toEqual([]);
    expect(kinds([{ ...sat7, remindersSent: ['hourBefore'] }], '2026-12-12T06:00:00')).toEqual([]);
    expect(kinds([{ ...sat7, status: 'cancelled' }], '2026-12-12T06:00:00')).toEqual([]);
  });
});

describe('toAutoCheckout', () => {
  it('only checked_in claims whose end has passed', () => {
    const now = at('2026-12-12T10:00:00');
    const claims = [
      { id: 'ended', status: 'checked_in', endAt: at('2026-12-12T10:00:00') },
      { id: 'running', status: 'checked_in', endAt: at('2026-12-12T10:30:00') },
      { id: 'booked', status: 'booked', endAt: at('2026-12-12T09:00:00') },
      { id: 'out', status: 'checked_out', endAt: at('2026-12-12T09:00:00') },
    ];
    expect(toAutoCheckout(claims, now).map((c) => c.id)).toEqual(['ended']);
  });
});
