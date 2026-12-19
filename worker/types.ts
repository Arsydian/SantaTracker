/**
 * Shared TypeScript types and structured JSON logger for the Cloudflare Worker API proxy.
 */

export type FlightFeedSource =
  | 'adsb.lol'
  | 'avioadsb'
  | 'adsb.fi'
  | 'opensky'
  | 'airplanes.live'
  | 'unavailable';

export interface FlightsSecretsEnv {
  ADSB_LOL_API_KEY?: string;
  AIRPLANES_LIVE_API_KEY?: string;
  AVIOADSB_API_KEY?: string;
  OPENSKY_CLIENT_ID?: string;
  OPENSKY_CLIENT_SECRET?: string;
}

export interface NormalizedAircraft {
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
}

export interface FlightsApiResponse {
  ok: boolean;
  source: FlightFeedSource;
  fetchedAt: string;
  center: { lat: number; lon: number };
  radiusNm: number;
  count: number;
  aircraft: NormalizedAircraft[];
  stale?: boolean;
  retryAfterSec?: number;
  error?: string;
  providerErrors?: string[];
}

export interface HourlyForecastPoint {
  timeIso: string;
  temperatureC: number;
  weatherCode: number;
}

export interface WeatherApiResponse {
  ok: boolean;
  source: 'open-meteo' | 'unavailable';
  fetchedAt: string;
  center: { lat: number; lon: number };
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  snowfallCm: number;
  weatherCode: number;
  weatherLabel: string;
  cloudCoverPct: number;
  windSpeedKt: number;
  windDirectionDeg: number;
  windGustsKt: number;
  visibilityM: number;
  pressureHpa?: number;
  hourlyForecast?: HourlyForecastPoint[];
  error?: string;
}

export interface GeocodeApiResponse {
  ok: boolean;
  town: string | null;
  source: 'bigdatacloud' | 'nominatim' | 'unavailable';
  error?: string;
}

export interface HealthApiResponse {
  ok: boolean;
  service: string;
  version: string;
  timestamp: string;
}

/**
 * Emits a structured JSON log line for Cloudflare Workers Logs & Traces.
 */
export function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  data: Record<string, unknown> = {},
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...data,
  };
  if (level === 'error') {
    console.error(JSON.stringify(payload));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(payload));
  } else {
    console.log(JSON.stringify(payload));
  }
}

/**
 * Builds a standard JSON response with optional cache-control headers.
 */
export function jsonResponse(
  body: unknown,
  status = 200,
  cacheControl = 'no-store',
  extraHeaders?: Record<string, string>,
): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cacheControl,
    ...extraHeaders,
  };
  return new Response(JSON.stringify(body), {
    status,
    headers,
  });
}

/**
 * Parses and validates latitude/longitude query parameters.
 */
export function parseLatLon(url: URL): { lat: number; lon: number } | null {
  const latRaw = url.searchParams.get('lat');
  const lonRaw = url.searchParams.get('lon');
  if (latRaw === null || lonRaw === null || latRaw.trim() === '' || lonRaw.trim() === '') {
    return null;
  }
  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return null;
  }
  return { lat, lon };
}
