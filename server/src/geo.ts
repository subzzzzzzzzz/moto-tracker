import type { LngLat } from './types.js';

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversine(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Cumulative distance in metres at each vertex of the route. */
export function cumulative(route: LngLat[]): number[] {
  const out = [0];
  for (let i = 1; i < route.length; i++) {
    out.push(out[i - 1]! + haversine(route[i - 1]!, route[i]!));
  }
  return out;
}

/**
 * Snap a point to the route. Returns distance along the route and the
 * perpendicular distance from the route (both metres). Uses a local flat
 * projection per segment, which is accurate enough over short segments.
 */
export function snapToRoute(
  route: LngLat[],
  cum: number[],
  p: LngLat,
): { distAlong: number; offRouteM: number } {
  if (route.length < 2) return { distAlong: 0, offRouteM: 0 };
  let best = { distAlong: 0, offRouteM: Infinity };
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]!;
    const b = route[i + 1]!;
    const k = Math.cos(rad(a[1]));
    const ax = 0, ay = 0;
    const bx = (b[0] - a[0]) * k * (Math.PI / 180) * R;
    const by = (b[1] - a[1]) * (Math.PI / 180) * R;
    const px = (p[0] - a[0]) * k * (Math.PI / 180) * R;
    const py = (p[1] - a[1]) * (Math.PI / 180) * R;
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
    const cx = bx * t;
    const cy = by * t;
    const dist = Math.hypot(px - cx, py - cy);
    if (dist < best.offRouteM) {
      best = { distAlong: cum[i]! + t * Math.sqrt(len2), offRouteM: dist };
    }
  }
  return best;
}

/** Move a point by metres east/north (flat approximation). */
export function offsetPoint(p: LngLat, eastM: number, northM: number): LngLat {
  const dLat = (northM / R) * (180 / Math.PI);
  const dLng = (eastM / (R * Math.cos(rad(p[1])))) * (180 / Math.PI);
  return [p[0] + dLng, p[1] + dLat];
}
