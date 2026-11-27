import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { start, type Running } from '../../server/src/server';
import { RideClient } from '../src/rideClient';

let srv: Running;
let url: string;

beforeAll(async () => {
  srv = await start(0);
  url = `http://localhost:${srv.port}`;
  await fetch(`${url}/dev/rides`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'ride-1' }),
  });
});
afterAll(async () => {
  await srv.close();
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pos = (n: number) => ({ ts: 1_000_000 + n * 4000, lng: 77.5 + n * 0.0001, lat: 12.9 });

describe('RideClient', () => {
  it('joins, sends positions with increasing sequence numbers and another client sees them', async () => {
    const a = new RideClient();
    const b = new RideClient();
    await a.connect({ url, rideId: 'ride-1', userId: 'a', name: 'Asha', role: 'lead' });
    await b.connect({ url, rideId: 'ride-1', userId: 'b', name: 'Bala', role: 'rider' });

    const seen: string[] = [];
    b.onRiders((list) => {
      for (const r of list) if (r.pos) seen.push(`${r.userId}:${r.pos.seq}`);
    });
    a.sendPosition(pos(1));
    a.sendPosition(pos(2));
    await wait(1600);
    expect(seen.some((x) => x.startsWith('a:'))).toBe(true);
    expect(srv.store.get('ride-1')!.members.get('a')!.lastSeq).toBe(2);
    a.disconnect();
    b.disconnect();
  });

  it('rejects joining a ride that does not exist', async () => {
    const c = new RideClient();
    await expect(c.connect({ url, rideId: 'nope', userId: 'x', name: 'X', role: 'rider' })).rejects.toThrow(/does not exist/);
  });

  it('reports an unreachable server as an error', async () => {
    const c = new RideClient();
    await expect(c.connect({ url: 'http://localhost:1', rideId: 'ride-1', userId: 'x', name: 'X', role: 'rider' })).rejects.toThrow(/reach/);
  });

  it('queues positions while offline and uploads them in order after reconnect', async () => {
    const a = new RideClient({ queueCap: 5 });
    await a.connect({ url, rideId: 'ride-1', userId: 'q', name: 'Q', role: 'rider' });
    a.sendPosition(pos(1)); // online: goes straight out
    await wait(200);

    // simulate signal loss: drop the transport, then queue points while offline
    (a as unknown as { socket: { io: { engine: { close(): void } } } }).socket.io.engine.close();
    await wait(100);
    expect(a.status).toBe('offline');
    for (let i = 2; i <= 9; i++) a.sendPosition(pos(i));
    expect(a.queued).toBe(5); // capped, oldest dropped

    // wait for automatic reconnect and flush
    for (let i = 0; i < 40 && a.queued > 0; i++) await wait(100);
    await wait(300);
    expect(a.queued).toBe(0);
    expect(a.status).toBe('online');
    const m = srv.store.get('ride-1')!.members.get('q')!;
    expect(m.lastSeq).toBe(9); // newest queued point arrived, in order
    a.disconnect();
  });
});
