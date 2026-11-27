import { Cooldowns, batteryLevelCrossed, gapAlerts, offRouteAlerts, quietAlerts } from './alerts.js';
import type { RideStore } from './rides.js';
import type { Alert, Member } from './types.js';

export interface AlertSink {
  /** Deliver an alert to the right people in the ride. */
  emit(rideId: string, alert: Alert, recipients: string[]): void;
}

const COOLDOWNS_MS = { gap: 120_000, offroute: 180_000, quiet: 300_000, battery: 0 };

export class AlertEngine {
  private cooldowns = new Cooldowns(COOLDOWNS_MS);
  constructor(private store: RideStore, private sink: AlertSink) {}

  /** Run all rules once for all rides. Call every few seconds. */
  tick(now: number): void {
    for (const ride of this.store.all()) {
      const members = [...ride.members.values()];
      const leadSweep = members.filter((m) => m.role === 'lead' || m.role === 'sweep').map((m) => m.userId);

      const all: Alert[] = [
        ...gapAlerts(members, ride.rules, now),
        ...quietAlerts(members, ride.rules, now),
        ...offRouteAlerts(members, ride.rules, now),
      ];
      for (const m of members) {
        const lvl = batteryLevelCrossed(m.battery, m.batteryReported, ride.rules.lowBattery);
        if (lvl !== undefined) {
          m.batteryReported = lvl;
          all.push({ type: 'battery', userId: m.userId, detail: { level: lvl } });
        }
      }

      for (const a of all) {
        if (!this.cooldowns.allow(a.type, a.userId, now)) continue;
        this.sink.emit(ride.id, a, this.recipients(a, leadSweep, members));
      }
    }
  }

  /** Alerts go only to the people who need them (PRD section 8). */
  private recipients(a: Alert, leadSweep: string[], _members: Member[]): string[] {
    const set = new Set(leadSweep);
    if (a.type === 'offroute') set.add(a.userId); // the lost rider too
    if (a.type === 'battery') set.add(a.userId); // own warning
    return [...set];
  }
}
