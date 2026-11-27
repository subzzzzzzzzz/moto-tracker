import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import { start, type Running } from '../src/server.js';
import { offsetPoint } from '../src/geo.js';
import type { LngLat } from '../src/types.js';

let srv: Running;
const origin: LngLat = [77.5, 12.9];
const route: LngLat[] = [origin, offsetPoint(origin, 10_000, 0)];

const client = (): Promise<Socket> =>
  new Promise((resolve) => {
    const s = connect(`http://localhost:${srv.port}`, { transports: ['websocket'] });
    s.on('connect', () => resolve(s));
  });

const join = (s: Socket, userId: string, role = 'rider') =>
  new Promise<{ ok: boolean; error?: string }>((resolve) => s.emit('ride:join', { rideId: 'r1', userId, role }, resolve));

beforeAll(async () => {
  srv = await start(0);
  await fetch(`http://localhost:${srv.port}/dev/rides`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'r1', route }),
  });
});
afterAll(async () => {
  await srv.close();
});

describe('server', () => {
  it('health works', async () => {
    const r = await fetch(`http://localhost:${srv.port}/health`);
    expect((await r.json()).ok).toBe(true);
  });

  it('delivers one rider position to another within a couple of seconds', async () => {
    const a = await client();
    const b = await client();
    expect((await join(a, 'a', 'lead')).ok).toBe(true);
    expect((await join(b, 'b')).ok).toBe(true);
    const got = new Promise<any[]>((resolve) => b.on('pos:batch', resolve));
    const [lng, lat] = offsetPoint(origin, 100, 0);
    a.emit('pos:update', { seq: 1, ts: Date.now(), lng, lat, battery: 80 });
    const batch = await got;
    expect(batch.some((p) => p.userId === 'a')).toBe(true);
    a.close();
    b.close();
  });

  it('refuses a join to an unknown ride', async () => {
    const s = await client();
    const r = await new Promise<{ ok: boolean; error?: string }>((resolve) =>
      s.emit('ride:join', { rideId: 'nope', userId: 'x' }, resolve),
    );
    expect(r).toEqual({ ok: false, error: 'noride' });
    s.close();
  });
});
