import { describe, it, expect } from 'vitest';
import { buildSeed, daysToSaturday } from './seed-data.mjs';
import { findMatches } from '../src/lib/matching.js';
import { timeWindows } from '../src/lib/time.js';
import { AREAS } from '../functions/src/lib/areas.js';

const ist = (s) => new Date(`${s}+05:30`);
const vol = { skills: [], languages: ['en'], claimLimit: 3 };

describe('seed Saturday matches "I\'m free now" Saturday morning', () => {
  it('daysToSaturday: today only early on a Saturday, else the coming one', () => {
    expect(daysToSaturday(ist('2026-12-11T18:00:00'))).toBe(1); // Friday
    expect(daysToSaturday(ist('2026-12-12T02:53:00'))).toBe(0); // Saturday before 06:00
    expect(daysToSaturday(ist('2026-12-12T08:00:00'))).toBe(7); // Saturday, morning under way
    expect(daysToSaturday(ist('2026-12-13T09:00:00'))).toBe(6); // Sunday
  });
  it.each(['2026-12-11T18:00:00', '2026-12-12T02:53:00', '2026-12-12T04:20:00'])('seeded at 02:53 Sat or Fri evening, searched at %s: the demo clean-up is #1', (searchAt) => {
    const seededAt = searchAt.startsWith('2026-12-11') ? ist(searchAt) : ist('2026-12-12T02:53:00');
    const now = ist(searchAt);
    const posts = Object.entries(buildSeed(seededAt)).filter(([k]) => k.startsWith('posts/')).map(([k, v]) => ({ id: k.slice(6), ...v }));
    const w = timeWindows(now).satMorning;
    const { results } = findMatches(posts, { area: 'jayanagar', windowStart: w.start, windowEnd: w.end, skills: [] }, vol, [], AREAS, now);
    expect(results[0]?.post.id).toBe('post_demo_cleanup_seed');
    expect(posts.filter((p) => ['published', 'full'].includes(p.status)).every((p) => p.startAt > seededAt)).toBe(true); // no open activity in the past
  });
});
