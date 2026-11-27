import * as Location from 'expo-location';
import { LOCATION_TASK, POSITION_INTERVAL_MS } from '../config';

export type PermResult = { ok: true } | { ok: false; reason: string };

/** Foreground permission first, then background ("Always"). Android needs this order. */
export async function ensurePermissions(): Promise<PermResult> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return { ok: false, reason: 'Location permission is needed to join a ride.' };
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted') {
    return { ok: false, reason: 'Choose "Allow all the time" so tracking continues with the screen locked.' };
  }
  return { ok: true };
}

export async function startTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) return;
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.LocationAccuracy.High,
    timeInterval: POSITION_INTERVAL_MS,
    distanceInterval: 0,
    activityType: Location.LocationActivityType.AutomotiveNavigation,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Moto Tracker: ride in progress',
      notificationBody: 'Sharing your position with your riding group.',
    },
  });
}

export async function stopTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
}

export const isTracking = (): Promise<boolean> => Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
