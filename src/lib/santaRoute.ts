/**
 * Curated 28-hour Christmas Eve global flight route for SLEIGH-01, synchronized
 * from the International Date Line westward through every time zone, plus
 * dynamic insertion of the user's configured Home Sector near local midnight.
 */

import type { SantaWaypoint } from '../types/telemetry';
import { haversineNm } from './geo';

const BASE_WAYPOINTS: readonly Omit<SantaWaypoint, 'progress'>[] = [
  { id: 'np-launch', city: 'North Pole Launch Pad', region: 'Arctic Sector', lat: 89.9, lon: 0, altitudeFl: 120 },
  { id: 'kiritimati', city: 'Kiritimati', region: 'Line Islands (UTC+14)', lat: 1.87, lon: -157.36, altitudeFl: 380 },
  { id: 'suva', city: 'Suva', region: 'Fiji', lat: -18.14, lon: 178.44, altitudeFl: 340 },
  { id: 'auckland', city: 'Auckland', region: 'New Zealand', lat: -36.85, lon: 174.76, altitudeFl: 290 },
  { id: 'sydney', city: 'Sydney', region: 'Australia', lat: -33.87, lon: 151.21, altitudeFl: 310 },
  { id: 'tokyo', city: 'Tokyo', region: 'Japan', lat: 35.68, lon: 139.69, altitudeFl: 350 },
  { id: 'seoul', city: 'Seoul', region: 'South Korea', lat: 37.57, lon: 126.98, altitudeFl: 330 },
  { id: 'beijing', city: 'Beijing', region: 'China', lat: 39.9, lon: 116.4, altitudeFl: 370 },
  { id: 'singapore', city: 'Singapore', region: 'SE Asia', lat: 1.35, lon: 103.82, altitudeFl: 320 },
  { id: 'bangkok', city: 'Bangkok', region: 'Thailand', lat: 13.76, lon: 100.5, altitudeFl: 340 },
  { id: 'delhi', city: 'New Delhi', region: 'India', lat: 28.61, lon: 77.21, altitudeFl: 360 },
  { id: 'dubai', city: 'Dubai', region: 'UAE', lat: 25.2, lon: 55.27, altitudeFl: 390 },
  { id: 'moscow', city: 'Moscow', region: 'Russia', lat: 55.76, lon: 37.62, altitudeFl: 340 },
  { id: 'nairobi', city: 'Nairobi', region: 'Kenya', lat: -1.29, lon: 36.82, altitudeFl: 350 },
  { id: 'cairo', city: 'Cairo', region: 'Egypt', lat: 30.04, lon: 31.24, altitudeFl: 330 },
  { id: 'athens', city: 'Athens', region: 'Greece', lat: 37.98, lon: 23.73, altitudeFl: 310 },
  { id: 'cape-town', city: 'Cape Town', region: 'South Africa', lat: -33.92, lon: 18.42, altitudeFl: 380 },
  { id: 'rome', city: 'Rome', region: 'Italy', lat: 41.9, lon: 12.5, altitudeFl: 300 },
  { id: 'paris', city: 'Paris', region: 'France', lat: 48.86, lon: 2.35, altitudeFl: 280 },
  { id: 'london', city: 'London', region: 'United Kingdom', lat: 51.51, lon: -0.13, altitudeFl: 270 },
  { id: 'reykjavik', city: 'Reykjavik', region: 'Iceland', lat: 64.15, lon: -21.94, altitudeFl: 340 },
  { id: 'sao-paulo', city: 'São Paulo', region: 'Brazil', lat: -23.55, lon: -46.63, altitudeFl: 360 },
  { id: 'buenos-aires', city: 'Buenos Aires', region: 'Argentina', lat: -34.6, lon: -58.38, altitudeFl: 350 },
  { id: 'new-york', city: 'New York', region: 'USA (East)', lat: 40.71, lon: -74.01, altitudeFl: 290 },
  { id: 'toronto', city: 'Toronto', region: 'Canada', lat: 43.65, lon: -79.38, altitudeFl: 300 },
  { id: 'chicago', city: 'Chicago', region: 'USA (Central)', lat: 41.88, lon: -87.63, altitudeFl: 310 },
  { id: 'mexico-city', city: 'Mexico City', region: 'Mexico', lat: 19.43, lon: -99.13, altitudeFl: 340 },
  { id: 'denver', city: 'Denver', region: 'USA (Mountain)', lat: 39.74, lon: -104.99, altitudeFl: 350 },
  { id: 'los-angeles', city: 'Los Angeles', region: 'USA (Pacific)', lat: 34.05, lon: -118.24, altitudeFl: 300 },
  { id: 'anchorage', city: 'Anchorage', region: 'Alaska', lat: 61.22, lon: -149.9, altitudeFl: 340 },
  { id: 'honolulu', city: 'Honolulu', region: 'Hawaii', lat: 21.31, lon: -157.86, altitudeFl: 360 },
  { id: 'pago-pago', city: 'Pago Pago', region: 'American Samoa', lat: -14.28, lon: -170.7, altitudeFl: 350 },
  { id: 'np-return', city: 'North Pole Hangar', region: 'Arctic Sector', lat: 89.9, lon: 0, altitudeFl: 50 },
];

/**
 * Estimates the normalized mission progress [0.05..0.95] at which local midnight
 * occurs for a given longitude across the 28-hour Christmas Eve mission window
 * (Dec 24 10:00 UTC to Dec 25 14:00 UTC).
 */
export function estimateLocalMidnightProgress(lon: number): number {
  // Solar midnight at longitude L occurs at UTC hour ~= (24 - L / 15) mod 24.
  // Mission starts at Dec 24 10:00 UTC (hour offset 0) and ends at Dec 25 14:00 UTC (hour offset 28).
  const utcMidnightHour = (24 - lon / 15) % 24;
  // Hours after Dec 24 10:00 UTC:
  let missionHour = utcMidnightHour - 10;
  if (missionHour < 0) {
    missionHour += 24;
  }
  const normalized = missionHour / 28;
  return Math.max(0.05, Math.min(0.95, normalized));
}

/**
 * Builds the ordered waypoint list with evenly spaced mission progress values,
 * inserting a dedicated flyover waypoint for the user's Home Sector unless an
 * existing waypoint is already within 35 NM.
 */
export function buildRouteWithUserSector(
  userLat: number,
  userLon: number,
  locationLabel = 'HOME SECTOR',
): SantaWaypoint[] {
  const totalBase = BASE_WAYPOINTS.length;
  const baseWithProgress: SantaWaypoint[] = BASE_WAYPOINTS.map((wp, idx) => ({
    ...wp,
    progress: idx / (totalBase - 1),
  }));

  const hasNearbyWaypoint = baseWithProgress.some(
    (wp) =>
      wp.id !== 'np-launch' &&
      wp.id !== 'np-return' &&
      haversineNm(userLat, userLon, wp.lat, wp.lon) < 35,
  );

  if (hasNearbyWaypoint) {
    return baseWithProgress.map((wp) => {
      if (
        wp.id !== 'np-launch' &&
        wp.id !== 'np-return' &&
        haversineNm(userLat, userLon, wp.lat, wp.lon) < 35
      ) {
        return { ...wp, isUserSector: true };
      }
      return wp;
    });
  }

  const userProgress = estimateLocalMidnightProgress(userLon);
  const userWaypoint: SantaWaypoint = {
    id: 'user-sector',
    city: locationLabel.trim() || 'HOME SECTOR',
    region: 'Local Radar Sector',
    lat: userLat,
    lon: userLon,
    progress: userProgress,
    altitudeFl: 180,
    isUserSector: true,
  };

  return [...baseWithProgress, userWaypoint].sort((a, b) => a.progress - b.progress);
}
