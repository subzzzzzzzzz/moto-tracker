import { describe, expect, it } from 'vitest';
import { Cooldowns, batteryLevelCrossed, gapAlerts, offRouteAlerts, quietAlerts } from '../src/alerts.js';
import { DEFAULT_RULES, type Member } from '../src/types.js';

const pos = { seq: 1, ts: 0, lng: 0, lat: 0 };
const m = (userId: string, over: Partial<Member> = {}): Member => ({
  userId,
  name: userId,
  role: 'rider',
  lastSeq: 1,
  last: pos,
  receivedAt: 1_000_000,
  ...over,
});
const NOW = 1_000_000;

describe('gapAlerts', () => {
  it('flags the rider whose gap to the rider ahead exceeds the limit', () => {
    const a = gapAlerts([m('a', { distAlong: 10_000 }), m('b', { distAlong: 9_000 }), m('c', { distAlong: 5_000 })], DEFAULT_RULES, NOW);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ type: 'gap', userId: 'c' });
  });

  it('ignores quiet riders so a dead phone does not also raise gap alerts', () => {
    const a = gapAlerts([m('a', { distAlong: 10_000 }), m('b', { distAlong: 1_000, receivedAt: NOW - 200_000 })], DEFAULT_RULES, NOW);
    expect(a).toHaveLength(0);
  });

  it('no alert when the group is tight', () => {
    expect(gapAlerts([m('a', { distAlong: 3000 }), m('b', { distAlong: 2500 })], DEFAULT_RULES, NOW)).toHaveLength(0);
  });
});

describe('quietAlerts', () => {
  it('flags riders with no position past the threshold', () => {
    const a = quietAlerts([m('a'), m('b', { receivedAt: NOW - 120_000 })], DEFAULT_RULES, NOW);
    expect(a.map((x) => x.userId)).toEqual(['b']);
  });

  it('reports whether the app is still alive via heartbeat', () => {
    const a = quietAlerts([m('b', { receivedAt: NOW - 120_000, heartbeatAt: NOW - 5_000 })], DEFAULT_RULES, NOW);
    expect(a[0]!.detail.appAlive).toBe(1);
  });
});

describe('offRouteAlerts', () => {
  it('needs the rider to stay off route for the set time', () => {
    const early = offRouteAlerts([m('a', { offRouteM: 300, offRouteSince: NOW - 5_000 })], DEFAULT_RULES, NOW);
    const late = offRouteAlerts([m('a', { offRouteM: 300, offRouteSince: NOW - 25_000 })], DEFAULT_RULES, NOW);
    expect(early).toHaveLength(0);
    expect(late).toHaveLength(1);
  });
});

describe('batteryLevelCrossed', () => {
  const lv = [20, 10];
  it('fires once per level', () => {
    expect(batteryLevelCrossed(25, undefined, lv)).toBeUndefined();
    expect(batteryLevelCrossed(19, undefined, lv)).toBe(20);
    expect(batteryLevelCrossed(18, 20, lv)).toBeUndefined();
    expect(batteryLevelCrossed(9, 20, lv)).toBe(10);
    expect(batteryLevelCrossed(5, 10, lv)).toBeUndefined();
  });
  it('jumping straight below both levels reports the lowest', () => {
    expect(batteryLevelCrossed(8, undefined, lv)).toBe(10);
  });
});

describe('Cooldowns', () => {
  it('blocks repeats inside the window and allows after', () => {
    const c = new Cooldowns({ gap: 120_000 });
    expect(c.allow('gap', 'a', 0)).toBe(true);
    expect(c.allow('gap', 'a', 60_000)).toBe(false);
    expect(c.allow('gap', 'b', 60_000)).toBe(true);
    expect(c.allow('gap', 'a', 121_000)).toBe(true);
  });
});
