import { describe, it, expect } from 'vitest';
import { timeWindows } from './time.js';
import { formatWhen, formatDay } from './format.js';

describe('timeWindows', () => {
  it('Friday evening → Saturday morning is tomorrow 06:00–11:00 IST', () => {
    const w = timeWindows(new Date('2026-12-11T18:00:00+05:30'));
    expect(w.satMorning.start.toISOString()).toBe('2026-12-12T00:30:00.000Z');
    expect(w.satMorning.end.toISOString()).toBe('2026-12-12T05:30:00.000Z');
    expect(w.sunMorning.start.toISOString()).toBe('2026-12-13T00:30:00.000Z');
    expect(w.evening.start.toISOString()).toBe('2026-12-11T11:30:00.000Z');
  });
  it('Saturday 09:00 keeps today; Saturday noon rolls to next week', () => {
    expect(timeWindows(new Date('2026-12-12T09:00:00+05:30')).satMorning.start.toISOString()).toBe('2026-12-12T00:30:00.000Z');
    expect(timeWindows(new Date('2026-12-12T12:00:00+05:30')).satMorning.start.toISOString()).toBe('2026-12-19T00:30:00.000Z');
  });
  it('late night rolls the evening window to tomorrow', () => {
    expect(timeWindows(new Date('2026-12-11T22:00:00+05:30')).evening.start.toISOString()).toBe('2026-12-12T11:30:00.000Z');
  });
});

describe('format', () => {
  const s = new Date('2026-12-12T07:00:00+05:30');
  const e = new Date('2026-12-12T10:00:00+05:30');
  it('formats in IST with Western digits in both languages', () => {
    expect(formatWhen(s, e, 'en')).toMatch(/12.*7:00.*10:00/);
    expect(formatDay(s, 'kn')).toMatch(/12/);
  });
});
