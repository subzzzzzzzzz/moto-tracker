export type LngLat = [number, number];

export interface Position {
  seq: number;
  ts: number; // device timestamp, ms since epoch
  lng: number;
  lat: number;
  speed?: number; // m/s
  heading?: number;
  accuracy?: number;
  battery?: number; // 0-100
}

export type Role = 'lead' | 'sweep' | 'rider';

export interface Member {
  userId: string;
  name: string;
  role: Role;
  last?: Position;
  receivedAt?: number; // server ms of last accepted position
  heartbeatAt?: number; // server ms of last heartbeat (app alive)
  batteryReported?: number; // lowest battery level already alerted
  lastSeq: number;
  battery?: number;
  distAlong?: number; // metres along route
  offRouteM?: number;
  offRouteSince?: number; // server ms when the rider first exceeded off-route distance
}

export interface Rules {
  maxGapM: number;
  offRouteM: number;
  offRouteMs: number;
  quietMs: number;
  lowBattery: number[]; // e.g. [20, 10]
}

export const DEFAULT_RULES: Rules = {
  maxGapM: 2000,
  offRouteM: 150,
  offRouteMs: 20_000,
  quietMs: 90_000,
  lowBattery: [20, 10],
};

export type AlertType = 'gap' | 'offroute' | 'quiet' | 'battery';

export interface Alert {
  type: AlertType;
  userId: string;
  detail: Record<string, number | string>;
}

export interface Ride {
  id: string;
  route: LngLat[];
  rules: Rules;
  members: Map<string, Member>;
}
