import { describe, it, expect } from 'vitest';
import { scoreActivities, findMatches, nearbyPosts } from './matching.js';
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
  it('G7: no posts within 5 km → widens to 10 km and says so', () => {
    const far = { ...demo, id: 'far', area: 'koramangala', lat: 12.995, lng: 77.6245 }; // ~8 km from Jayanagar
    expect(findMatches([far], prefs, volunteer, [], AREAS, now)).toMatchObject({ radiusKm: 10, results: [{ post: { id: 'far' } }] });
  });
  it('returns at most 3 results', () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ ...demo, id: `p${i}` }));
    expect(scoreActivities(many, prefs, volunteer, [], AREAS, now)).toHaveLength(3);
  });
});

describe('nearbyPosts', () => {
  it('lists published posts within 5 km, soonest first, and filters by type', () => {
    const { list, radiusKm } = nearbyPosts(posts, 'jayanagar', AREAS, now);
    expect(radiusKm).toBe(5);
    expect(list.map((x) => x.post.id)).toContain('post_demo_cleanup');
    expect(list.map((x) => x.post.id)).not.toContain('post_sample_lake');
    expect(nearbyPosts(posts, 'jayanagar', AREAS, now, { type: 'blood_camp' }).list.every((x) => x.post.type === 'blood_camp')).toBe(true);
  });
  it('widens when nothing is nearby', () => {
    expect(nearbyPosts(posts, 'kengeri', AREAS, now).radiusKm).toBeGreaterThan(5);
  });
});
