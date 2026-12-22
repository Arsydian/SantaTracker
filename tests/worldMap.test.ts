/**
 * Unit tests for dynamic Santa-centered Mercator world map projection,
 * polar framing / terminator continuity, antimeridian path splitting, and
 * dual flight path semantics across mission phases.
 */

import { describe, expect, it } from 'vitest';
import { computeMissionState } from '../src/lib/mission';
import {
  buildSantaFlightPaths,
  createWorldMapView,
  MAP_HEIGHT,
  MAP_WIDTH,
} from '../src/lib/worldMap';
import { DEFAULT_SETTINGS } from '../src/types/settings';

function parseSubpaths(d: string): Array<Array<[number, number]>> {
  if (!d) return [];
  const subpaths: Array<Array<[number, number]>> = [];
  const chunks = d.split('M').slice(1);
  for (const chunk of chunks) {
    const clean = chunk.replace(/[Zz]/g, '').trim();
    const pairStrings = clean.split('L');
    const pts: Array<[number, number]> = [];
    for (const pair of pairStrings) {
      const nums = pair.trim().split(/[,\s]+/).map(Number);
      if (nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1])) {
        pts.push([nums[0], nums[1]]);
      }
    }
    if (pts.length > 0) subpaths.push(pts);
  }
  return subpaths;
}

describe('worldMap Santa-centered projection & flight paths', () => {
  it('centers populated coordinates precisely at [MAP_WIDTH / 2, MAP_HEIGHT / 2]', () => {
    const lons = [-175, -96, 0, 77, 174];
    const lats = [-36.85, 0, 35.68, 64.15];

    for (const lon of lons) {
      for (const lat of lats) {
        const view = createWorldMapView(lon, lat);
        const [x, y] = view.project(lon, lat);
        expect(Math.abs(x - MAP_WIDTH / 2)).toBeLessThanOrEqual(0.05);
        expect(Math.abs(y - MAP_HEIGHT / 2)).toBeLessThanOrEqual(0.05);
      }
    }
  });

  it('keeps polar coordinates framed and December solar terminator extending past y <= 0', () => {
    const view = createWorldMapView(174, 82);
    const [x, y] = view.project(174, 82);
    expect(Math.abs(x - MAP_WIDTH / 2)).toBeLessThanOrEqual(0.05);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(MAP_HEIGHT);

    const terminatorPath = view.buildSolarTerminatorPath(new Date('2026-12-24T12:00:00Z'));
    const subpaths = parseSubpaths(terminatorPath);
    const allYs = subpaths.flatMap((sp) => sp.map(([, py]) => py));
    expect(allYs.length).toBeGreaterThan(0);
    expect(Math.min(...allYs)).toBeLessThanOrEqual(0);
  });

  it('splits antimeridian crossings cleanly with no horizontal streak across airborne progress points', () => {
    const progressPoints = [0.05, 0.45, 0.78, 0.95];
    for (const progress of progressPoints) {
      const mission = computeMissionState(new Date('2026-12-18T15:00:00Z'), {
        ...DEFAULT_SETTINGS,
        testFlightEnabled: true,
        testFlightNearUser: false,
        testFlightProgress: progress,
      });
      const view = createWorldMapView(mission.sleigh.lon, mission.sleigh.lat);
      const flightPaths = buildSantaFlightPaths(view, mission);

      for (const pathStr of [flightPaths.tripPath, flightPaths.nextLegPath]) {
        const subpaths = parseSubpaths(pathStr);
        for (const pts of subpaths) {
          for (let i = 1; i < pts.length; i++) {
            const dx = Math.abs(pts[i][0] - pts[i - 1][0]);
            expect(dx).toBeLessThanOrEqual(MAP_WIDTH * 0.5);
          }
        }
      }
    }
  });

  it('computes accurate tripPath and nextLegPath across pre-launch, airborne, and complete phases', () => {
    // Pre-launch
    const preMission = computeMissionState(new Date('2026-12-18T15:00:00Z'), DEFAULT_SETTINGS);
    const preView = createWorldMapView(preMission.sleigh.lon, preMission.sleigh.lat);
    const prePaths = buildSantaFlightPaths(preView, preMission);
    expect(prePaths.tripPath).toBe('');
    expect(prePaths.nextLegPath.length).toBeGreaterThan(0);
    expect(prePaths.nextDestinationPoint).not.toBeNull();

    // Airborne: early first leg (progress ~ 0.01) and mid-flight (progress ~ 0.5)
    for (const p of [0.01, 0.5]) {
      // Launch is Dec 24 10:00 UTC, duration is 28h
      const airborneMs = Date.UTC(2026, 11, 24, 10, 0, 0) + p * 28 * 3600 * 1000;
      const mission = computeMissionState(new Date(airborneMs), {
        ...DEFAULT_SETTINGS,
        testFlightEnabled: false,
      });
      const view = createWorldMapView(mission.sleigh.lon, mission.sleigh.lat);
      const paths = buildSantaFlightPaths(view, mission);
      const [sleighX, sleighY] = view.project(mission.sleigh.lon, mission.sleigh.lat);

      expect(mission.phase).toBe('airborne');
      expect(paths.tripPath.length).toBeGreaterThan(0);
      expect(paths.nextLegPath.length).toBeGreaterThan(0);

      const tripSubpaths = parseSubpaths(paths.tripPath);
      const lastSubpath = tripSubpaths[tripSubpaths.length - 1];
      const lastTripPt = lastSubpath[lastSubpath.length - 1];
      expect(Math.hypot(lastTripPt[0] - sleighX, lastTripPt[1] - sleighY)).toBeLessThanOrEqual(0.5);

      const nextSubpaths = parseSubpaths(paths.nextLegPath);
      const firstNextPt = nextSubpaths[0][0];
      expect(Math.hypot(firstNextPt[0] - sleighX, firstNextPt[1] - sleighY)).toBeLessThanOrEqual(0.5);
    }

    // Complete
    const doneMission = computeMissionState(new Date('2026-12-25T15:00:00Z'), DEFAULT_SETTINGS);
    const doneView = createWorldMapView(doneMission.sleigh.lon, doneMission.sleigh.lat);
    const donePaths = buildSantaFlightPaths(doneView, doneMission);
    expect(doneMission.phase).toBe('complete');
    expect(donePaths.tripPath.length).toBeGreaterThan(0);
    expect(donePaths.nextLegPath).toBe('');
    expect(donePaths.nextDestinationPoint).toBeNull();
  });
});
