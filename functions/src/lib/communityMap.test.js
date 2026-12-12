import { describe, it, expect } from 'vitest';
import { aggregateNeeds, aggregateVolunteers, isAvailable, demandSupply, trend, snapshotAreas, areaRows, istDateKey, isStale, areaHeat } from './communityMap.js';
import { AREAS } from './areas.js';

const NOW = new Date('2026-12-12T10:00:00+05:30');
const DAY = 86400000;

describe('aggregateNeeds', () => {
  it('counts open statuses only, by area and category, for every area', () => {
    const out = aggregateNeeds([
      { area: 'jayanagar', category: 'cleanup', status: 'received' },
      { area: 'jayanagar', category: 'cleanup', status: 'posted' },
      { area: 'jayanagar', category: 'education', status: 'volunteers_found' },
      { area: 'jayanagar', category: 'cleanup', status: 'done' },
      { area: 'jayanagar', category: 'cleanup', status: 'closed' },
    ]);
    expect(Object.keys(out)).toEqual(Object.keys(AREAS));
    expect(out.jayanagar.openRequests).toBe(3);
    expect(out.jayanagar.byCategory).toMatchObject({ cleanup: 2, education: 1, health: 0 });
    expect(out.kengeri).toEqual({ openRequests: 0, byCategory: expect.objectContaining({ cleanup: 0 }) });
  });
  it('ignores unknown areas, categories and statuses; empty input gives zeros; same input, same output', () => {
    const input = [{ area: 'mars', category: 'cleanup', status: 'received' }, { area: 'jayanagar', category: 'x', status: 'received' }, { area: 'jayanagar', category: 'cleanup', status: 'odd' }, {}];
    expect(aggregateNeeds(input)).toEqual(aggregateNeeds([]));
    expect(Object.values(aggregateNeeds([])).every((a) => a.openRequests === 0)).toBe(true);
    expect(aggregateNeeds(input)).toEqual(aggregateNeeds(input));
  });
});

const vol = (homeArea, windows = ['satMorning'], daysAgo = 1, extra = {}) => ({
  role: 'volunteer', homeArea, availability: { optIn: true, windows, confirmedAt: new Date(NOW.getTime() - daysAgo * DAY) }, ...extra,
});

describe('isAvailable', () => {
  it('needs an explicit, recent opt-in from a volunteer with a known area', () => {
    expect(isAvailable(vol('jayanagar'), NOW)).toBe(true);
    expect(isAvailable(vol('jayanagar', [], 14), NOW)).toBe(true);
    expect(isAvailable(vol('jayanagar', [], 15), NOW)).toBe(false); // expired
    expect(isAvailable(vol('jayanagar', [], -1), NOW)).toBe(false); // confirmed in the future
    expect(isAvailable({ ...vol('jayanagar'), availability: { optIn: false, confirmedAt: NOW } }, NOW)).toBe(false);
    expect(isAvailable({ role: 'volunteer', homeArea: 'jayanagar' }, NOW)).toBe(false); // a profile alone never counts
    expect(isAvailable(vol('jayanagar', [], 1, { role: 'ngo_staff' }), NOW)).toBe(false);
    expect(isAvailable(vol('mars'), NOW)).toBe(false);
  });
});

describe('aggregateVolunteers: k = 3 suppression', () => {
  it('stores no number for 1–2 volunteers, and a plain 0 for none', () => {
    const out = aggregateVolunteers([vol('hsr_layout'), vol('hsr_layout')], NOW);
    expect(out.hsr_layout).toEqual({ suppressed: true, availableVolunteers: null, byWindow: null });
    expect(out.kengeri).toEqual({ suppressed: false, availableVolunteers: 0, byWindow: null });
  });
  it('shows the per-window breakdown only when every window is 0 or ≥ 3', () => {
    const four = [vol('jayanagar', ['satMorning', 'evening']), vol('jayanagar', ['satMorning', 'evening']), vol('jayanagar', ['satMorning', 'evening']), vol('jayanagar', ['satMorning'])];
    expect(aggregateVolunteers(four, NOW).jayanagar).toEqual({ suppressed: false, availableVolunteers: 4, byWindow: { evening: 3, satMorning: 4, sunMorning: 0 } });
    const three = [vol('koramangala', ['satMorning', 'evening']), vol('koramangala'), vol('koramangala')];
    expect(aggregateVolunteers(three, NOW).koramangala).toEqual({ suppressed: false, availableVolunteers: 3, byWindow: null }); // evening = 1
  });
  it('expired opt-ins drop out, and the output holds no ids or names', () => {
    const users = [vol('kengeri'), vol('kengeri'), vol('kengeri', ['satMorning'], 20, { uid: 'u3', displayName: 'X (Sample)' })];
    const out = aggregateVolunteers(users, NOW);
    expect(out.kengeri.suppressed).toBe(true);
    expect(JSON.stringify(out)).not.toMatch(/u3|Sample/);
  });
});

describe('demandSupply (indicative, D-030)', () => {
  it('labels from both counts; hidden volunteer counts are treated as few', () => {
    expect(demandSupply(0, { availableVolunteers: 0 })).toBeNull();
    expect(demandSupply(0, { availableVolunteers: 4 })).toBe('capacity');
    expect(demandSupply(4, { suppressed: true, availableVolunteers: null })).toBe('shortage');
    expect(demandSupply(1, { availableVolunteers: 0 })).toBe('shortage');
    expect(demandSupply(4, { availableVolunteers: 3 })).toBe('shortage');
    expect(demandSupply(2, { availableVolunteers: 3 })).toBe('balanced');
    expect(demandSupply(2, { availableVolunteers: 4 })).toBe('capacity');
    expect(demandSupply(2, undefined)).toBe('shortage');
  });
});

describe('trend, snapshots, rows', () => {
  it('trend needs two comparable numbers', () => {
    expect(trend(5, 3)).toEqual({ dir: 'up', delta: 2 });
    expect(trend(3, 5)).toEqual({ dir: 'down', delta: -2 });
    expect(trend(3, 3)).toEqual({ dir: 'same', delta: 0 });
    expect(trend(3, null)).toBeNull();
    expect(trend(null, 3)).toBeNull();
    expect(trend(3, undefined)).toBeNull();
  });
  it('snapshots keep totals only and keep hidden counts hidden', () => {
    const needs = aggregateNeeds([{ area: 'jayanagar', category: 'cleanup', status: 'received' }]);
    const vols = aggregateVolunteers([vol('jayanagar')], NOW);
    expect(snapshotAreas(needs, vols).jayanagar).toEqual({ openRequests: 1, availableVolunteers: null });
    expect(snapshotAreas(needs, vols).kengeri).toEqual({ openRequests: 0, availableVolunteers: 0 });
  });
  it('areaRows filters by category, labels, and shows trends only against a snapshot', () => {
    const needs = aggregateNeeds([{ area: 'jayanagar', category: 'cleanup', status: 'received' }, { area: 'jayanagar', category: 'education', status: 'received' }]);
    const vols = aggregateVolunteers([vol('jayanagar'), vol('jayanagar'), vol('jayanagar')], NOW);
    const week = { areas: { jayanagar: { openRequests: 1, availableVolunteers: 5 } } };
    const j = (rows) => rows.find((r) => r.id === 'jayanagar');
    expect(j(areaRows(needs, vols, 'all', week))).toMatchObject({ requests: 2, volunteers: 3, band: 'balanced', requestTrend: { dir: 'up', delta: 1 }, volunteerTrend: { dir: 'down', delta: -2 } });
    expect(j(areaRows(needs, vols, 'cleanup', week))).toMatchObject({ requests: 1, requestTrend: null }); // no category history
    expect(j(areaRows(needs, vols, 'all', null))).toMatchObject({ requestTrend: null, volunteerTrend: null });
    expect(j(areaRows(needs, null, 'all', null))).toMatchObject({ band: null, volunteers: null }); // volunteer data missing
    expect(j(areaRows({}, vols, 'all', null))).toMatchObject({ requests: null, band: null }); // need data missing
  });
  it('dates and staleness', () => {
    expect(istDateKey(new Date('2026-12-11T20:00:00Z'))).toBe('2026-12-12'); // 01:30 IST
    expect(istDateKey(NOW, -7)).toBe('2026-12-05');
    expect(isStale(new Date(NOW.getTime() - 59 * 60000), NOW)).toBe(false);
    expect(isStale(new Date(NOW.getTime() - 61 * 60000), NOW)).toBe(true);
    expect(isStale(undefined, NOW)).toBe(true);
  });
});

describe('areaHeat (D-032)', () => {
  const rows = [
    { id: 'koramangala', requests: 2, volunteers: 4 }, { id: 'hsr_layout', requests: 0, volunteers: 8 },
    { id: 'btm_layout', requests: 1, volunteers: null }, { id: 'indiranagar', requests: null, volunteers: 0 }, { id: 'mars', requests: 9, volunteers: 9 },
  ];
  it('covers every area with a count, weighted against the largest', () => {
    expect(areaHeat(rows, 'volunteers').map((h) => [h.id, h.weight])).toEqual([['koramangala', 0.5], ['hsr_layout', 1]]);
    expect(areaHeat(rows, 'requests').map((h) => [h.id, h.count, h.weight])).toEqual([['koramangala', 2, 1], ['btm_layout', 1, 0.5]]);
    expect(areaHeat(rows, 'volunteers')[0]).toMatchObject({ lat: AREAS.koramangala.lat, lng: AREAS.koramangala.lng });
  });
  it('hidden groups, zeros, unknown areas and empty data give no heat', () => {
    expect(areaHeat(rows, 'volunteers').some((h) => h.id === 'btm_layout')).toBe(false);
    expect(areaHeat([], 'requests')).toEqual([]);
  });
});
