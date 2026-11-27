import { io, type Socket } from 'socket.io-client';
import type { AlertMsg, AlertType, ConnStatus, NewPosition, Position, RiderState, Role } from './types';

type Listener<T> = (v: T) => void;

export interface JoinParams {
  url: string;
  rideId: string;
  userId: string;
  name: string;
  role: Role;
}

export interface ClientOptions {
  queueCap?: number;
  heartbeatMs?: number;
}

/**
 * Talks to the ride server. Positions are sent with a sequence number; while the socket
 * is down they are queued (capped) and uploaded in order on reconnect (PRD OFF-1 to OFF-5).
 * It has no React Native imports so it can be tested in Node.
 */
export class RideClient {
  private socket?: Socket;
  private joinParams?: JoinParams;
  private seq = 0;
  private joined = false;
  private queue: Position[] = [];
  private hb?: ReturnType<typeof setInterval>;
  private riders = new Map<string, RiderState>();
  route: [number, number][] = [];
  status: ConnStatus = 'idle';
  sent = 0;
  lastSentAt = 0;

  private statusL = new Set<Listener<ConnStatus>>();
  private ridersL = new Set<Listener<RiderState[]>>();
  private alertL = new Set<Listener<AlertMsg>>();
  private getBattery: () => number | undefined = () => undefined;

  constructor(private opts: ClientOptions = {}) {}

  get queued(): number {
    return this.queue.length;
  }
  get active(): boolean {
    return !!this.socket;
  }

  onStatus(cb: Listener<ConnStatus>): () => void {
    this.statusL.add(cb);
    return () => this.statusL.delete(cb);
  }
  onRiders(cb: Listener<RiderState[]>): () => void {
    this.ridersL.add(cb);
    return () => this.ridersL.delete(cb);
  }
  onAlert(cb: Listener<AlertMsg>): () => void {
    this.alertL.add(cb);
    return () => this.alertL.delete(cb);
  }

  setBatterySource(fn: () => number | undefined): void {
    this.getBattery = fn;
  }

  private setStatus(s: ConnStatus): void {
    this.status = s;
    this.statusL.forEach((l) => l(s));
  }
  private emitRiders(): void {
    const list = [...this.riders.values()];
    this.ridersL.forEach((l) => l(list));
  }

  /** Connect and join. Resolves after the first successful join. Reconnects re-join automatically. */
  connect(p: JoinParams): Promise<void> {
    this.disconnect();
    this.joinParams = p;
    this.seq = 0;
    this.sent = 0;
    this.setStatus('connecting');
    const socket = io(p.url, { transports: ['websocket'], reconnection: true, reconnectionDelayMax: 30_000 });
    this.socket = socket;

    return new Promise<void>((resolve, reject) => {
      let first = true;
      const join = () => {
        socket.emit(
          'ride:join',
          { rideId: p.rideId, userId: p.userId, name: p.name, role: p.role },
          (r: { ok: boolean; error?: string; snapshot?: { route: [number, number][]; members: { userId: string; name: string; role: Role; last?: Position }[] } }) => {
            if (!r?.ok) {
              if (first) {
                first = false;
                this.disconnect();
                reject(new Error(r?.error === 'noride' ? 'That ride does not exist' : r?.error === 'full' ? 'The ride is full' : 'Could not join'));
              }
              return;
            }
            this.joined = true;
            this.route = r.snapshot?.route ?? [];
            for (const m of r.snapshot?.members ?? []) {
              if (!this.riders.has(m.userId)) {
                this.riders.set(m.userId, { userId: m.userId, name: m.name, role: m.role, pos: m.last, seenAt: m.last ? Date.now() : undefined });
              }
            }
            this.emitRiders();
            this.setStatus('online');
            this.flush();
            if (first) {
              first = false;
              resolve();
            }
          },
        );
      };
      socket.on('connect', join);
      socket.on('disconnect', () => {
        this.joined = false;
        this.setStatus('offline');
      });
      socket.on('connect_error', () => {
        this.joined = false;
        if (first) {
          first = false;
          this.disconnect();
          reject(new Error('Could not reach the server'));
        } else {
          this.setStatus('offline');
        }
      });
      socket.on('pos:batch', (batch: (Position & { userId: string })[]) => {
        const now = Date.now();
        for (const b of batch) {
          const cur = this.riders.get(b.userId);
          const { userId, ...pos } = b;
          this.riders.set(userId, { userId, name: cur?.name ?? userId, role: cur?.role ?? 'rider', pos, seenAt: now });
        }
        this.emitRiders();
      });
      for (const t of ['gap', 'offroute', 'quiet', 'battery'] as AlertType[]) {
        socket.on(`alert:${t}`, (a: AlertMsg) => this.alertL.forEach((l) => l({ ...a, type: t })));
      }
    }).then(() => {
      this.hb = setInterval(() => {
        if (this.joined) this.socket?.emit('heartbeat', { battery: this.getBattery() });
      }, this.opts.heartbeatMs ?? 15_000);
    });
  }

  /** Send a position now if online, otherwise keep it in the capped queue. */
  sendPosition(p: NewPosition): void {
    if (!this.socket) return;
    const pos: Position = { ...p, seq: ++this.seq };
    if (this.joined && this.socket.connected) {
      this.socket.emit('pos:update', pos);
      this.sent++;
      this.lastSentAt = Date.now();
    } else {
      this.queue.push(pos);
      const cap = this.opts.queueCap ?? 2400;
      if (this.queue.length > cap) this.queue.splice(0, this.queue.length - cap);
    }
  }

  private flush(): void {
    if (!this.socket || !this.queue.length) return;
    const batch = this.queue.splice(0, this.queue.length);
    this.socket.emit('pos:bulk', batch);
    this.sent += batch.length;
    this.lastSentAt = Date.now();
  }

  disconnect(): void {
    if (this.hb) clearInterval(this.hb);
    this.hb = undefined;
    this.socket?.removeAllListeners();
    this.socket?.close();
    this.socket = undefined;
    this.joined = false;
    this.queue = [];
    this.riders.clear();
    this.route = [];
    this.setStatus('idle');
  }
}

/** One shared client so the background task and the screens use the same connection. */
export const rideClient = new RideClient();
