import { describe, expect, it } from 'vitest';
import { offsetPoint } from '../src/geo.js';
import { RideStore } from '../src/rides.js';
import type { LngLat, Position } from '../src/types.js';

const start: LngLat = [77.5, 12.9];
const route: LngLat[] = [start, offsetPoint(start, 10_000, 0)];
const at = (seq: number, ts: number, eastM: number, northM = 0): Position => {
  const [lng, lat] = offsetPoint(start, eastM, northM);
  return { seq, ts, lng, lat };
};

function setup() {
  const s = new RideStore();
  s.create('r1', route);
  s.join('r1', 'u1', 'One', 'lead');
  return s;
}

describe('RideStore', () => {
  it('caps a ride at 30 riders', () => {
    const s = new RideStore();
    s.create('r', route);
    for (let i = 0; i < 30; i++) expect(s.join('r', `u${i}`, `U${i}`)).not.toBe('full');
    expect(s.join('r', 'u30', 'U30')).toBe('full');
  });

  it('rejects joining a missing ride', () => {
    expect(new RideStore().join('nope', 'u', 'U')).toBe('noride');
  });

  it('drops duplicates and old sequence numbers', () => {
    const s = setup();
    expect(s.applyPosition('r1', 'u1', at(1, 1000, 100), 1000)).toBe(true);
    expect(s.applyPosition('r1', 'u1', at(1, 1000, 100), 1100)).toBe(false);
    expect(s.applyPosition('r1', 'u1', at(0, 900, 90), 1200)).toBe(false);
  });

  it('keeps the live marker on the newest timestamp when points arrive late', () => {
    const s = setup();
    s.applyPosition('r1', 'u1', at(2, 20_000, 400), 20_000);
    // a queued older point arrives after, with a higher seq from a different path
    s.applyPosition('r1', 'u1', at(3, 10_000, 200), 21_000);
    expect(s.get('r1')!.members.get('u1')!.last!.ts).toBe(20_000);
  });

  it('rejects impossible jumps', () => {
    const s = setup();
    s.applyPosition('r1', 'u1', at(1, 0, 0), 0);
    expect(s.applyPosition('r1', 'u1', at(2, 1000, 5000), 1000)).toBe(false); // 5 km in 1 s
  });

  it('tracks progress along the route and off-route time', () => {
    const s = setup();
    s.applyPosition('r1', 'u1', at(1, 1000, 2000), 1000);
    const m = s.get('r1')!.members.get('u1')!;
    expect(m.distAlong).toBeGreaterThan(1990);
    expect(m.offRouteSince).toBeUndefined();
    s.applyPosition('r1', 'u1', at(2, 31_000, 2100, 500), 31_000);
    expect(m.offRouteSince).toBe(31_000);
    s.applyPosition('r1', 'u1', at(3, 61_000, 2200, 0), 61_000);
    expect(m.offRouteSince).toBeUndefined();
  });
});
