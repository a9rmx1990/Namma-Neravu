import { describe, it, expect } from 'vitest';
import { insightInput, checkInsight, mockInsight, INSIGHT_VIEWS } from './insights.js';
import { aggregateNeeds, aggregateVolunteers } from './communityMap.js';

const NOW = new Date('2026-12-12T10:00:00+05:30');
const needMap = aggregateNeeds([
  ...Array(4).fill({ area: 'jayanagar', category: 'cleanup', status: 'received' }),
  { area: 'koramangala', category: 'education', status: 'posted' },
]);
const volunteer = (uid, homeArea) => ({ id: uid, uid, displayName: `Name ${uid}`, role: 'volunteer', homeArea, availability: { optIn: true, windows: ['evening'], confirmedAt: NOW } });
const volunteerMap = aggregateVolunteers([
  ...['a', 'b', 'c', 'd', 'e'].map((u) => volunteer(u, 'whitefield')),
  volunteer('f', 'jayanagar'), // alone: suppressed
], NOW);
const weekAgo = { areas: { jayanagar: { openRequests: 2, availableVolunteers: null }, whitefield: { openRequests: 0, availableVolunteers: 3 } } };
const input = (view, history = null, category = 'all') => insightInput(needMap, volunteerMap, history, view, category);
const answer = (texts, more = {}) => ({ summary: texts[0], observations: texts.slice(1).map((text) => ({ text, areaIds: [] })), recommendations: [], limitations: [], ...more });

describe('insightInput', () => {
  it('holds area totals only: no uids, names of people or hidden counts', () => {
    const s = JSON.stringify(input('demand', weekAgo));
    for (const leak of ['"uid"', 'Name ', '"f"', 'displayName']) expect(s).not.toContain(leak);
    const jayanagar = input('demand').areas.find((a) => a.areaId === 'jayanagar');
    expect(jayanagar).toMatchObject({ openRequests: 4, volunteersTooFewToShow: true, indicativeLabel: 'shortage' });
    expect(jayanagar).not.toHaveProperty('availableVolunteers');
  });
  it('computes shares, rankings and totals in code', () => {
    const i = input('needs');
    expect(i.totals).toMatchObject({ areaCount: 12, openRequests: 5, areasWithOpenRequests: 2 });
    expect(i.totals.openRequestsByCategory).toMatchObject({ cleanup: 4, education: 1 });
    expect(i.areas.find((a) => a.areaId === 'jayanagar').shareOfOpenRequestsPct).toBe(80);
    expect(i.rankings.mostOpenRequests).toEqual(['jayanagar', 'koramangala']);
    expect(input('volunteers').totals).toMatchObject({ visibleVolunteers: 5, areasWithVisibleVolunteers: 1, areasTooFewToShow: 1 });
  });
  it('a category filter narrows the counts; history only with a week-old snapshot', () => {
    expect(input('needs', null, 'education').totals.openRequests).toBe(1);
    expect(input('needs').historicalComparisonAvailable).toBe(false);
    const withHistory = input('demand', weekAgo);
    expect(withHistory.historicalComparisonAvailable).toBe(true);
    expect(withHistory.areas.find((a) => a.areaId === 'jayanagar').openRequestsChangeSinceLastWeek).toBe(2);
    expect(withHistory.areas.find((a) => a.areaId === 'whitefield').volunteersChangeSinceLastWeek).toBe(2);
  });
});

describe('checkInsight', () => {
  const i = input('needs');
  it('accepts numbers taken from the input', () => {
    expect(checkInsight(answer(['5 open requests across 2 of 12 areas.', 'Jayanagar has 4 (80% of the total).']), i)).toBeNull();
  });
  it('rejects invented numbers, spelled-out numbers and other digit scripts', () => {
    expect(checkInsight(answer(['7 open requests.']), i)).toMatch(/number not in input: 7/);
    expect(checkInsight(answer(['Jayanagar has 4.5 requests.']), i)).toMatch(/not in input/);
    expect(checkInsight(answer(['Three areas need help.']), i)).toMatch(/word/);
    expect(checkInsight(answer(['೫ requests.']), i)).toMatch(/not in input/);
  });
  it('rejects trend words without history, allows them with it', () => {
    expect(checkInsight(answer(['Requests are rising in Jayanagar.']), i)).toMatch(/trend/);
    expect(checkInsight(answer(['Requests in Jayanagar increased by 2 since last week.']), input('needs', weekAgo))).toBeNull();
  });
  it('rejects a bad shape, unknown areas and too many items', () => {
    expect(checkInsight(null, i)).toMatch(/shape/);
    expect(checkInsight({ summary: 'ok' }, i)).toMatch(/shape/);
    expect(checkInsight(answer(['ok'], { recommendations: [{ text: 'Go', areaIds: ['mars'] }] }), i)).toMatch(/areaIds/);
    expect(checkInsight(answer(['ok', 'a', 'b', 'c', 'd', 'e', 'f']), i)).toMatch(/shape/);
  });
});

describe('mockInsight', () => {
  it('passes its own check in every view, with and without history', () => {
    for (const view of INSIGHT_VIEWS) for (const h of [null, weekAgo]) {
      const inp = input(view, h);
      expect(checkInsight(mockInsight(inp), inp)).toBeNull();
    }
    const empty = insightInput(aggregateNeeds([]), aggregateVolunteers([], NOW), null, 'demand', 'all');
    expect(checkInsight(mockInsight(empty), empty)).toBeNull();
  });
  it('is fixed for the same data and names the top area', () => {
    const m = mockInsight(input('needs'));
    expect(m).toEqual(mockInsight(input('needs')));
    expect(m.summary).toBe('5 open requests across 2 of 12 areas.');
    expect(m.observations[0]).toEqual({ text: 'Jayanagar has 4 open requests (80% of the total).', areaIds: ['jayanagar'] });
  });
});
