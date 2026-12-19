/**
 * Client-side ADS-B flight fetcher with direct browser CORS fallback (AvioADSB)
 * when Worker egress IPs are temporarily rate-limited, plus NORAD contact classification.
 */

import type { AircraftContact } from '../types/telemetry';
import { bearingDeg, haversineNm } from './geo';
import { sampleSpatialContacts } from './radarSample';

export type ClientFlightSource =
  | 'adsb.lol'
  | 'avioadsb'
  | 'adsb.fi'
  | 'opensky'
  | 'airplanes.live'
  | 'unavailable';

export interface FlightFetchResult {
  source: ClientFlightSource;
  fetchedAt: string;
  aircraft: AircraftContact[];
  stale?: boolean;
  directFallback?: boolean;
}

export class FlightFetchError extends Error {
  readonly retryAfterSec?: number;

  constructor(message: string, retryAfterSec?: number) {
    super(message);
    this.name = 'FlightFetchError';
    this.retryAfterSec = retryAfterSec;
  }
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
  stale?: boolean;
  retryAfterSec?: number;
  error?: string;
  providerErrors?: string[];
}

interface RawDirectAdsbResponse {
  ac?: RawAircraftPayload[];
  aircraft?: RawAircraftPayload[];
}

let directFallbackCooldownUntil = 0;

/**
 * Resets module-level direct fallback cooldown state (intended for unit tests).
 */
export function resetClientFlightState(): void {
  directFallbackCooldownUntil = 0;
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseRetryAfterHeader(headers: Headers): number | undefined {
  const retryAfter = headers.get('Retry-After');
  if (retryAfter) {
    const trimmed = retryAfter.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric >= 0) {
      return Math.ceil(numeric);
    }
    const parsedDate = Date.parse(trimmed);
    if (Number.isFinite(parsedDate)) {
      return Math.max(0, Math.ceil((parsedDate - Date.now()) / 1000));
    }
  }

  const rateLimitReset = headers.get('X-RateLimit-Reset');
  if (rateLimitReset) {
    const numeric = Number(rateLimitReset.trim());
    if (Number.isFinite(numeric) && numeric > 0) {
      if (numeric > 1_000_000_000) {
        return Math.max(0, Math.ceil(numeric - Date.now() / 1000));
      }
      return Math.ceil(numeric);
    }
  }

  return undefined;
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
 * Direct browser CORS fallback via AvioADSB when the Worker proxy returns 502/503.
 * Uses the viewer's residential IP and enforces a cooldown on 429/403 responses.
 */
async function fetchDirectFallback(
  lat: number,
  lon: number,
  radiusNm: number,
  signal?: AbortSignal,
): Promise<FlightFetchResult> {
  if (Date.now() < directFallbackCooldownUntil) {
    throw new Error('Direct ADS-B fallback cooling down');
  }

  const rLat = Number(lat.toFixed(1));
  const rLon = Number(lon.toFixed(1));
  const rad = Math.min(Math.round(radiusNm), 100);
  const url = `https://avioadsb.org/v1/point/${rLat}/${rLon}/${rad}`;

  const mergedSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(5000)])
    : AbortSignal.timeout(5000);

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: mergedSignal,
  });

  if (!res.ok) {
    if (res.status === 429 || res.status === 403) {
      const retrySec = parseRetryAfterHeader(res.headers) ?? (res.status === 403 ? 600 : 120);
      const clampedSec = clampNumber(retrySec, 60, 900);
      directFallbackCooldownUntil = Date.now() + clampedSec * 1000;
    }
    throw new Error(`AvioADSB HTTP ${res.status}`);
  }

  const body = (await res.json()) as RawDirectAdsbResponse;
  const rawList = Array.isArray(body.ac)
    ? body.ac
    : Array.isArray(body.aircraft)
      ? body.aircraft
      : [];

  return {
    source: 'avioadsb',
    fetchedAt: new Date().toISOString(),
    aircraft: enrichContacts(lat, lon, radiusNm, rawList),
    directFallback: true,
  };
}

/**
 * Fetches live local ADS-B aircraft from `/api/flights` with AvioADSB CORS fallback.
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
  let workerRetryAfterSec: number | undefined;
  try {
    const res = await fetch(`/api/flights?${params.toString()}`, { signal });
    const headerRetryAfter = parseRetryAfterHeader(res.headers);
    const data = (await res.json()) as RawWorkerFlightsResponse;
    if (res.ok && data.ok) {
      return {
        source: data.source,
        fetchedAt: data.fetchedAt,
        aircraft: enrichContacts(lat, lon, radiusNm, data.aircraft),
        stale: Boolean(data.stale),
      };
    }
    workerRetryAfterSec =
      typeof data.retryAfterSec === 'number' && Number.isFinite(data.retryAfterSec)
        ? data.retryAfterSec
        : headerRetryAfter;
    workerErrorDetail = data.error ?? `HTTP ${res.status}`;
  } catch (err) {
    if (signal?.aborted) throw err;
    workerErrorDetail = err instanceof Error ? err.message : 'Worker unreachable';
  }

  try {
    return await fetchDirectFallback(lat, lon, radiusNm, signal);
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new FlightFetchError(
      workerErrorDetail || 'ADS-B feeds unavailable',
      workerRetryAfterSec,
    );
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
