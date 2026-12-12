import { describe, it, expect } from 'vitest';
import { allocate, windowFor, slotsOf, validateStaffing, rescheduleClaims } from './staffing.js';

const at = (hm) => new Date(`2026-12-12T${hm}:00+05:30`);
const full = { slots: 5, startAt: at('10:00'), endAt: at('12:00') };
const shifts = { ...full, staffing: { mode: 'shifts', perSlot: 5 } };
const app = (seq, from = '10:00', to = '12:00', status = 'waitlisted') => ({ id: `c${seq}`, seq, status, startAt: at(from), endAt: at(to) });
const run = (post, claims) => allocate(post, claims);

describe('allocate (FIFO, hard per-hour cap)', () => {
  it('1+2: capacity 5 → first 5 allocated in FIFO order, the 6th waitlisted', () => {
    const r = run(full, [6, 2, 4, 1, 3, 5].map((s) => app(s)));
    expect(r.promote).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
    expect(r.waitlist).toEqual(['c6']);
    expect(r).toMatchObject({ allocated: 5, gaps: [] });
  });
  it('never exceeds the cap, even with existing allocations', () => {
    const r = run(full, [app(1, '10:00', '12:00', 'booked'), ...[2, 3, 4, 5, 6, 7].map((s) => app(s))]);
    expect(r.allocated).toBe(5);
    expect(r.promote).toEqual(['c2', 'c3', 'c4', 'c5']);
  });
  it('6: availability that covers no slot never allocates; shortfall is reported', () => {
    expect(windowFor(shifts, at('10:30'), at('11:20'))).toBeNull();
    const r = run(shifts, [app(1, '10:00', '11:00'), app(2, '10:00', '11:00')]);
    expect(r.gaps.map((g) => [g.startAt.toISOString(), g.short])).toEqual([[at('10:00').toISOString(), 3], [at('11:00').toISOString(), 5]]);
  });
  it('D-021: 4 needed for 4 hours, 10 apply; the 4th can stay 2 hours → the first waitlisted gets the other 2', () => {
    const post = { slots: 4, startAt: at('10:00'), endAt: at('14:00'), staffing: { mode: 'shifts', perSlot: 4 } };
    const claims = [1, 2, 3, 5, 6, 7, 8, 9, 10].map((s) => app(s, '10:00', '14:00')).concat(app(4, '10:00', '12:00'));
    const r = run(post, claims);
    expect(r.promote).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
    expect(r.windows.c4).toEqual({ startAt: at('10:00'), endAt: at('12:00') });
    expect(r.windows.c5).toEqual({ startAt: at('12:00'), endAt: at('14:00') }); // only the uncovered hours
    expect(r.waitlist).toEqual(['c6', 'c7', 'c8', 'c9', 'c10']); // FIFO
    expect(r.coverage.every((s) => s.assigned === 4)).toBe(true); // never more than 4 in any hour
    expect(r.gaps).toEqual([]);
  });
  it('a gap nobody on the waitlist can cover stays reported', () => {
    const claims = [app(1), app(2), app(3), app(4), app(5, '10:00', '11:00'), app(6, '10:00', '11:00')];
    const r = run(shifts, claims);
    expect(r.promote).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
    expect(r.gaps).toHaveLength(1);
    expect(r.gaps[0]).toMatchObject({ startAt: at('11:00'), assigned: 4, short: 1 });
  });
  it('a waitlisted volunteer whose short hours are split gets the first run; the next in line takes the rest', () => {
    const post = { slots: 1, startAt: at('10:00'), endAt: at('13:00'), staffing: { mode: 'shifts', perSlot: 1 } };
    const r = run(post, [app(1, '11:00', '12:00', 'booked'), app(2, '10:00', '13:00'), app(3, '10:00', '13:00')]);
    expect(r.windows).toEqual({ c2: { startAt: at('10:00'), endAt: at('11:00') }, c3: { startAt: at('12:00'), endAt: at('13:00') } });
  });
  it('9: an allocated volunteer cancels → the earliest waitlisted volunteer who fills the gap is promoted', () => {
    const claims = [...[1, 2, 3, 4].map((s) => app(s, '10:00', '12:00', 'booked')), app(5, '10:00', '12:00', 'cancelled'), app(7), app(6)];
    expect(run(full, claims).promote).toEqual(['c6']);
  });
  it('shifts: a waitlisted volunteer who would only add to already-covered slots is not promoted', () => {
    const post = { ...shifts, slots: 3, staffing: { mode: 'shifts', perSlot: 1 } };
    const r = run(post, [app(1, '10:00', '11:00'), app(2, '10:00', '11:00'), app(3, '11:00', '12:00')]);
    expect(r.promote).toEqual(['c1', 'c3']);
    expect(r.waitlist).toEqual(['c2']);
  });
});

describe('slots and validation', () => {
  it('full = one slot; shifts = hour slots with a shorter last slot', () => {
    expect(slotsOf(full)).toHaveLength(1);
    expect(slotsOf({ ...shifts, endAt: at('12:30') }).map((s) => (s.endAt - s.startAt) / 60000)).toEqual([60, 60, 30]);
  });
  it('windowFor snaps availability to whole slots; full mode ignores availability', () => {
    expect(windowFor(shifts, at('09:00'), at('11:30'))).toEqual({ startAt: at('10:00'), endAt: at('11:00') });
    expect(windowFor(full, at('10:30'), at('11:00'))).toEqual({ startAt: at('10:00'), endAt: at('12:00') });
    expect(windowFor(shifts, at('11:00'), at('10:00'))).toBeNull(); // negative range
  });
  it('validateStaffing: perSlot must be 1…headcount', () => {
    expect(validateStaffing(undefined, 5)).toEqual([]);
    expect(validateStaffing({ mode: 'shifts', perSlot: 6 }, 5)).toEqual(['staffing']);
    expect(validateStaffing({ mode: 'shifts', perSlot: 0 }, 5)).toEqual(['staffing']);
    expect(validateStaffing({ mode: 'weird' }, 5)).toEqual(['staffing']);
  });
});

describe('rescheduleClaims', () => {
  const at = (hm) => new Date(`2026-12-12T${hm}:00+05:30`);
  const shifts = (s, e) => ({ startAt: at(s), endAt: at(e), slots: 6, staffing: { mode: 'shifts', perSlot: 3 } });
  const claim = (id, s, e) => ({ id, startAt: at(s), endAt: at(e) });

  it('full staffing: every claim gets the whole new activity', () => {
    const post = { startAt: at('07:00'), endAt: at('10:00'), slots: 5 };
    expect(rescheduleClaims(post, { ...post, startAt: at('08:00'), endAt: at('11:00') }, [claim('a', '07:00', '10:00')]))
      .toEqual([{ id: 'a', startAt: at('08:00'), endAt: at('11:00') }]);
  });
  it('shifts: windows move with the start and are clipped; a window that no longer fits is dropped', () => {
    const r = rescheduleClaims(shifts('10:00', '13:00'), shifts('11:00', '13:00'), [claim('a', '10:00', '11:00'), claim('b', '12:00', '13:00'), claim('c', '10:00', '12:00')]);
    expect(r).toEqual([
      { id: 'a', startAt: at('11:00'), endAt: at('12:00') },
      { id: 'b', startAt: at('13:00'), endAt: at('13:00'), drop: true },
      { id: 'c', startAt: at('11:00'), endAt: at('13:00') },
    ]);
  });
  it('shifts: extending only the end keeps windows, so waitlisted claims can fill the new hour', () => {
    expect(rescheduleClaims(shifts('10:00', '12:00'), shifts('10:00', '13:00'), [claim('a', '10:00', '12:00')]))
      .toEqual([{ id: 'a', startAt: at('10:00'), endAt: at('12:00') }]);
  });
  it('switching full → shifts gives everyone the whole activity', () => {
    const full = { startAt: at('10:00'), endAt: at('12:00'), slots: 6 };
    expect(rescheduleClaims(full, shifts('10:00', '12:00'), [claim('a', '10:00', '12:00')])[0]).toMatchObject({ startAt: at('10:00'), endAt: at('12:00') });
  });
});
