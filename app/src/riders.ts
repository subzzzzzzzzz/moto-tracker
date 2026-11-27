import type { RiderState } from './types';

export const STALE_SEC = 30; // PRD TRACK-6: marker greys after 30 s

export function ageSec(r: RiderState, now: number): number | undefined {
  return r.seenAt === undefined ? undefined : Math.max(0, Math.round((now - r.seenAt) / 1000));
}

export function formatAge(sec: number | undefined): string {
  if (sec === undefined) return 'no fix';
  if (sec < 5) return 'live';
  if (sec < 60) return `${sec}s ago`;
  return `${Math.floor(sec / 60)} min ago`;
}

const ROLE_COLOR = { lead: '#d9480f', sweep: '#1c7ed6', rider: '#2b8a3e' } as const;
const STALE_COLOR = '#868e96';

export function riderColor(r: RiderState, now: number): string {
  const a = ageSec(r, now);
  if (a === undefined || a > STALE_SEC) return STALE_COLOR;
  return ROLE_COLOR[r.role];
}

export function toFeatureCollection(riders: RiderState[], now: number): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: riders
      .filter((r) => r.pos)
      .map((r) => ({
        type: 'Feature' as const,
        id: r.userId,
        properties: { name: r.name, color: riderColor(r, now), role: r.role },
        geometry: { type: 'Point' as const, coordinates: [r.pos!.lng, r.pos!.lat] },
      })),
  };
}

/** [west, south, east, north] around all riders, or undefined when nobody has a fix. */
export function boundsOf(riders: RiderState[]): [number, number, number, number] | undefined {
  const pts = riders.filter((r) => r.pos).map((r) => [r.pos!.lng, r.pos!.lat] as const);
  if (!pts.length) return undefined;
  const lngs = pts.map((p) => p[0]);
  const lats = pts.map((p) => p[1]);
  const pad = 0.002;
  return [Math.min(...lngs) - pad, Math.min(...lats) - pad, Math.max(...lngs) + pad, Math.max(...lats) + pad];
}

export const kmh = (ms: number | undefined): string => (ms === undefined ? '-' : `${Math.round(ms * 3.6)} km/h`);
