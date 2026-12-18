/**
 * Client-side ADS-B flight fetcher and NORAD aircraft classification helpers.
 */

import type { AircraftContact } from '../types/telemetry';
import { bearingDeg, haversineNm } from './geo';

export interface FlightFetchResult {
  source: 'airplanes.live' | 'adsb.lol' | 'unavailable';
  fetchedAt: string;
  aircraft: AircraftContact[];
}

interface RawWorkerFlightsResponse {
  ok: boolean;
  source: 'airplanes.live' | 'adsb.lol' | 'unavailable';
  fetchedAt: string;
  aircraft: Array<{
    hex: string;
    callsign: string;
    type: string;
    registration: string;
    lat: number;
    lon: number;
    altitudeFt: number | null;
    groundSpeedKt: number | null;
    trackDeg: number | null;
    verticalRateFpm: number | null;
    squawk: string | null;
    category: string | null;
    seenSec: number | null;
    onGround: boolean;
  }>;
  error?: string;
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
 * Fetches live local ADS-B aircraft from the Cloudflare Worker `/api/flights` proxy.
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

  const res = await fetch(`/api/flights?${params.toString()}`, { signal });
  if (!res.ok) {
    throw new Error(`Flight feed HTTP ${res.status}`);
  }

  const data = (await res.json()) as RawWorkerFlightsResponse;
  if (!data.ok) {
    throw new Error(data.error ?? 'Flight feed error');
  }

  const enriched: AircraftContact[] = data.aircraft
    .map((ac) => {
      const distanceNm = haversineNm(lat, lon, ac.lat, ac.lon);
      const bearing = bearingDeg(lat, lon, ac.lat, ac.lon);
      return {
        ...ac,
        distanceNm,
        bearingDeg: bearing,
        noradTag: classifyAircraft(ac.category, ac.altitudeFt, ac.onGround),
      };
    })
    .sort((a, b) => a.distanceNm - b.distanceNm);

  return {
    source: data.source,
    fetchedAt: data.fetchedAt,
    aircraft: enriched,
  };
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
