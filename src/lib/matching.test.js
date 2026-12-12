import { describe, it, expect } from 'vitest';
import { scoreActivities, findMatches, nearbyPosts, matchesFilters, matchesQuery } from './matching.js';
import { buildSeed } from '../../scripts/seed-data.mjs';
import { AREAS } from '../../functions/src/lib/areas.js';
import { claimLimit } from '../../functions/src/lib/reliability.js';

// MATCHING §6 golden setup.
const now = new Date('2026-12-11T18:00:00+05:30');
const prefs = { area: 'jayanagar', windowStart: new Date('2026-12-12T06:00:00+05:30'), windowEnd: new Date('2026-12-12T11:00:00+05:30') };
const volunteer = { skills: ['cleanup', 'teaching'], languages: ['en', 'kn'], claimLimit: claimLimit(0) };
const seed = buildSeed(now);
const seedPosts = Object.entries(seed).filter(([p]) => /^posts\/[^/]+$/.test(p)).map(([p, d]) => ({ id: p.split('/')[1], ...d }));
const demo = { ...seed['posts/post_demo_cleanup_seed'], id: 'post_demo_cleanup' };
const posts = [demo, ...seedPosts.filter((p) => p.id !== 'post_demo_cleanup_seed')];
const ids = (r) => r.map((x) => x.post.id);

describe('scoreActivities golden tests', () => {
  it('G1: demo clean-up ranks #1 with "Same area" and "Fits your time"', () => {
    const [top] = scoreActivities(posts, prefs, volunteer, [], AREAS, now);
    expect(top.post.id).toBe('post_demo_cleanup');
    expect(top.reasons.slice(0, 2).map((r) => r.key)).toEqual(['match.reason.sameArea', 'match.reason.fitsTime']);
  });
  it('G2: full posts are excluded', () => {
    const full = [{ ...demo, slotsTaken: demo.slots }, ...posts.slice(1)];
    expect(ids(scoreActivities(full, prefs, volunteer, [], AREAS, now))).not.toContain('post_demo_cleanup');
  });
  it('G3: a clashing active claim excludes the post', () => {
    const clash = [{ postId: 'elsewhere', startAt: new Date('2026-12-12T07:00:00+05:30'), endAt: new Date('2026-12-12T09:00:00+05:30') }];
    expect(ids(scoreActivities(posts, prefs, volunteer, clash, AREAS, now))).not.toContain('post_demo_cleanup');
  });
  it('G4: over the claim limit → empty + CLAIM_LIMIT', () => {
    const r = findMatches(posts, prefs, { ...volunteer, claimLimit: claimLimit(3) }, [], AREAS, now);
    expect(r).toMatchObject({ results: [], error: 'CLAIM_LIMIT' });
  });
  it('G5: deterministic under 100 shuffles', () => {
    const expected = JSON.stringify(scoreActivities(posts, prefs, volunteer, [], AREAS, now));
    let seedN = 7;
    const rand = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 100; i++) {
      const shuffled = [...posts].sort(() => rand() - 0.5);
      expect(JSON.stringify(scoreActivities(shuffled, prefs, volunteer, [], AREAS, now))).toBe(expected);
    }
  });
  it('G6: a post starting in 10 minutes is excluded', () => {
    const soon = { ...demo, id: 'soon', startAt: new Date(now.getTime() + 10 * 60000), endAt: new Date(now.getTime() + 3 * 3600000) };
    const r = scoreActivities([soon], { ...prefs, windowStart: now, windowEnd: new Date(now.getTime() + 4 * 3600000) }, volunteer, [], AREAS, now);
    expect(r).toEqual([]);
  });
  it('G7 (D-016): only the chosen area — neighbouring and distant areas never show', () => {
    const near = { ...demo, id: 'near', area: 'basavanagudi' };
    const far = { ...demo, id: 'far', area: 'indiranagar' };
    expect(findMatches([near, far], prefs, volunteer, [], AREAS, now)).toEqual({ results: [], error: null });
    expect(ids(findMatches([near, far, demo], prefs, volunteer, [], AREAS, now).results)).toEqual(['post_demo_cleanup']);
  });
  it('returns at most 3 results', () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ ...demo, id: `p${i}` }));
    expect(scoreActivities(many, prefs, volunteer, [], AREAS, now)).toHaveLength(3);
  });
});

describe('nearbyPosts', () => {
  it('lists only posts in the chosen area, soonest first, and filters by type', () => {
    const { list } = nearbyPosts(posts, 'jayanagar', now);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((x) => x.post.area === 'jayanagar')).toBe(true);
    expect(list.map((x) => x.post.id)).toContain('post_demo_cleanup');
    expect(list.map((x) => x.post.startAt)).toEqual([...list.map((x) => x.post.startAt)].sort((a, b) => a - b));
    expect(nearbyPosts(posts, 'jayanagar', now, { type: 'blood_camp' }).list.every((x) => x.post.type === 'blood_camp')).toBe(true);
  });
  it('does not widen to other areas when the chosen area has nothing', () => {
    expect(nearbyPosts(posts.filter((p) => p.area !== 'kengeri'), 'kengeri', now).list).toEqual([]);
  });
});

describe('Explore filters (date, time of day, length)', () => {
  const p = (start, end) => ({ type: 'cleanup_drive', startAt: new Date(`2026-12-12T${start}:00+05:30`), endAt: new Date(`2026-12-12T${end}:00+05:30`) });
  it('date matches the IST calendar day, even just after midnight IST', () => {
    expect(matchesFilters(p('07:00', '09:00'), { date: '2026-12-12' })).toBe(true);
    expect(matchesFilters(p('00:30', '02:00'), { date: '2026-12-12' })).toBe(true); // 19:00 UTC the day before
    expect(matchesFilters(p('07:00', '09:00'), { date: '2026-12-13' })).toBe(false);
  });
  it('time of day uses the IST start hour; edges go to the later bucket', () => {
    expect(matchesFilters(p('11:59', '13:00'), { timeOfDay: 'morning' })).toBe(true);
    expect(matchesFilters(p('12:00', '13:00'), { timeOfDay: 'afternoon' })).toBe(true);
    expect(matchesFilters(p('17:00', '19:00'), { timeOfDay: 'evening' })).toBe(true);
    expect(matchesFilters(p('17:00', '19:00'), { timeOfDay: 'afternoon' })).toBe(false);
  });
  it('length: up to 2 h, over 2 up to 4 h, over 4 h', () => {
    expect(matchesFilters(p('07:00', '09:00'), { length: 'short' })).toBe(true);
    expect(matchesFilters(p('07:00', '09:30'), { length: 'medium' })).toBe(true);
    expect(matchesFilters(p('07:00', '11:00'), { length: 'medium' })).toBe(true);
    expect(matchesFilters(p('07:00', '13:00'), { length: 'long' })).toBe(true);
    expect(matchesFilters(p('07:00', '09:00'), { length: 'long' })).toBe(false);
  });
  it('filters combine, and empty filters match everything', () => {
    expect(matchesFilters(p('07:00', '09:00'), {})).toBe(true);
    expect(matchesFilters(p('07:00', '09:00'), { date: '2026-12-12', timeOfDay: 'morning', length: 'short', type: 'cleanup_drive' })).toBe(true);
    expect(matchesFilters(p('07:00', '09:00'), { date: '2026-12-12', timeOfDay: 'evening' })).toBe(false);
  });
});

describe('search (matchesQuery)', () => {
  const areas = { jayanagar: { name: { en: 'Jayanagar', kn: 'ಜಯನಗರ' } } };
  const p = { title: { en: 'Lake shore plastic pick-up', kn: 'ಕೆರೆ ದಡದ ಪ್ಲಾಸ್ಟಿಕ್ ಸಂಗ್ರಹ' }, venueName: 'Lake shore path (Sample)', ngoName: 'Hasiru Haadi Trust (Sample)', area: 'jayanagar' };
  it('matches any field, case-insensitive, all words required, in any order', () => {
    expect(matchesQuery(p, 'PLASTIC')).toBe(true);
    expect(matchesQuery(p, 'hasiru lake')).toBe(true);
    expect(matchesQuery(p, 'lake blood')).toBe(false);
  });
  it('matches Kannada text and area names', () => {
    expect(matchesQuery(p, 'ಕೆರೆ')).toBe(true);
    expect(matchesQuery(p, 'jayanagar', areas)).toBe(true);
    expect(matchesQuery(p, 'ಜಯನಗರ', areas)).toBe(true);
  });
  it('an empty or blank query matches everything; missing fields are safe', () => {
    expect(matchesQuery(p, '   ')).toBe(true);
    expect(matchesQuery({}, 'lake')).toBe(false);
  });
  it('combines with the Explore filters', () => {
    expect(matchesFilters({ ...p, startAt: new Date('2026-12-13T06:30:00+05:30'), endAt: new Date('2026-12-13T08:30:00+05:30') }, { query: 'lake', timeOfDay: 'evening' })).toBe(false);
  });
});
