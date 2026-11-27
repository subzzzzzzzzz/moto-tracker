import { describe, expect, it } from 'vitest';
import { cumulative, haversine, offsetPoint, snapToRoute } from '../src/geo.js';
import type { LngLat } from '../src/types.js';

// A straight 10 km route heading east at the equator-ish latitude.
const start: LngLat = [77.5, 12.9];
const route: LngLat[] = [start, offsetPoint(start, 5000, 0), offsetPoint(start, 10000, 0)];
const cum = cumulative(route);

describe('geo', () => {
  it('haversine is about right', () => {
    expect(haversine(start, offsetPoint(start, 1000, 0))).toBeGreaterThan(995);
    expect(haversine(start, offsetPoint(start, 1000, 0))).toBeLessThan(1005);
  });

  it('snaps a point on the route to its distance along', () => {
    const s = snapToRoute(route, cum, offsetPoint(start, 7500, 0));
    expect(s.distAlong).toBeGreaterThan(7480);
    expect(s.distAlong).toBeLessThan(7520);
    expect(s.offRouteM).toBeLessThan(5);
  });

  it('measures distance off the route', () => {
    const s = snapToRoute(route, cum, offsetPoint(start, 3000, 400));
    expect(s.offRouteM).toBeGreaterThan(390);
    expect(s.offRouteM).toBeLessThan(410);
  });

  it('clamps before start and after end', () => {
    expect(snapToRoute(route, cum, offsetPoint(start, -500, 0)).distAlong).toBeLessThan(1);
    expect(snapToRoute(route, cum, offsetPoint(start, 12000, 0)).distAlong).toBeGreaterThan(9990);
  });
});
