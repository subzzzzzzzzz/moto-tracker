import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SERVER_URL } from './config';
import type { Role } from './types';

export interface Settings {
  url: string;
  rideId: string;
  name: string;
  role: Role;
  userId: string;
}

const KEY = 'moto-tracker/settings/v1';

const randomId = () => `u${Math.random().toString(36).slice(2, 8)}`;

export async function loadSettings(): Promise<Settings> {
  const base: Settings = { url: DEFAULT_SERVER_URL, rideId: 'test-ride', name: '', role: 'rider', userId: randomId() };
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { ...base, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // fall through to defaults
  }
  return base;
}

export async function saveSettings(s: Settings): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // storage is a convenience only
  }
}
