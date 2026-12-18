/**
 * Accurate Mercator projection world map utilities powered by `world-atlas`
 * TopoJSON (`countries-110m.json`), `topojson-client`, and `d3-geo`.
 * Provides land polygons, international country borders, graticule lines,
 * solar day/night terminator geometry, and antimeridian-safe flight route paths.
 */

import { geoCircle, geoGraticule, geoMercator, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Objects, Topology } from 'topojson-specification';
import worldTopologyRaw from 'world-atlas/countries-110m.json';
import type { SantaWaypoint } from '../types/telemetry';

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 520;

interface WorldObjects extends Objects {
  countries: GeometryCollection;
  land: GeometryCollection;
}

const worldTopology = worldTopologyRaw as unknown as Topology<WorldObjects>;

const projection = geoMercator()
  .scale(152)
  .center([0, 22])
  .translate([MAP_WIDTH / 2, MAP_HEIGHT * 0.56]);

const pathGenerator = geoPath(projection);

export interface WorldMapGeometry {
  landPath: string;
  bordersPath: string;
  coastlinePath: string;
  graticulePath: string;
}

let cachedGeometry: WorldMapGeometry | null = null;

/**
 * Lazily computes and caches SVG path strings for land, country borders, coastlines, and graticule.
 */
export function getWorldMapGeometry(): WorldMapGeometry {
  if (cachedGeometry) return cachedGeometry;

  const landGeo = feature(worldTopology, worldTopology.objects.land);
  const countriesMesh = mesh(
    worldTopology,
    worldTopology.objects.countries,
    (a, b) => a !== b,
  );
  const coastlineMesh = mesh(
    worldTopology,
    worldTopology.objects.countries,
    (a, b) => a === b,
  );
  const graticule = geoGraticule().step([30, 30])();

  cachedGeometry = {
    landPath: pathGenerator(landGeo) ?? '',
    bordersPath: pathGenerator(countriesMesh) ?? '',
    coastlinePath: pathGenerator(coastlineMesh) ?? '',
    graticulePath: pathGenerator(graticule) ?? '',
  };
  return cachedGeometry;
}

/**
 * Projects [lon, lat] onto the 1000x520 Mercator viewport, clamping extreme polar
 * latitudes cleanly so North Pole launch/return coordinates stay visible at the top edge.
 */
export function projectMercator(lon: number, lat: number): [number, number] {
  const clampedLat = Math.max(-62, Math.min(82, lat));
  const pt = projection([lon, clampedLat]);
  if (!pt) {
    return [MAP_WIDTH / 2, MAP_HEIGHT / 2];
  }
  return [pt[0], pt[1]];
}

/**
 * Computes the accurate real-time solar night-side hemisphere SVG path using `geoCircle`.
 */
export function buildSolarTerminatorPath(now: Date): string {
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  // Subsolar longitude moves westward 15 deg/hour from 0 deg at 12:00 UTC.
  const sunLon = (12 - utcHours) * 15;
  const dayOfYear = Math.floor(
    (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86_400_000,
  );
  // Solar declination approximation across the year (~ -23.44 deg at Dec 21 solstice).
  const declDeg = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);

  const antiSunLon = ((sunLon + 180 + 540) % 360) - 180;
  const nightHemisphere = geoCircle().center([antiSunLon, -declDeg]).radius(90)();
  return pathGenerator(nightHemisphere) ?? '';
}

/**
 * Builds Mercator route SVG path segments split cleanly at International Date Line crossings.
 */
export function buildMercatorRouteSegments(waypoints: SantaWaypoint[]): string[] {
  const segments: string[] = [];
  let current = '';

  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const [x, y] = projectMercator(wp.lon, wp.lat);
    const coord = `${x.toFixed(1)} ${y.toFixed(1)}`;

    if (i === 0) {
      current = `M ${coord}`;
    } else {
      const prev = waypoints[i - 1];
      if (Math.abs(wp.lon - prev.lon) > 180) {
        if (current) segments.push(current);
        current = `M ${coord}`;
      } else {
        current += ` L ${coord}`;
      }
    }
  }

  if (current) segments.push(current);
  return segments;
}
