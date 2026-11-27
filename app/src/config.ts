export const DEFAULT_SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL ?? 'https://YOUR-SERVER.example.com';

/**
 * Phase 0 map style. The MapLibre demo style is low detail and only for testing.
 * Replace with a proper provider style URL before any public use (PRD section 9).
 */
export const MAP_STYLE = process.env.EXPO_PUBLIC_MAP_STYLE ?? 'https://demotiles.maplibre.org/style.json';

export const LOCATION_TASK = 'moto-tracker-location';
export const POSITION_INTERVAL_MS = 3000;
export const HEARTBEAT_MS = 15_000;
export const QUEUE_CAP = 2400; // about 2 hours at one point per 3 s (PRD OFF-1)
