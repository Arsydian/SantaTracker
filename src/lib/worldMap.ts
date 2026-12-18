/**
 * Accurate Mercator projection world map utilities powered by `world-atlas`
 * TopoJSON (`countries-110m.json`), `topojson-client`, and `d3-geo`.
 * Provides land polygons, international country borders, solar day/night terminator
 * geometry, and smooth geodesic flight route segments split cleanly at the antimeridian.
 */

import { geoCircle, geoMercator, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Objects, Topology } from 'topojson-specification';
import worldTopologyRaw from 'world-atlas/countries-110m.json';
import type { SantaWaypoint } from '../types/telemetry';

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 450;

interface WorldObjects extends Objects {
  countries: GeometryCollection;
  land: GeometryCollection;
}

const worldTopology = worldTopologyRaw as unknown as Topology<WorldObjects>;

const MAP_CENTER_LON = -96;

const projection = geoMercator()
  .rotate([-MAP_CENTER_LON, 0])
  .scale(158)
  .center([0, 25])
  .translate([MAP_WIDTH / 2, MAP_HEIGHT * 0.54]);

const pathGenerator = geoPath(projection);

export interface WorldMapGeometry {
  landPath: string;
  bordersPath: string;
  coastlinePath: string;
}

let cachedGeometry: WorldMapGeometry | null = null;

/**
 * Lazily computes and caches SVG path strings for land, country borders, and coastlines.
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

  cachedGeometry = {
    landPath: pathGenerator(landGeo) ?? '',
    bordersPath: pathGenerator(countriesMesh) ?? '',
    coastlinePath: pathGenerator(coastlineMesh) ?? '',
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
  const sunLon = (12 - utcHours) * 15;
  const dayOfYear = Math.floor(
    (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86_400_000,
  );
  const declDeg = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);

  const antiSunLon = ((sunLon + 180 + 540) % 360) - 180;
  const nightHemisphere = geoCircle().center([antiSunLon, -declDeg]).radius(90)();
  return pathGenerator(nightHemisphere) ?? '';
}

function toRotatedLon(lon: number): number {
  return ((lon - MAP_CENTER_LON + 540) % 360) - 180;
}

/**
 * Builds smooth curved geodesic route SVG paths split cleanly at the rotated map
 * edge seam (`|ΔrotLon| > 180`), clamping extreme polar endpoints cleanly.
 */
export function buildMercatorRouteSegments(waypoints: SantaWaypoint[]): string[] {
  if (waypoints.length < 2) return [];

  const groups: Array<Array<[number, number]>> = [];
  let current: Array<[number, number]> = [];

  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const clampedLat = Math.max(-62, Math.min(82, wp.lat));
    const coord: [number, number] = [wp.lon, clampedLat];

    if (i === 0) {
      current = [coord];
    } else {
      const prev = waypoints[i - 1];
      if (Math.abs(toRotatedLon(wp.lon) - toRotatedLon(prev.lon)) > 180) {
        if (current.length >= 2) groups.push(current);
        current = [coord];
      } else {
        current.push(coord);
      }
    }
  }

  if (current.length >= 2) {
    groups.push(current);
  }

  // Generate great-circle interpolated paths via d3-geo for smooth natural arcs.
  const segments: string[] = [];
  for (const coords of groups) {
    const d = pathGenerator({
      type: 'LineString',
      coordinates: coords,
    });
    if (d) segments.push(d);
  }

  return segments;
}
