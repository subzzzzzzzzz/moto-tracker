import { cumulative, snapToRoute } from './geo.js';
import { DEFAULT_RULES, type LngLat, type Member, type Position, type Ride, type Rules } from './types.js';

const MAX_RIDERS = 30;
const MAX_JUMP_MS = 300 / 3.6; // reject jumps faster than 300 km/h

export class RideStore {
  private rides = new Map<string, Ride>();
  private cums = new Map<string, number[]>();

  create(id: string, route: LngLat[] = [], rules: Partial<Rules> = {}): Ride {
    const ride: Ride = { id, route, rules: { ...DEFAULT_RULES, ...rules }, members: new Map() };
    this.rides.set(id, ride);
    this.cums.set(id, cumulative(route));
    return ride;
  }

  get(id: string): Ride | undefined {
    return this.rides.get(id);
  }

  all(): Ride[] {
    return [...this.rides.values()];
  }

  join(rideId: string, userId: string, name: string, role: Member['role'] = 'rider'): Member | 'full' | 'noride' {
    const ride = this.rides.get(rideId);
    if (!ride) return 'noride';
    const existing = ride.members.get(userId);
    if (existing) return existing;
    if (ride.members.size >= MAX_RIDERS) return 'full';
    const m: Member = { userId, name, role, lastSeq: -1 };
    ride.members.set(userId, m);
    return m;
  }

  /**
   * Apply a position. Returns false if it is a duplicate or older than what we hold,
   * or an impossible jump. Out-of-order points never move the live marker backwards.
   */
  applyPosition(rideId: string, userId: string, p: Position, now: number): boolean {
    const ride = this.rides.get(rideId);
    const m = ride?.members.get(userId);
    if (!ride || !m) return false;
    if (p.seq <= m.lastSeq) return false;
    if (m.last) {
      const dt = Math.max(1, (p.ts - m.last.ts) / 1000);
      const dx = Math.hypot(p.lng - m.last.lng, p.lat - m.last.lat) * 111_000;
      if (p.ts > m.last.ts && dx / dt > MAX_JUMP_MS) return false;
    }
    m.lastSeq = p.seq;
    if (!m.last || p.ts >= m.last.ts) {
      m.last = p;
      m.receivedAt = now;
      if (p.battery !== undefined) m.battery = p.battery;
      const cum = this.cums.get(rideId)!;
      if (ride.route.length >= 2) {
        const s = snapToRoute(ride.route, cum, [p.lng, p.lat]);
        m.distAlong = s.distAlong;
        m.offRouteM = s.offRouteM;
        if (s.offRouteM > ride.rules.offRouteM) {
          m.offRouteSince ??= now;
        } else {
          m.offRouteSince = undefined;
        }
      }
    }
    return true;
  }

  heartbeat(rideId: string, userId: string, now: number, battery?: number): void {
    const m = this.rides.get(rideId)?.members.get(userId);
    if (!m) return;
    m.heartbeatAt = now;
    if (battery !== undefined) m.battery = battery;
  }
}
