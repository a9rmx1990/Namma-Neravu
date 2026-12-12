import { describe, it, expect } from 'vitest';
import { spreadPins, pinBounds } from './mapPins.js';

const at = (id, lat = 12.9352, lng = 77.6245) => ({ id, lat, lng });
const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));

describe('spreadPins', () => {
  it('a lone post keeps its point', () => {
    expect(spreadPins([at('a'), at('b', 13, 77.7)]).map((p) => [p.post.id, p.lat, p.lng])).toEqual([['a', 12.9352, 77.6245], ['b', 13, 77.7]]);
  });
  it('posts sharing a point get distinct spots at least 100 m apart, close to the point, stable by id', () => {
    const posts = Array.from({ length: 20 }, (_, i) => at(`p${String(i).padStart(2, '0')}`));
    const pins = spreadPins(posts);
    expect(pins).toHaveLength(20);
    for (let i = 0; i < pins.length; i += 1) for (let j = i + 1; j < pins.length; j += 1) expect(metres(pins[i], pins[j])).toBeGreaterThan(100);
    expect(Math.max(...pins.map((p) => metres(p, at('x'))))).toBeLessThan(700);
    expect(spreadPins([...posts].reverse())).toEqual(pins);
  });
  it('pinBounds covers every pin with a margin; none for no pins', () => {
    const pins = spreadPins([at('a'), at('b')]);
    const b = pinBounds(pins);
    for (const p of pins) expect(p.lat < b.north && p.lat > b.south && p.lng < b.east && p.lng > b.west).toBe(true);
    expect(pinBounds([])).toBeNull();
  });
});
