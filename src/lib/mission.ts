/**
 * Mission phase calculation, countdown breakdown, simulated test-flight progression,
 * and SLEIGH-01 position/telemetry interpolation.
 */

import {
  ALL_SCREENS,
  PRE_LAUNCH_DEFAULT_SCREENS,
  type AppSettings,
  type ScreenId,
} from '../types/settings';
import type {
  CountdownBreakdown,
  MissionPhase,
  MissionState,
  SantaWaypoint,
  SleighTelemetry,
} from '../types/telemetry';
import { bearingDeg, haversineNm, interpolateCoords } from './geo';
import { buildRouteWithUserSector } from './santaRoute';

/** Mission window: Dec 24 10:00:00 UTC -> Dec 25 14:00:00 UTC (28 hours). */
const MISSION_DURATION_MS = 28 * 3600 * 1000;
const TOTAL_GIFTS_TARGET = 7_920_000_000;
const TOTAL_COOKIES_TARGET = 412_000_000;

/**
 * Returns the active Christmas mission window (Dec 24 10:00 UTC to Dec 25 14:00 UTC)
 * for the given reference year.
 */
export function getMissionWindowUtc(year: number): { launchMs: number; endMs: number } {
  const launchMs = Date.UTC(year, 11, 24, 10, 0, 0, 0);
  const endMs = launchMs + MISSION_DURATION_MS;
  return { launchMs, endMs };
}

/**
 * Determines the current calendar mission phase (ignoring test flight overrides).
 */
export function getCalendarMissionPhase(now: Date): MissionPhase {
  const ms = now.getTime();
  const { launchMs, endMs } = getMissionWindowUtc(now.getUTCFullYear());
  if (ms < launchMs) return 'pre-launch';
  if (ms <= endMs) return 'airborne';
  return 'complete';
}

/**
 * Determines the active mission phase, honoring the Diagnostics Test Flight override.
 */
export function getEffectiveMissionPhase(now: Date, testFlightEnabled: boolean): MissionPhase {
  if (testFlightEnabled) {
    return 'airborne';
  }
  return getCalendarMissionPhase(now);
}

/**
 * Converts a target epoch timestamp into Days / Hours / Minutes / Seconds remaining.
 */
export function computeCountdown(nowMs: number, targetMs: number): CountdownBreakdown {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;

  return {
    totalSeconds: diffSec,
    days,
    hours,
    minutes,
    seconds,
    targetIso: new Date(targetMs).toISOString(),
  };
}

/**
 * Computes approximate UTC timestamp for local midnight on Dec 24->25 at a longitude.
 */
export function getLocalMidnightTargetMs(now: Date, lon: number): number {
  const year = now.getUTCFullYear();
  // Local midnight Dec 25 00:00 occurs around UTC Dec 25 00:00 - (lon/15) hours.
  const baseMidnightUtc = Date.UTC(year, 11, 25, 0, 0, 0, 0);
  const offsetMs = -(lon / 15) * 3600 * 1000;
  return baseMidnightUtc + offsetMs;
}

/**
 * Interpolates sleigh telemetry along the waypoint route for a given progress [0..1].
 */
function sampleRouteAtProgress(
  waypoints: SantaWaypoint[],
  progress: number,
  userLat: number,
  userLon: number,
  phase: MissionPhase,
): SleighTelemetry {
  if (phase === 'pre-launch') {
    const first = waypoints[0];
    const dist = haversineNm(userLat, userLon, first.lat, first.lon);
    return {
      lat: first.lat,
      lon: first.lon,
      altitudeFt: 0,
      altitudeFl: 0,
      groundSpeedKt: 0,
      machNumber: 0,
      headingDeg: 180,
      currentCity: 'North Pole Launch Pad',
      nextCity: waypoints[1]?.city ?? 'Kiritimati',
      distanceToUserNm: dist,
      bearingFromUserDeg: bearingDeg(userLat, userLon, first.lat, first.lon),
      userFlyoverEtaSec: null,
      giftsDelivered: 0,
      cookiesConsumed: 0,
      progressPct: 0,
    };
  }

  if (phase === 'complete') {
    const last = waypoints[waypoints.length - 1];
    const dist = haversineNm(userLat, userLon, last.lat, last.lon);
    return {
      lat: last.lat,
      lon: last.lon,
      altitudeFt: 0,
      altitudeFl: 0,
      groundSpeedKt: 0,
      machNumber: 0,
      headingDeg: 0,
      currentCity: 'North Pole Hangar',
      nextCity: 'Mission Debrief',
      distanceToUserNm: dist,
      bearingFromUserDeg: bearingDeg(userLat, userLon, last.lat, last.lon),
      userFlyoverEtaSec: 0,
      giftsDelivered: TOTAL_GIFTS_TARGET,
      cookiesConsumed: TOTAL_COOKIES_TARGET,
      progressPct: 100,
    };
  }

  const p = Math.max(0, Math.min(1, progress));
  let prev = waypoints[0];
  let next = waypoints[waypoints.length - 1];

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (p >= a.progress && p <= b.progress) {
      prev = a;
      next = b;
      break;
    }
  }

  const span = Math.max(0.0001, next.progress - prev.progress);
  const localT = (p - prev.progress) / span;
  const pos = interpolateCoords(prev.lat, prev.lon, next.lat, next.lon, localT);

  // Smoothly oscillate altitude during city hops so altitude telemetry visibly breathes.
  const baseFl = prev.altitudeFl + (next.altitudeFl - prev.altitudeFl) * localT;
  const hopDip = Math.sin(localT * Math.PI) * 55;
  const altitudeFl = Math.round(Math.max(45, baseFl + hopDip));
  const altitudeFt = altitudeFl * 100;

  const heading = bearingDeg(prev.lat, prev.lon, next.lat, next.lon);
  const legNm = Math.max(120, haversineNm(prev.lat, prev.lon, next.lat, next.lon));
  const groundSpeedKt = Math.round(Math.min(4800, Math.max(1450, legNm * 2.1)));
  const machNumber = Number((groundSpeedKt / 661.47).toFixed(2));
  const distanceToUserNm = haversineNm(userLat, userLon, pos.lat, pos.lon);

  const userWp = waypoints.find((w) => w.isUserSector) ?? waypoints[Math.floor(waypoints.length * 0.7)];
  let userFlyoverEtaSec: number | null = null;
  if (userWp.progress >= p) {
    userFlyoverEtaSec = Math.round(((userWp.progress - p) * MISSION_DURATION_MS) / 1000);
  } else {
    userFlyoverEtaSec = 0;
  }

  return {
    lat: pos.lat,
    lon: pos.lon,
    altitudeFt,
    altitudeFl,
    groundSpeedKt,
    machNumber,
    headingDeg: Math.round(heading),
    currentCity: localT < 0.72 ? prev.city : next.city,
    nextCity: next.city,
    distanceToUserNm,
    bearingFromUserDeg: bearingDeg(userLat, userLon, pos.lat, pos.lon),
    userFlyoverEtaSec,
    giftsDelivered: Math.round(TOTAL_GIFTS_TARGET * p),
    cookiesConsumed: Math.round(TOTAL_COOKIES_TARGET * p),
    progressPct: Number((p * 100).toFixed(1)),
  };
}

/**
 * Computes the complete mission state for the given timestamp and user settings.
 */
export function computeMissionState(now: Date, settings: AppSettings): MissionState {
  const nowMs = now.getTime();
  const { launchMs, endMs } = getMissionWindowUtc(now.getUTCFullYear());
  const calendarPhase = getCalendarMissionPhase(now);
  const phase = getEffectiveMissionPhase(now, settings.testFlightEnabled);
  const routeWaypoints = buildRouteWithUserSector(
    settings.lat,
    settings.lon,
    settings.locationLabel,
  );

  let routeProgress = 0;
  if (settings.testFlightEnabled) {
    if (settings.testFlightNearUser) {
      // Smoothly sweeps near the user's sector from ~260 NM out to overhead and past over 120s.
      const userWp = routeWaypoints.find((w) => w.isUserSector);
      const centerP = userWp ? userWp.progress : 0.72;
      const cycle = ((nowMs / 1000) % 120) / 120; // 0..1 every 2 min
      routeProgress = Math.max(0.01, Math.min(0.99, centerP - 0.014 + cycle * 0.022));
    } else {
      // Slowly advances around the globe (~24 min per orbit) from user's testFlightProgress slider.
      const drift = ((nowMs / 1000) % 1440) / 1440;
      routeProgress = (settings.testFlightProgress + drift * 0.25) % 1;
    }
  } else if (calendarPhase === 'airborne') {
    routeProgress = Math.max(0, Math.min(1, (nowMs - launchMs) / (endMs - launchMs)));
  } else if (calendarPhase === 'complete') {
    routeProgress = 1;
  }

  const sleigh = sampleRouteAtProgress(
    routeWaypoints,
    routeProgress,
    settings.lat,
    settings.lon,
    phase,
  );

  // Override near-user distance cleanly when testFlightNearUser is active so local radar always
  // shows SLEIGH-01 sweeping across the user's chosen range even if waypoints are far apart.
  if (settings.testFlightEnabled && settings.testFlightNearUser) {
    const t = ((nowMs / 1000) % 90) / 90; // 90s pass across the sector
    const dLat = -2.4 + t * 4.8; // ~144 NM south to ~144 NM north
    const dLon = -1.1 + Math.sin(t * Math.PI) * 0.6;
    const simLat = Math.max(-89, Math.min(89, settings.lat + dLat));
    const simLon = ((settings.lon + dLon + 540) % 360) - 180;
    sleigh.lat = simLat;
    sleigh.lon = simLon;
    sleigh.distanceToUserNm = haversineNm(settings.lat, settings.lon, simLat, simLon);
    sleigh.bearingFromUserDeg = bearingDeg(settings.lat, settings.lon, simLat, simLon);
    sleigh.headingDeg = 12;
    sleigh.altitudeFl = 185;
    sleigh.altitudeFt = 18500;
    sleigh.userFlyoverEtaSec = t < 0.5 ? Math.round((0.5 - t) * 90) : 0;
  }

  const passed = routeWaypoints.filter((w) => w.progress <= routeProgress);
  const upcoming = routeWaypoints.filter((w) => w.progress > routeProgress);

  return {
    phase,
    isSimulated: settings.testFlightEnabled && calendarPhase !== 'airborne',
    nowUtcIso: now.toISOString(),
    launchCountdown: computeCountdown(nowMs, launchMs),
    localMidnightCountdown: computeCountdown(nowMs, getLocalMidnightTargetMs(now, settings.lon)),
    routeProgress,
    sleigh,
    recentWaypoints: passed.slice(-4).reverse(),
    nextWaypoints: upcoming.slice(0, 6),
    routeWaypoints,
  };
}

/**
 * Returns the active wall-monitor screen rotation list.
 * Prior to Christmas Eve (and without Test Flight), defaults to Countdown + Local Radar;
 * once airborne, rotates through all 4 active console screens.
 */
export function getEffectiveRotation(settings: AppSettings, phase: MissionPhase): ScreenId[] {
  if (settings.rotationScreens && settings.rotationScreens.length > 0) {
    return settings.rotationScreens;
  }
  if (phase === 'airborne') {
    return [...ALL_SCREENS];
  }
  return [...PRE_LAUNCH_DEFAULT_SCREENS];
}

/**
 * Formats seconds into `HH:MM:SS` or `MM:SS` for ETA readouts.
 */
export function formatDurationCompact(totalSeconds: number | null): string {
  if (totalSeconds === null) return 'STANDBY';
  if (totalSeconds <= 0) return 'OVERHEAD / PASSED';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}
