/**
 * Unit tests for Christmas mission phase transitions, countdown math,
 * local-sector waypoint injection, and wall-monitor rotation defaults.
 */

import { describe, expect, it } from 'vitest';
import {
  computeCountdown,
  computeMissionState,
  getCalendarMissionPhase,
  getEffectiveMissionPhase,
  getEffectiveRotation,
} from '../src/lib/mission';
import { buildRouteWithUserSector } from '../src/lib/santaRoute';
import { ALL_SCREENS, DEFAULT_SETTINGS } from '../src/types/settings';

describe('mission logic', () => {
  it('detects pre-launch, airborne, and complete calendar boundaries', () => {
    expect(getCalendarMissionPhase(new Date('2026-12-18T14:00:00Z'))).toBe('pre-launch');
    expect(getCalendarMissionPhase(new Date('2026-12-24T09:59:59Z'))).toBe('pre-launch');
    expect(getCalendarMissionPhase(new Date('2026-12-24T10:00:00Z'))).toBe('airborne');
    expect(getCalendarMissionPhase(new Date('2026-12-25T13:59:59Z'))).toBe('airborne');
    expect(getCalendarMissionPhase(new Date('2026-12-25T14:00:01Z'))).toBe('complete');
  });

  it('honors Diagnostics Test Flight override prior to Christmas Eve', () => {
    const dec18 = new Date('2026-12-18T14:00:00Z');
    expect(getEffectiveMissionPhase(dec18, false)).toBe('pre-launch');
    expect(getEffectiveMissionPhase(dec18, true)).toBe('airborne');
  });

  it('computes Days/Hours/Minutes/Seconds countdown accurately', () => {
    const now = Date.UTC(2026, 11, 18, 10, 0, 0);
    const target = Date.UTC(2026, 11, 24, 10, 0, 0);
    const cd = computeCountdown(now, target);
    expect(cd.days).toBe(6);
    expect(cd.hours).toBe(0);
    expect(cd.minutes).toBe(0);
    expect(cd.seconds).toBe(0);
  });

  it('defaults wall rotation to countdown+radar pre-launch and all 4 screens airborne', () => {
    expect(getEffectiveRotation(DEFAULT_SETTINGS, 'pre-launch')).toEqual(['countdown', 'radar']);
    expect(getEffectiveRotation(DEFAULT_SETTINGS, 'airborne')).toEqual([...ALL_SCREENS]);
    expect(
      getEffectiveRotation({ ...DEFAULT_SETTINGS, rotationScreens: ['radar', 'tapedeck'] }, 'pre-launch'),
    ).toEqual(['radar', 'tapedeck']);
  });

  it('inserts user home sector waypoint and computes mission state cleanly', () => {
    const route = buildRouteWithUserSector(39.7392, -104.9903, 'DENVER SECTOR');
    expect(route.some((w) => w.isUserSector)).toBe(true);

    const preState = computeMissionState(new Date('2026-12-18T15:00:00Z'), DEFAULT_SETTINGS);
    expect(preState.phase).toBe('pre-launch');
    expect(preState.sleigh.groundSpeedKt).toBe(0);

    const simState = computeMissionState(new Date('2026-12-18T15:00:00Z'), {
      ...DEFAULT_SETTINGS,
      testFlightEnabled: true,
      testFlightNearUser: true,
    });
    expect(simState.phase).toBe('airborne');
    expect(simState.isSimulated).toBe(true);
    expect(simState.sleigh.groundSpeedKt).toBeGreaterThan(0);
  });
});
