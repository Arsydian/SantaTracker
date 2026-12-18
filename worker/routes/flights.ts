/**
 * Cloudflare Worker route handler for `/api/flights`.
 * Queries airplanes.live as primary ADS-B feed with adsb.lol fallback,
 * normalizes aircraft records, and caches results for 8 seconds at the edge.
 */

import {
  type FlightsApiResponse,
  type NormalizedAircraft,
  jsonResponse,
  logEvent,
  parseLatLon,
} from '../types';

interface RawAdsbAircraft {
  hex?: string;
  flight?: string;
  t?: string;
  r?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | 'ground';
  alt_geom?: number;
  gs?: number;
  track?: number;
  baro_rate?: number;
  geom_rate?: number;
  squawk?: string;
  category?: string;
  seen?: number;
}

interface RawAdsbResponse {
  ac?: RawAdsbAircraft[];
}

const MAX_AIRCRAFT = 150;
const CACHE_TTL_SECONDS = 8;
const UPSTREAM_TIMEOUT_MS = 6000;

/**
 * Normalizes a raw ADS-B v2 aircraft record into our strict frontend contract.
 */
function normalizeAircraft(raw: RawAdsbAircraft): NormalizedAircraft | null {
  if (typeof raw.lat !== 'number' || typeof raw.lon !== 'number') {
    return null;
  }
  if (!Number.isFinite(raw.lat) || !Number.isFinite(raw.lon)) {
    return null;
  }

  const onGround = raw.alt_baro === 'ground';
  let altitudeFt: number | null = null;
  if (onGround) {
    altitudeFt = 0;
  } else if (typeof raw.alt_baro === 'number' && Number.isFinite(raw.alt_baro)) {
    altitudeFt = Math.round(raw.alt_baro);
  } else if (typeof raw.alt_geom === 'number' && Number.isFinite(raw.alt_geom)) {
    altitudeFt = Math.round(raw.alt_geom);
  }

  const callsign = (raw.flight ?? '').trim() || (raw.r ?? '').trim() || (raw.hex ?? 'UNKN').toUpperCase();
  const verticalRate =
    typeof raw.baro_rate === 'number' && Number.isFinite(raw.baro_rate)
      ? Math.round(raw.baro_rate)
      : typeof raw.geom_rate === 'number' && Number.isFinite(raw.geom_rate)
        ? Math.round(raw.geom_rate)
        : null;

  return {
    hex: (raw.hex ?? '000000').toLowerCase(),
    callsign,
    type: (raw.t ?? '').trim() || 'UNKN',
    registration: (raw.r ?? '').trim(),
    lat: raw.lat,
    lon: raw.lon,
    altitudeFt,
    groundSpeedKt: typeof raw.gs === 'number' && Number.isFinite(raw.gs) ? Math.round(raw.gs) : null,
    trackDeg: typeof raw.track === 'number' && Number.isFinite(raw.track) ? Math.round(raw.track) % 360 : null,
    verticalRateFpm: verticalRate,
    squawk: raw.squawk ? String(raw.squawk).trim() : null,
    category: raw.category ? String(raw.category).trim() : null,
    seenSec: typeof raw.seen === 'number' && Number.isFinite(raw.seen) ? Number(raw.seen.toFixed(1)) : null,
    onGround,
  };
}

/**
 * Fetches and parses an upstream ADS-B v2 endpoint with an abort timeout.
 */
async function fetchAdsbFeed(endpointUrl: string): Promise<NormalizedAircraft[]> {
  const response = await fetch(endpointUrl, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'NORAD66-SantaTracker/0.1.0',
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Upstream HTTP ${response.status}`);
  }

  const data = (await response.json()) as RawAdsbResponse;
  const list = Array.isArray(data.ac) ? data.ac : [];
  const normalized: NormalizedAircraft[] = [];
  for (const item of list) {
    const clean = normalizeAircraft(item);
    if (clean) {
      normalized.push(clean);
      if (normalized.length >= MAX_AIRCRAFT) {
        break;
      }
    }
  }
  return normalized;
}

/**
 * Handles GET `/api/flights?lat=...&lon=...&radius=...`.
 */
export async function handleFlightsRequest(
  request: Request,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const coords = parseLatLon(url);
  if (!coords) {
    return jsonResponse(
      {
        ok: false,
        source: 'unavailable',
        fetchedAt: new Date().toISOString(),
        center: { lat: 0, lon: 0 },
        radiusNm: 50,
        count: 0,
        aircraft: [],
        error: 'Invalid or missing lat/lon query parameters',
      } satisfies FlightsApiResponse,
      400,
    );
  }

  const radiusRaw = url.searchParams.get('radius');
  const parsedRadius = radiusRaw ? Number(radiusRaw) : 50;
  if (!Number.isFinite(parsedRadius) || parsedRadius < 5 || parsedRadius > 250) {
    return jsonResponse(
      {
        ok: false,
        source: 'unavailable',
        fetchedAt: new Date().toISOString(),
        center: coords,
        radiusNm: 50,
        count: 0,
        aircraft: [],
        error: 'Radius must be between 5 and 250 NM',
      } satisfies FlightsApiResponse,
      400,
    );
  }

  // Round to 2 decimal places (~1.1 km) so nearby polling requests share the edge cache.
  const roundedLat = Number(coords.lat.toFixed(2));
  const roundedLon = Number(coords.lon.toFixed(2));
  const radiusNm = Math.round(parsedRadius);

  const cacheKeyUrl = new URL(request.url);
  cacheKeyUrl.searchParams.set('lat', roundedLat.toFixed(2));
  cacheKeyUrl.searchParams.set('lon', roundedLon.toFixed(2));
  cacheKeyUrl.searchParams.set('radius', String(radiusNm));
  const cacheKey = new Request(cacheKeyUrl.toString(), { method: 'GET' });

  const edgeCache = (caches as unknown as { default?: Cache }).default;
  if (edgeCache) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      logEvent('warn', 'flights_cache_read_failed', { message: String(err) });
    }
  }

  const primaryUrl = `https://api.airplanes.live/v2/point/${roundedLat}/${roundedLon}/${radiusNm}`;
  const fallbackUrl = `https://api.adsb.lol/v2/point/${roundedLat}/${roundedLon}/${radiusNm}`;

  let aircraft: NormalizedAircraft[] = [];
  let source: FlightsApiResponse['source'] = 'unavailable';

  try {
    aircraft = await fetchAdsbFeed(primaryUrl);
    source = 'airplanes.live';
  } catch (primaryErr) {
    logEvent('warn', 'flights_primary_failed', {
      provider: 'airplanes.live',
      error: String(primaryErr),
    });

    try {
      aircraft = await fetchAdsbFeed(fallbackUrl);
      source = 'adsb.lol';
    } catch (fallbackErr) {
      logEvent('error', 'flights_all_providers_failed', {
        primaryError: String(primaryErr),
        fallbackError: String(fallbackErr),
      });
      return jsonResponse(
        {
          ok: false,
          source: 'unavailable',
          fetchedAt: new Date().toISOString(),
          center: { lat: roundedLat, lon: roundedLon },
          radiusNm,
          count: 0,
          aircraft: [],
          error: 'Upstream ADS-B feeds are temporarily unavailable',
        } satisfies FlightsApiResponse,
        502,
      );
    }
  }

  const payload: FlightsApiResponse = {
    ok: true,
    source,
    fetchedAt: new Date().toISOString(),
    center: { lat: roundedLat, lon: roundedLon },
    radiusNm,
    count: aircraft.length,
    aircraft,
  };

  logEvent('info', 'flights_fetched', {
    source,
    count: aircraft.length,
    radiusNm,
  });

  const response = jsonResponse(payload, 200, `public, max-age=${CACHE_TTL_SECONDS}`);

  if (edgeCache) {
    ctx.waitUntil(
      edgeCache.put(cacheKey, response.clone()).catch((err) => {
        logEvent('warn', 'flights_cache_write_failed', { message: String(err) });
      }),
    );
  }

  return response;
}
