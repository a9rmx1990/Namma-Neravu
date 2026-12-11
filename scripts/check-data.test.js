import { describe, it, expect } from 'vitest';
import { buildSeed } from './seed-data.mjs';
import { checkSeed } from './check-data.mjs';

describe('seed data', () => {
  const seed = buildSeed(new Date('2026-12-11T18:00:00+05:30'));
  it('passes all data checks', () => expect(checkSeed(seed)).toEqual([]));
  it('puts the demo clean-up on the next Saturday 07:00–10:00 IST', () => {
    const p = seed['posts/post_demo_cleanup_seed'];
    expect(p.startAt.toISOString()).toBe('2026-12-12T01:30:00.000Z');
    expect(p.endAt.toISOString()).toBe('2026-12-12T04:30:00.000Z');
  });
  it('catches a non-sample record and a home venue', () => {
    const bad = { ...seed, 'ngos/x': { name: 'Real NGO', status: 'verified' }, 'posts/y': { ...seed['posts/post_demo_cleanup_seed'], venueType: 'home' } };
    expect(checkSeed(bad)).toEqual(expect.arrayContaining(['ngos/x: sample must be true (S9)', 'posts/y: GROUP_ONLY']));
  });
});
