/**
 * Dynamic Santa-centered Mercator projection world map utilities powered by
 * `world-atlas` TopoJSON (`countries-110m.json`), `topojson-client`, and `d3-geo`.
 * Provides land polygons, international country borders, solar day/night terminator
 * geometry, and geodesic flight path helpers split cleanly at the rotated map edge.
 */

import { geoCircle, geoMercator, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Objects, Topology } from 'topojson-specification';
import worldTopologyRaw from 'world-atlas/countries-110m.json';
import type { MissionState } from '../types/telemetry';

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 450;
export const MAP_SCALE = 160;
/**
 * Ensures the ±85.05° Mercator cylinder bounds stay beyond y=0 and y=MAP_HEIGHT
 * at MAP_SCALE=160 so the December polar-night terminator never clips horizontally.
 */
export const MAX_CENTER_LAT = 68;
const MAX_POINT_LAT = 82;

interface WorldObjects extends Objects {
  countries: GeometryCollection;
  land: GeometryCollection;
}

const worldTopology = worldTopologyRaw as unknown as Topology<WorldObjects>;

interface WorldGeoSources {
  landGeo: GeoPermissibleObjects;
  countriesMesh: GeoPermissibleObjects;
  coastlineMesh: GeoPermissibleObjects;
}

let cachedSources: WorldGeoSources | null = null;

function getWorldGeoSources(): WorldGeoSources {
  if (cachedSources) return cachedSources;

  cachedSources = {
    landGeo: feature(worldTopology, worldTopology.objects.land),
    countriesMesh: mesh(
      worldTopology,
      worldTopology.objects.countries,
      (a, b) => a !== b,
    ),
    coastlineMesh: mesh(
      worldTopology,
      worldTopology.objects.countries,
      (a, b) => a === b,
    ),
  };
  return cachedSources;
}

function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function clampLat(lat: number, maxAbs: number): number {
  return Math.max(-maxAbs, Math.min(maxAbs, lat));
}

export interface WorldMapGeometry {
  landPath: string;
  bordersPath: string;
  coastlinePath: string;
}

export interface WorldMapView {
  centerLon: number;
  centerLat: number;
  geometry: WorldMapGeometry;
  project: (lon: number, lat: number) => [number, number];
  buildSolarTerminatorPath: (now: Date) => string;
  buildGeodesicPath: (points: ReadonlyArray<[number, number]>) => string;
}

export interface SantaFlightPaths {
  tripPath: string;
  nextLegPath: string;
  nextDestinationPoint: [number, number] | null;
}

/**
 * Builds a Mercator world map view centered on `[centerLon, centerLat]` (with
 * latitude clamped to `[-MAX_CENTER_LAT, MAX_CENTER_LAT]` for continuous polar framing).
 */
export function createWorldMapView(centerLon: number, centerLat: number): WorldMapView {
  const normLon = normalizeLon(centerLon);
  const clampedCenterLat = clampLat(centerLat, MAX_CENTER_LAT);

  const projection = geoMercator()
    .rotate([-normLon, 0])
    .scale(MAP_SCALE)
    .center([0, clampedCenterLat])
    .translate([MAP_WIDTH / 2, MAP_HEIGHT / 2]);

  const pathGenerator = geoPath(projection);
  const sources = getWorldGeoSources();

  const geometry: WorldMapGeometry = {
    landPath: pathGenerator(sources.landGeo) ?? '',
    bordersPath: pathGenerator(sources.countriesMesh) ?? '',
    coastlinePath: pathGenerator(sources.coastlineMesh) ?? '',
  };

  const project = (lon: number, lat: number): [number, number] => {
    const pt = projection([lon, clampLat(lat, MAX_POINT_LAT)]);
    if (!pt) {
      return [MAP_WIDTH / 2, MAP_HEIGHT / 2];
    }
    return [pt[0], pt[1]];
  };

  const buildSolarTerminatorPath = (now: Date): string => {
    const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const sunLon = (12 - utcHours) * 15;
    const dayOfYear = Math.floor(
      (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86_400_000,
    );
    const declDeg = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);

    const antiSunLon = normalizeLon(sunLon + 180);
    const nightHemisphere = geoCircle().center([antiSunLon, -declDeg]).radius(90)();
    return pathGenerator(nightHemisphere) ?? '';
  };

  const buildGeodesicPath = (points: ReadonlyArray<[number, number]>): string => {
    const coordinates: Array<[number, number]> = [];
    for (const [lon, lat] of points) {
      const nextLon = normalizeLon(lon);
      const nextLat = clampLat(lat, MAX_POINT_LAT);
      const prev = coordinates[coordinates.length - 1];
      if (
        prev &&
        Math.abs(normalizeLon(nextLon - prev[0])) <= 1e-5 &&
        Math.abs(nextLat - prev[1]) <= 1e-5
      ) {
        continue;
      }
      coordinates.push([nextLon, nextLat]);
    }

    if (coordinates.length < 2) return '';

    return (
      pathGenerator({
        type: 'LineString',
        coordinates,
      }) ?? ''
    );
  };

  return {
    centerLon: normLon,
    centerLat: clampedCenterLat,
    geometry,
    project,
    buildSolarTerminatorPath,
    buildGeodesicPath,
  };
}

/**
 * Builds SVG paths for Santa's trip trail so far and the leg to his next destination.
 */
export function buildSantaFlightPaths(
  mapView: WorldMapView,
  mission: MissionState,
): SantaFlightPaths {
  let tripPath = '';
  if (mission.phase === 'complete') {
    tripPath = mapView.buildGeodesicPath(mission.routeWaypoints.map((w) => [w.lon, w.lat]));
  } else if (mission.phase === 'airborne') {
    const passedCoords: Array<[number, number]> = mission.routeWaypoints
      .filter((w) => w.progress <= mission.routeProgress)
      .map((w) => [w.lon, w.lat]);
    passedCoords.push([mission.sleigh.lon, mission.sleigh.lat]);
    tripPath = mapView.buildGeodesicPath(passedCoords);
  }

  const nextDest = mission.nextWaypoints[0] ?? null;
  if (!nextDest) {
    return {
      tripPath,
      nextLegPath: '',
      nextDestinationPoint: null,
    };
  }

  const nextLegPath = mapView.buildGeodesicPath([
    [mission.sleigh.lon, mission.sleigh.lat],
    [nextDest.lon, nextDest.lat],
  ]);

  return {
    tripPath,
    nextLegPath,
    nextDestinationPoint: mapView.project(nextDest.lon, nextDest.lat),
  };
}
