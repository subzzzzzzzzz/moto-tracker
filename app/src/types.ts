export type Role = 'lead' | 'sweep' | 'rider';

export interface Position {
  seq: number;
  ts: number;
  lng: number;
  lat: number;
  speed?: number;
  heading?: number;
  accuracy?: number;
  battery?: number;
}

export type NewPosition = Omit<Position, 'seq'>;

export interface RiderState {
  userId: string;
  name: string;
  role: Role;
  pos?: Position;
  seenAt?: number; // local ms when we last received a position for this rider
}

export type AlertType = 'gap' | 'offroute' | 'quiet' | 'battery';

export interface AlertMsg {
  type: AlertType;
  userId: string;
  detail: Record<string, number | string>;
  ts: number;
}

export type ConnStatus = 'idle' | 'connecting' | 'online' | 'offline';
