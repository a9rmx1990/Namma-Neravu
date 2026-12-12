import { describe, it, expect, vi } from 'vitest';
import { Timestamp, GeoPoint } from 'firebase/firestore';

vi.mock('../firebase.js', () => ({ db: {} }));
const { fromFirestore } = await import('./useFirestore.js');

describe('fromFirestore', () => {
  it('converts Timestamps to Dates at any depth and leaves other values alone', () => {
    const at = new Date('2026-12-12T10:00:00+05:30');
    const where = new GeoPoint(12.9, 77.6);
    const out = fromFirestore({ id: 'u1', data: () => ({
      createdAt: Timestamp.fromDate(at),
      availability: { optIn: true, windows: ['evening'], confirmedAt: Timestamp.fromDate(at) },
      reliability: { events: [{ kind: 'no_show', at: Timestamp.fromDate(at) }] },
      where, empty: null,
    }) });
    expect(out.createdAt).toEqual(at);
    expect(out.availability).toEqual({ optIn: true, windows: ['evening'], confirmedAt: at });
    expect(out.availability.confirmedAt.getTime()).toBe(at.getTime()); // Profile.jsx relies on this
    expect(out.reliability.events[0].at).toEqual(at);
    expect(out.where).toBe(where);
    expect(out).toMatchObject({ id: 'u1', empty: null });
  });
});
