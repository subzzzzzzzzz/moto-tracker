import type { Alert, Member, Rules } from './types.js';

/** Members that have a route position, ordered front to back. */
export function orderAlongRoute(members: Member[]): Member[] {
  return members
    .filter((m) => m.distAlong !== undefined && m.last)
    .sort((a, b) => b.distAlong! - a.distAlong!);
}

/** A rider is "behind" if the gap to the rider ahead of them exceeds the limit. */
export function gapAlerts(members: Member[], rules: Rules, now: number): Alert[] {
  const alerts: Alert[] = [];
  const live = orderAlongRoute(members).filter(
    (m) => now - (m.receivedAt ?? 0) <= rules.quietMs,
  );
  for (let i = 1; i < live.length; i++) {
    const ahead = live[i - 1]!;
    const me = live[i]!;
    const gap = ahead.distAlong! - me.distAlong!;
    if (gap > rules.maxGapM) {
      alerts.push({
        type: 'gap',
        userId: me.userId,
        detail: { gapM: Math.round(gap), aheadId: ahead.userId },
      });
    }
  }
  return alerts;
}

export function quietAlerts(members: Member[], rules: Rules, now: number): Alert[] {
  const alerts: Alert[] = [];
  for (const m of members) {
    if (m.receivedAt === undefined) continue;
    const age = now - m.receivedAt;
    if (age > rules.quietMs) {
      alerts.push({ type: 'quiet', userId: m.userId, detail: { ageSec: Math.round(age / 1000), appAlive: m.heartbeatAt !== undefined && now - m.heartbeatAt <= rules.quietMs ? 1 : 0 } });
    }
  }
  return alerts;
}

/** Needs member.offRouteM and member.offRouteSince kept up to date by the caller. */
export function offRouteAlerts(members: Member[], rules: Rules, now: number): Alert[] {
  const alerts: Alert[] = [];
  for (const m of members) {
    if (m.offRouteSince !== undefined && now - m.offRouteSince >= rules.offRouteMs) {
      alerts.push({
        type: 'offroute',
        userId: m.userId,
        detail: { offRouteM: Math.round(m.offRouteM ?? 0) },
      });
    }
  }
  return alerts;
}

/** Lowest configured level newly crossed below what was already reported, if any. */
export function batteryLevelCrossed(
  battery: number | undefined,
  reported: number | undefined,
  levels: number[],
): number | undefined {
  if (battery === undefined) return undefined;
  const crossed = levels.filter((l) => battery <= l && (reported === undefined || l < reported));
  return crossed.length ? Math.min(...crossed) : undefined;
}

/** Cooldown tracker so the same alert does not repeat inside its window. */
export class Cooldowns {
  private last = new Map<string, number>();
  constructor(private windows: Record<string, number>) {}
  allow(type: string, userId: string, now: number): boolean {
    const key = `${type}:${userId}`;
    const win = this.windows[type] ?? 0;
    const prev = this.last.get(key);
    if (prev !== undefined && now - prev < win) return false;
    this.last.set(key, now);
    return true;
  }
}
