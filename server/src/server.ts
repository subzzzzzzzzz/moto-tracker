import { createServer } from 'node:http';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import { AlertEngine } from './alertEngine.js';
import { RideStore } from './rides.js';
import type { LngLat, Position, Role } from './types.js';

const MAX_RIDES = Number(process.env.MAX_RIDES ?? 20);

export interface Running {
  store: RideStore;
  close(): Promise<void>;
  port: number;
}

export async function start(port = Number(process.env.PORT ?? 3000)): Promise<Running> {
  const store = new RideStore();
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  const http = createServer(app);
  const io = new Server(http, { cors: { origin: '*' }, pingInterval: 10_000, pingTimeout: 20_000 });

  app.get('/health', (_req, res) => res.json({ ok: true, rides: store.all().length }));

  // Phase 0 dev endpoint: create a ride with an optional route.
  app.post('/dev/rides', (req, res) => {
    const { id, route, rules } = req.body as { id?: string; route?: LngLat[]; rules?: object };
    if (!id) return res.status(400).json({ error: 'id required' });
    // Phase 0 guard: this endpoint is open, so cap how many rides can exist.
    if (!store.get(id) && store.all().length >= MAX_RIDES) return res.status(429).json({ error: 'too many rides' });
    store.create(id, route ?? [], rules ?? {});
    res.status(201).json({ id });
  });

  // Rider id -> sockets, so alerts reach only recipients.
  const sockets = new Map<string, Socket>(); // key: rideId:userId

  const engine = new AlertEngine(store, {
    emit(rideId, alert, recipients) {
      for (const uid of recipients) {
        sockets.get(`${rideId}:${uid}`)?.emit(`alert:${alert.type}`, { ...alert, ts: Date.now() });
      }
    },
  });

  io.on('connection', (socket) => {
    let rideId = '';
    let userId = '';

    // Phase 0: the handshake carries a plain user id. Real auth (JWT) comes in Phase 1.
    socket.on('ride:join', (msg: { rideId: string; userId: string; name?: string; role?: Role }, ack?: (r: unknown) => void) => {
      const r = store.join(msg.rideId, msg.userId, msg.name ?? msg.userId, msg.role ?? 'rider');
      if (r === 'noride' || r === 'full') return ack?.({ ok: false, error: r });
      rideId = msg.rideId;
      userId = msg.userId;
      sockets.set(`${rideId}:${userId}`, socket);
      void socket.join(rideId);
      const ride = store.get(rideId)!;
      ack?.({
        ok: true,
        snapshot: {
          route: ride.route,
          members: [...ride.members.values()].map((m) => ({ userId: m.userId, name: m.name, role: m.role, last: m.last })),
        },
      });
    });

    socket.on('pos:update', (p: Position) => {
      if (!rideId) return;
      store.applyPosition(rideId, userId, p, Date.now());
    });

    socket.on('pos:bulk', (arr: Position[]) => {
      if (!rideId || !Array.isArray(arr)) return;
      const now = Date.now();
      for (const p of [...arr].sort((a, b) => a.seq - b.seq)) store.applyPosition(rideId, userId, p, now);
    });

    socket.on('heartbeat', (hb: { battery?: number }) => {
      if (rideId) store.heartbeat(rideId, userId, Date.now(), hb?.battery);
    });

    socket.on('disconnect', () => {
      if (rideId && sockets.get(`${rideId}:${userId}`) === socket) sockets.delete(`${rideId}:${userId}`);
    });
  });

  // Coalesce positions: one batch per ride per second (PRD section 15).
  const lastSent = new Map<string, number>();
  const fanout = setInterval(() => {
    for (const ride of store.all()) {
      const since = lastSent.get(ride.id) ?? 0;
      const batch = [...ride.members.values()]
        .filter((m) => m.last && (m.receivedAt ?? 0) > since)
        .map((m) => ({ userId: m.userId, ...m.last!, battery: m.battery, receivedAt: m.receivedAt }));
      lastSent.set(ride.id, Date.now());
      if (batch.length) io.to(ride.id).emit('pos:batch', batch);
    }
  }, 1000);

  const alerts = setInterval(() => engine.tick(Date.now()), 3000);

  await new Promise<void>((resolve) => http.listen(port, resolve));
  const actual = (http.address() as { port: number }).port;
  console.log(`moto-tracker server listening on :${actual}`);

  return {
    store,
    port: actual,
    async close() {
      clearInterval(fanout);
      clearInterval(alerts);
      await io.close();
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  void start();
}
