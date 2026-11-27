import { describe, expect, it } from 'vitest';
import { ageSec, boundsOf, formatAge, riderColor, toFeatureCollection } from '../src/riders';
import type { RiderState } from '../src/types';

const r = (over: Partial<RiderState> = {}): RiderState => ({
  userId: 'u',
  name: 'U',
  role: 'rider',
  pos: { seq: 1, ts: 0, lng: 77.5, lat: 12.9 },
  seenAt: 100_000,
  ...over,
});

describe('riders helpers', () => {
  it('formats age', () => {
    expect(formatAge(undefined)).toBe('no fix');
    expect(formatAge(2)).toBe('live');
    expect(formatAge(42)).toBe('42s ago');
    expect(formatAge(240)).toBe('4 min ago');
  });

  it('greys a rider after 30 seconds', () => {
    expect(riderColor(r(), 110_000)).toBe('#2b8a3e');
    expect(riderColor(r(), 140_000)).toBe('#868e96');
    expect(riderColor(r({ seenAt: undefined }), 110_000)).toBe('#868e96');
  });

  it('computes age and skips riders with no fix in the map data', () => {
    expect(ageSec(r(), 107_400)).toBe(7);
    const fc = toFeatureCollection([r(), r({ userId: 'v', pos: undefined })], 101_000);
    expect(fc.features).toHaveLength(1);
  });

  it('bounds around riders', () => {
    expect(boundsOf([])).toBeUndefined();
    const b = boundsOf([r(), r({ pos: { seq: 1, ts: 0, lng: 77.6, lat: 13.0 } })])!;
    expect(b[0]).toBeLessThan(77.5);
    expect(b[2]).toBeGreaterThan(77.6);
  });
});
