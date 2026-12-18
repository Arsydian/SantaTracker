/**
 * Geospatial math utilities for radar coordinate projection, great-circle distance,
 * initial bearing, and coordinate formatting/validation.
 */

const EARTH_RADIUS_NM = 3440.065;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface RadarProjection {
  /** Normalized X in [-1..1] where +1 is East. */
  x: number;
  /** Normalized Y in [-1..1] where +1 is South (canvas Y-down). */
  y: number;
  distanceNm: number;
  bearingDeg: number;
  inRange: boolean;
}

/**
 * Validates finite latitude [-90, 90] and longitude [-180, 180].
 */
export function isValidLatLon(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/**
 * Computes great-circle distance in nautical miles using the Haversine formula.
 */
export function haversineNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const a = sinLat * sinLat + Math.cos(phi1) * Math.cos(phi2) * sinLon * sinLon;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  return EARTH_RADIUS_NM * c;
}

/**
 * Computes initial true bearing in degrees [0, 360) from point 1 to point 2.
 */
export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;

  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);

  const raw = Math.atan2(y, x) * RAD_TO_DEG;
  return (raw + 360) % 360;
}

/**
 * Projects a target lat/lon onto a polar PPI radar centered at originLat/originLon.
 */
export function projectToRadar(
  originLat: number,
  originLon: number,
  targetLat: number,
  targetLon: number,
  rangeNm: number,
): RadarProjection {
  const distanceNm = haversineNm(originLat, originLon, targetLat, targetLon);
  const bearing = bearingDeg(originLat, originLon, targetLat, targetLon);
  const rad = bearing * DEG_TO_RAD;
  const normalizedRadius = rangeNm > 0 ? distanceNm / rangeNm : 0;

  return {
    x: Math.sin(rad) * normalizedRadius,
    y: -Math.cos(rad) * normalizedRadius,
    distanceNm,
    bearingDeg: bearing,
    inRange: distanceNm <= rangeNm,
  };
}

/**
 * Linearly interpolates coordinates along the shortest longitude wrap for smooth map animation.
 */
export function interpolateCoords(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  t: number,
): { lat: number; lon: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const lat = lat1 + (lat2 - lat1) * clamped;

  // Handle International Date Line crossing (-180 / +180) cleanly.
  let dLon = lon2 - lon1;
  if (dLon > 180) dLon -= 360;
  if (dLon < -180) dLon += 360;

  let lon = lon1 + dLon * clamped;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;

  return { lat, lon };
}

/**
 * Formats a coordinate in NORAD degree telemetry notation (e.g. `38.898° N`).
 */
export function formatCoord(value: number, axis: 'lat' | 'lon'): string {
  const hemi =
    axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${Math.abs(value).toFixed(3)}° ${hemi}`;
}

/**
 * Converts a compass bearing [0..360) into a 16-point cardinal label.
 */
export function cardinalDirection(deg: number): string {
  const dirs = [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW',
  ];
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx];
}
