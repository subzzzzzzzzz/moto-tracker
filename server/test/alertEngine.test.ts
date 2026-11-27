import { describe, expect, it } from 'vitest';
import { AlertEngine } from '../src/alertEngine.js';
import { offsetPoint } from '../src/geo.js';
import { RideStore } from '../src/rides.js';
import type { Alert, LngLat } from '../src/types.js';

const start: LngLat = [77.5, 12.9];
const route: LngLat[] = [start, offsetPoint(start, 30_000, 0)];

describe('AlertEngine', () => {
  it('sends gap alerts only to lead and sweep, and respects the cooldown', () => {
    const store = new RideStore();
    store.create('r', route);
    store.join('r', 'lead', 'Lead', 'lead');
    store.join('r', 'sweep', 'Sweep', 'sweep');
    store.join('r', 'slow', 'Slow', 'rider');
    const put = (u: string, seq: number, east: number, now: number) => {
      const [lng, lat] = offsetPoint(start, east, 0);
      store.applyPosition('r', u, { seq, ts: now, lng, lat, battery: 80 }, now);
    };
    const got: { alert: Alert; to: string[] }[] = [];
    const engine = new AlertEngine(store, { emit: (_r, alert, to) => got.push({ alert, to }) });

    put('lead', 1, 8000, 1000);
    put('slow', 1, 3000, 1000);
    put('sweep', 1, 2800, 1000);
    engine.tick(2000);
    const gap = got.filter((g) => g.alert.type === 'gap');
    expect(gap).toHaveLength(1);
    expect(gap[0]!.alert.userId).toBe('slow');
    expect(gap[0]!.to.sort()).toEqual(['lead', 'sweep']);

    engine.tick(3000); // inside the 2-minute cooldown
    expect(got.filter((g) => g.alert.type === 'gap')).toHaveLength(1);
  });

  it('sends a low-battery alert to the rider and to lead and sweep, once per level', () => {
    const store = new RideStore();
    store.create('r', route);
    store.join('r', 'lead', 'Lead', 'lead');
    store.join('r', 'u', 'U', 'rider');
    const [lng, lat] = start;
    store.applyPosition('r', 'u', { seq: 1, ts: 1000, lng, lat, battery: 18 }, 1000);
    store.applyPosition('r', 'lead', { seq: 1, ts: 1000, lng, lat, battery: 90 }, 1000);
    const got: { alert: Alert; to: string[] }[] = [];
    const engine = new AlertEngine(store, { emit: (_r, alert, to) => got.push({ alert, to }) });
    engine.tick(2000);
    engine.tick(5000);
    const b = got.filter((g) => g.alert.type === 'battery');
    expect(b).toHaveLength(1);
    expect(b[0]!.to.sort()).toEqual(['lead', 'u']);
    expect(b[0]!.alert.detail.level).toBe(20);
  });
});
