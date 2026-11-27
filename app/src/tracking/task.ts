import * as TaskManager from 'expo-task-manager';
import type { LocationObject } from 'expo-location';
import { LOCATION_TASK } from '../config';
import { rideClient } from '../rideClient';
import { batteryPercent } from './battery';

// Must run at import time of the entry file (see index.ts).
TaskManager.defineTask<{ locations: LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const battery = await batteryPercent();
  for (const l of data.locations) {
    rideClient.sendPosition({
      ts: l.timestamp,
      lng: l.coords.longitude,
      lat: l.coords.latitude,
      speed: l.coords.speed ?? undefined,
      heading: l.coords.heading ?? undefined,
      accuracy: l.coords.accuracy ?? undefined,
      battery,
    });
  }
});
