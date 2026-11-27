/**
 * Phase 0 load simulator: 30 riders on one ride, positions every few seconds.
 * Run the server first:  npm start   then:  npm run sim
 *
 * Env: URL (default http://localhost:3000), RIDERS (30), INTERVAL_MS (3000), DURATION_S (40)
 * Scenario: u0 leads, u1 is the sweep, u2 starts 5 km behind the pack (gap alert),
 * u3 leaves the route after 5 s (off-route alert), u4 stops sending after 10 s (quiet alert),
 * u5 drains battery from 25 percent (battery alerts).
 */
import { io, type Socket } from 'socket.io-client';
import { offsetPoint } from '../src/geo.js';
import type { LngLat } from '../src/types.js';

const URL_ = process.env.URL ?? 'http://localhost:3000';
const RIDERS = Number(process.env.RIDERS ?? 30);
const INTERVAL = Number(process.env.INTERVAL_MS ?? 3000);
const DURATION = Number(process.env.DURATION_S ?? 40) * 1000;
const SPEED = 20; // m/s, about 72 km/h
const RIDE = `sim-${Date.now()}`;

const origin: LngLat = [77.5, 12.9];
const route: LngLat[] = [origin, offsetPoint(origin, 40_000, 0)];

interface Sim {
  id: string;
  socket: Socket;
  east: number; // metres along the route
  north: number;
  seq: number;
  quiet: boolean;
  battery: number;
}

const pct = (arr: number[], p: number) => {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!;
};

async function main() {
  const res = await fetch(`${URL_}/dev/rides`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: RIDE,
      route,
      rules: { maxGapM: 2000, offRouteM: 150, offRouteMs: 5000, quietMs: 15_000 },
    }),
  });
  if (!res.ok) throw new Error(`could not create ride: ${res.status}`);

  const sims: Sim[] = [];
  const latencies: number[] = [];
  let batchMsgs = 0;
  let posReceived = 0;
  const alerts: Record<string, Record<string, number>> = {};

  for (let i = 0; i < RIDERS; i++) {
    const id = `u${i}`;
    const socket = io(URL_, { transports: ['websocket'] });
    await new Promise<void>((r) => socket.on('connect', () => r()));
    const role = i === 0 ? 'lead' : i === 1 ? 'sweep' : 'rider';
    const ok = await new Promise<{ ok: boolean }>((r) => socket.emit('ride:join', { rideId: RIDE, userId: id, name: id, role }, r));
    if (!ok.ok) throw new Error(`join failed for ${id}`);
    sims.push({
      id,
      socket,
      east: 5000 - i * 60 - (i === 2 ? 5000 : 0),
      north: 0,
      seq: 0,
      quiet: false,
      battery: i === 5 ? 25 : 90,
    });
    socket.onAny((ev) => {
      if (ev.startsWith('alert:')) {
        (alerts[id] ??= {})[ev] = ((alerts[id] ??= {})[ev] ?? 0) + 1;
      }
    });
    if (i === 0) {
      socket.on('pos:batch', (b: { ts: number }[]) => {
        batchMsgs++;
        posReceived += b.length;
        const now = Date.now();
        for (const p of b) latencies.push(now - p.ts);
      });
    }
  }
  console.log(`${RIDERS} riders joined ride ${RIDE}`);

  const t0 = Date.now();
  const timer = setInterval(() => {
    const t = Date.now() - t0;
    for (const s of sims) {
      s.east += SPEED * (INTERVAL / 1000);
      if (s.id === 'u3' && t > 5000) s.north = 400;
      if (s.id === 'u4' && t > 10_000) s.quiet = true;
      if (s.id === 'u5') s.battery = Math.max(5, s.battery - 3);
      if (s.quiet) continue;
      const [lng, lat] = offsetPoint(origin, s.east, s.north);
      s.socket.emit('pos:update', { seq: ++s.seq, ts: Date.now(), lng, lat, speed: SPEED, battery: s.battery });
    }
  }, INTERVAL);

  await new Promise((r) => setTimeout(r, DURATION));
  clearInterval(timer);

  const secs = DURATION / 1000;
  console.log('\n--- results ---');
  console.log(`position updates sent per second: ${(RIDERS / (INTERVAL / 1000)).toFixed(1)}`);
  console.log(`observer (u0) pos:batch messages: ${batchMsgs} (${(batchMsgs / secs).toFixed(2)}/s)`);
  console.log(`observer (u0) positions received: ${posReceived}`);
  console.log(`end-to-end latency ms  p50=${pct(latencies, 50)}  p95=${pct(latencies, 95)}  max=${Math.max(...latencies)}`);
  console.log('alerts received per rider:');
  for (const [id, a] of Object.entries(alerts)) console.log(`  ${id}: ${JSON.stringify(a)}`);
  const nonRecipients = Object.keys(alerts).filter((id) => !["u0", "u1", "u3", "u5"].includes(id));
  console.log(`alert noise check (riders other than lead, sweep, u3, u5 that got alerts): ${nonRecipients.length}`);

  for (const s of sims) s.socket.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
