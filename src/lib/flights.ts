/**
 * Client-side ADS-B flight fetcher with direct browser CORS fallback when Worker
 * egress IPs are temporarily rate-limited, plus NORAD contact classification helpers.
 */

import type { AircraftContact } from '../types/telemetry';
import { bearingDeg, haversineNm } from './geo';
import { sampleSpatialContacts } from './radarSample';

export type ClientFlightSource =
  | 'adsb.lol'
  | 'adsb.fi'
  | 'opensky'
  | 'airplanes.live'
  | 'unavailable';

export interface FlightFetchResult {
  source: ClientFlightSource;
  fetchedAt: string;
  aircraft: AircraftContact[];
}

interface RawAircraftPayload {
  hex?: string;
  flight?: string;
  callsign?: string;
  t?: string;
  type?: string;
  r?: string;
  registration?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  altitudeFt?: number | null;
  gs?: number;
  groundSpeedKt?: number | null;
  track?: number;
  trackDeg?: number | null;
  baro_rate?: number;
  verticalRateFpm?: number | null;
  squawk?: string | null;
  category?: string | null;
  seen?: number;
  seenSec?: number | null;
  onGround?: boolean;
}

interface RawWorkerFlightsResponse {
  ok: boolean;
  source: ClientFlightSource;
  fetchedAt: string;
  aircraft: RawAircraftPayload[];
  error?: string;
  providerErrors?: string[];
}

interface RawDirectAdsbResponse {
  ac?: RawAircraftPayload[];
  aircraft?: RawAircraftPayload[];
}

/**
 * Assigns a playful NORAD airspace contact classification tag based on ADS-B emitter category.
 */
export function classifyAircraft(
  category: string | null,
  altitudeFt: number | null,
  onGround: boolean,
): string {
  if (onGround) return 'GROUND OPS';
  if (category === 'A7') return 'ROTORCRAFT';
  if (category === 'A5' || category === 'A4') return 'HEAVY JET';
  if (category === 'A3') return 'COMMERCIAL';
  if (category === 'A1' || category === 'A2') return 'LIGHT / GA';
  if (category === 'B1' || category === 'B2') return 'GLIDER / UAV';
  if (altitudeFt !== null && altitudeFt > 38000) return 'HIGH ALT';
  return 'NON-SLEIGH';
}

/**
 * Enriches normalized aircraft objects with distance and bearing from the user's sector.
 */
function enrichContacts(
  originLat: number,
  originLon: number,
  radiusNm: number,
  list: RawAircraftPayload[],
): AircraftContact[] {
  const contacts: AircraftContact[] = [];
  for (const ac of list) {
    if (typeof ac.lat !== 'number' || typeof ac.lon !== 'number') continue;
    if (!Number.isFinite(ac.lat) || !Number.isFinite(ac.lon)) continue;

    const onGround = Boolean(ac.onGround || ac.alt_baro === 'ground');
    const altitudeFt =
      ac.altitudeFt !== undefined
        ? ac.altitudeFt
        : onGround
          ? 0
          : typeof ac.alt_baro === 'number'
            ? Math.round(ac.alt_baro)
            : typeof ac.alt_geom === 'number'
              ? Math.round(ac.alt_geom)
              : null;

    const hex = (ac.hex ?? '000000').toLowerCase();
    const callsign =
      (ac.callsign ?? ac.flight ?? '').trim() ||
      (ac.registration ?? ac.r ?? '').trim() ||
      hex.toUpperCase();
    const category = ac.category ? String(ac.category).trim() : null;
    const distanceNm = haversineNm(originLat, originLon, ac.lat, ac.lon);
    const bearing = bearingDeg(originLat, originLon, ac.lat, ac.lon);

    contacts.push({
      hex,
      callsign,
      type: (ac.type ?? ac.t ?? '').trim() || 'UNKN',
      registration: (ac.registration ?? ac.r ?? '').trim(),
      lat: ac.lat,
      lon: ac.lon,
      altitudeFt,
      groundSpeedKt:
        ac.groundSpeedKt !== undefined
          ? ac.groundSpeedKt
          : typeof ac.gs === 'number'
            ? Math.round(ac.gs)
            : null,
      trackDeg:
        ac.trackDeg !== undefined
          ? ac.trackDeg
          : typeof ac.track === 'number'
            ? Math.round(ac.track) % 360
            : null,
      verticalRateFpm:
        ac.verticalRateFpm !== undefined
          ? ac.verticalRateFpm
          : typeof ac.baro_rate === 'number'
            ? Math.round(ac.baro_rate)
            : null,
      squawk: ac.squawk ? String(ac.squawk).trim() : null,
      category,
      seenSec:
        ac.seenSec !== undefined
          ? ac.seenSec
          : typeof ac.seen === 'number'
            ? Number(ac.seen.toFixed(1))
            : null,
      onGround,
      distanceNm,
      bearingDeg: bearing,
      noradTag: classifyAircraft(category, altitudeFt, onGround),
    });
  }

  return sampleSpatialContacts(contacts, originLat, originLon, radiusNm, 320);
}

/**
 * Direct browser CORS fallback when the Cloudflare Worker edge IP hits upstream 403/502.
 */
async function fetchDirectFallback(
  lat: number,
  lon: number,
  radiusNm: number,
  signal?: AbortSignal,
): Promise<FlightFetchResult> {
  const rLat = Number(lat.toFixed(2));
  const rLon = Number(lon.toFixed(2));
  const rad = Math.round(radiusNm);

  const candidates: Array<{ source: ClientFlightSource; url: string }> = [
    {
      source: 'airplanes.live',
      url: `https://api.airplanes.live/v2/point/${rLat}/${rLon}/${rad}`,
    },
    {
      source: 'adsb.fi',
      url: `https://opendata.adsb.fi/api/v2/lat/${rLat}/lon/${rLon}/dist/${rad}`,
    },
  ];

  for (const candidate of candidates) {
    try {
      const mergedSignal = signal
        ? AbortSignal.any([signal, AbortSignal.timeout(5000)])
        : AbortSignal.timeout(5000);
      const res = await fetch(candidate.url, { signal: mergedSignal });
      if (!res.ok) continue;
      const body = (await res.json()) as RawDirectAdsbResponse;
      const rawList = Array.isArray(body.ac)
        ? body.ac
        : Array.isArray(body.aircraft)
          ? body.aircraft
          : [];
      return {
        source: candidate.source,
        fetchedAt: new Date().toISOString(),
        aircraft: enrichContacts(lat, lon, radiusNm, rawList),
      };
    } catch {
      // Try next direct fallback.
    }
  }

  throw new Error('All live ADS-B feeds unreachable');
}

/**
 * Fetches live local ADS-B aircraft from `/api/flights` with direct CORS fallback.
 */
export async function fetchFlights(
  lat: number,
  lon: number,
  radiusNm: number,
  signal?: AbortSignal,
): Promise<FlightFetchResult> {
  const params = new URLSearchParams({
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
    radius: String(radiusNm),
  });

  let workerErrorDetail = '';
  try {
    const res = await fetch(`/api/flights?${params.toString()}`, { signal });
    const data = (await res.json()) as RawWorkerFlightsResponse;
    if (res.ok && data.ok) {
      return {
        source: data.source,
        fetchedAt: data.fetchedAt,
        aircraft: enrichContacts(lat, lon, radiusNm, data.aircraft),
      };
    }
    workerErrorDetail = data.error ?? `HTTP ${res.status}`;
  } catch (err) {
    if (signal?.aborted) throw err;
    workerErrorDetail = err instanceof Error ? err.message : 'Worker unreachable';
  }

  try {
    return await fetchDirectFallback(lat, lon, radiusNm, signal);
  } catch {
    throw new Error(workerErrorDetail || 'ADS-B feeds unavailable');
  }
}

/**
 * Formats altitude in feet as Flight Level (`FL350`) above 18,000 ft or feet below.
 */
export function formatAltitude(altitudeFt: number | null, onGround: boolean): string {
  if (onGround || altitudeFt === 0) return 'GND';
  if (altitudeFt === null) return '---';
  if (altitudeFt >= 18000) {
    return `FL${String(Math.round(altitudeFt / 100)).padStart(3, '0')}`;
  }
  return `${altitudeFt.toLocaleString()} FT`;
}

/**
 * Formats ground speed in knots.
 */
export function formatSpeedKt(groundSpeedKt: number | null): string {
  if (groundSpeedKt === null) return '---';
  return `${groundSpeedKt} KT`;
}
