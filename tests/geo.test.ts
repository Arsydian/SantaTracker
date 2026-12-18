/**
 * Unit tests for geospatial distance, bearing, coordinate validation, and PPI radar projection.
 */

import { describe, expect, it } from 'vitest';
import {
  bearingDeg,
  cardinalDirection,
  formatCoord,
  haversineNm,
  isValidLatLon,
  projectToRadar,
} from '../src/lib/geo';

describe('geo utilities', () => {
  it('validates latitude and longitude boundaries', () => {
    expect(isValidLatLon(38.8977, -77.0365)).toBe(true);
    expect(isValidLatLon(-90, 180)).toBe(true);
    expect(isValidLatLon(91, 0)).toBe(false);
    expect(isValidLatLon(0, -181)).toBe(false);
    expect(isValidLatLon(Number.NaN, 0)).toBe(false);
  });

  it('computes accurate great-circle distance in nautical miles', () => {
    // 1 degree of latitude is ~60 NM.
    const dist = haversineNm(0, 0, 1, 0);
    expect(dist).toBeGreaterThan(59.5);
    expect(dist).toBeLessThan(60.5);
  });

  it('computes cardinal bearings accurately', () => {
    expect(bearingDeg(0, 0, 1, 0)).toBeCloseTo(0, 1);
    expect(bearingDeg(0, 0, 0, 1)).toBeCloseTo(90, 1);
    expect(bearingDeg(0, 0, -1, 0)).toBeCloseTo(180, 1);
    expect(bearingDeg(0, 0, 0, -1)).toBeCloseTo(270, 1);
    expect(cardinalDirection(90)).toBe('E');
    expect(cardinalDirection(359)).toBe('N');
  });

  it('projects contacts onto normalized radar coordinates and flags out-of-range targets', () => {
    // Target ~60 NM due East from (0, 0) on a 100 NM scope.
    const inRange = projectToRadar(0, 0, 0, 1, 100);
    expect(inRange.inRange).toBe(true);
    expect(inRange.x).toBeGreaterThan(0.55);
    expect(inRange.y).toBeCloseTo(0, 2);

    const outRange = projectToRadar(0, 0, 5, 0, 100);
    expect(outRange.inRange).toBe(false);
  });

  it('formats NORAD coordinate strings cleanly', () => {
    expect(formatCoord(38.8977, 'lat')).toBe('38.898° N');
    expect(formatCoord(-77.0365, 'lon')).toBe('77.037° W');
  });
});
