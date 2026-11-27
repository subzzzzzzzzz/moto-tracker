import * as Battery from 'expo-battery';

let cached: number | undefined;
let at = 0;

/** Battery percent 0 to 100, cached for 30 s. expo-battery returns 0..1, or -1 when unknown. */
export async function batteryPercent(): Promise<number | undefined> {
  const now = Date.now();
  if (now - at < 30_000) return cached;
  try {
    const lvl = await Battery.getBatteryLevelAsync();
    cached = lvl >= 0 ? Math.round(lvl * 100) : undefined;
  } catch {
    cached = undefined;
  }
  at = now;
  return cached;
}

export const lastBattery = (): number | undefined => cached;
