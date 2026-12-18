/**
 * Cloudflare Worker route handler for `/api/flights`.
 * Queries a 4-provider ADS-B fallback chain (adsb.lol -> adsb.fi -> OpenSky -> airplanes.live),
 * normalizes aircraft records, and caches results for 12 seconds at the edge.
 */

import { sampleSpatialContacts } from '../../src/lib/radarSample';
import {
  type FlightFeedSource,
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
  aircraft?: RawAdsbAircraft[];
}

type OpenSkyStateTuple = [
  string, // 0: icao24 hex
  string | null, // 1: callsign
  string, // 2: origin_country
  number | null, // 3: time_position
  number, // 4: last_contact
  number | null, // 5: longitude
  number | null, // 6: latitude
  number | null, // 7: baro_altitude (meters)
  boolean, // 8: on_ground
  number | null, // 9: velocity (m/s)
  number | null, // 10: true_track (deg)
  number | null, // 11: vertical_rate (m/s)
  number[] | null, // 12: sensors
  number | null, // 13: geo_altitude (meters)
  string | null, // 14: squawk
  boolean, // 15: spi
  number, // 16: position_source
  number?, // 17: category (optional)
];

interface RawOpenSkyResponse {
  time?: number;
  states?: OpenSkyStateTuple[] | null;
}

const MAX_AIRCRAFT = 320;
const CACHE_TTL_SECONDS = 12;
const UPSTREAM_TIMEOUT_MS = 5500;

/**
 * Normalizes a raw ADS-B v2 aircraft record (used by adsb.lol, adsb.fi, airplanes.live).
 */
function normalizeAdsbAircraft(raw: RawAdsbAircraft): NormalizedAircraft | null {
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

  const callsign =
    (raw.flight ?? '').trim() || (raw.r ?? '').trim() || (raw.hex ?? 'UNKN').toUpperCase();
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
    trackDeg:
      typeof raw.track === 'number' && Number.isFinite(raw.track)
        ? Math.round(raw.track) % 360
        : null,
    verticalRateFpm: verticalRate,
    squawk: raw.squawk ? String(raw.squawk).trim() : null,
    category: raw.category ? String(raw.category).trim() : null,
    seenSec:
      typeof raw.seen === 'number' && Number.isFinite(raw.seen) ? Number(raw.seen.toFixed(1)) : null,
    onGround,
  };
}

/**
 * Fetches an ADS-B v2 JSON feed supporting both `ac` (adsb.lol/airplanes.live)
 * and `aircraft` (adsb.fi) array keys.
 */
async function fetchAdsbV2Feed(endpointUrl: string): Promise<NormalizedAircraft[]> {
  const response = await fetch(endpointUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = (await response.json()) as RawAdsbResponse;
  const list = Array.isArray(data.ac)
    ? data.ac
    : Array.isArray(data.aircraft)
      ? data.aircraft
      : [];

  const normalized: NormalizedAircraft[] = [];
  for (const item of list) {
    const clean = normalizeAdsbAircraft(item);
    if (clean) {
      normalized.push(clean);
    }
  }
  return normalized;
}

/**
 * Maps OpenSky numeric emitter category to ADS-B A-category code for consistent tagging.
 */
function mapOpenSkyCategory(cat?: number): string | null {
  if (cat === 2) return 'A1';
  if (cat === 3) return 'A2';
  if (cat === 4 || cat === 5) return 'A3';
  if (cat === 6) return 'A5';
  if (cat === 8) return 'A7';
  return null;
}

/**
 * Fetches live state vectors inside a lat/lon bounding box from OpenSky Network.
 */
async function fetchOpenSkyFeed(
  lat: number,
  lon: number,
  radiusNm: number,
): Promise<NormalizedAircraft[]> {
  const dLat = radiusNm / 60;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const dLon = radiusNm / (60 * cosLat);

  const lamin = Math.max(-90, lat - dLat).toFixed(4);
  const lamax = Math.min(90, lat + dLat).toFixed(4);
  const lomin = Math.max(-180, lon - dLon).toFixed(4);
  const lomax = Math.min(180, lon + dLon).toFixed(4);

  const url = `https://opensky-network.org/api/states/all?lamin=${lamin}&lomin=${lomin}&lamax=${lamax}&lomax=${lomax}`;
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = (await response.json()) as RawOpenSkyResponse;
  const states = Array.isArray(data.states) ? data.states : [];
  const normalized: NormalizedAircraft[] = [];

  for (const s of states) {
    const sLon = s[5];
    const sLat = s[6];
    if (typeof sLat !== 'number' || typeof sLon !== 'number') continue;
    if (!Number.isFinite(sLat) || !Number.isFinite(sLon)) continue;

    const onGround = Boolean(s[8]);
    const altM = s[7] ?? s[13];
    const altitudeFt = onGround
      ? 0
      : typeof altM === 'number' && Number.isFinite(altM)
        ? Math.round(altM * 3.28084)
        : null;

    const hex = (s[0] ?? '000000').toLowerCase();
    const callsign = (s[1] ?? '').trim() || hex.toUpperCase();

    normalized.push({
      hex,
      callsign,
      type: 'ADS-B',
      registration: '',
      lat: sLat,
      lon: sLon,
      altitudeFt,
      groundSpeedKt:
        typeof s[9] === 'number' && Number.isFinite(s[9]) ? Math.round(s[9] * 1.94384) : null,
      trackDeg:
        typeof s[10] === 'number' && Number.isFinite(s[10]) ? Math.round(s[10]) % 360 : null,
      verticalRateFpm:
        typeof s[11] === 'number' && Number.isFinite(s[11]) ? Math.round(s[11] * 196.85) : null,
      squawk: s[14] ? String(s[14]).trim() : null,
      category: mapOpenSkyCategory(s[17]),
      seenSec: null,
      onGround,
    });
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

  const providers: Array<{ name: Exclude<FlightFeedSource, 'unavailable'>; run: () => Promise<NormalizedAircraft[]> }> = [
    {
      name: 'adsb.lol',
      run: () => fetchAdsbV2Feed(`https://api.adsb.lol/v2/point/${roundedLat}/${roundedLon}/${radiusNm}`),
    },
    {
      name: 'adsb.fi',
      run: () =>
        fetchAdsbV2Feed(
          `https://opendata.adsb.fi/api/v2/lat/${roundedLat}/lon/${roundedLon}/dist/${radiusNm}`,
        ),
    },
    {
      name: 'opensky',
      run: () => fetchOpenSkyFeed(roundedLat, roundedLon, radiusNm),
    },
    {
      name: 'airplanes.live',
      run: () =>
        fetchAdsbV2Feed(`https://api.airplanes.live/v2/point/${roundedLat}/${roundedLon}/${radiusNm}`),
    },
  ];

  let aircraft: NormalizedAircraft[] = [];
  let source: FlightFeedSource = 'unavailable';
  const providerErrors: string[] = [];

  for (const provider of providers) {
    try {
      aircraft = await provider.run();
      source = provider.name;
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      providerErrors.push(`${provider.name}: ${msg}`);
      logEvent('warn', 'flights_provider_failed', {
        provider: provider.name,
        error: msg,
      });
    }
  }

  if (source === 'unavailable') {
    logEvent('error', 'flights_all_providers_failed', { providerErrors });
    return jsonResponse(
      {
        ok: false,
        source: 'unavailable',
        fetchedAt: new Date().toISOString(),
        center: { lat: roundedLat, lon: roundedLon },
        radiusNm,
        count: 0,
        aircraft: [],
        error: `All upstream ADS-B feeds unavailable (${providerErrors.join('; ')})`,
        providerErrors,
      } satisfies FlightsApiResponse,
      502,
    );
  }

  const sampled = sampleSpatialContacts(
    aircraft,
    roundedLat,
    roundedLon,
    radiusNm,
    MAX_AIRCRAFT,
  );

  const payload: FlightsApiResponse = {
    ok: true,
    source,
    fetchedAt: new Date().toISOString(),
    center: { lat: roundedLat, lon: roundedLon },
    radiusNm,
    count: sampled.length,
    aircraft: sampled,
  };

  logEvent('info', 'flights_fetched', {
    source,
    rawCount: aircraft.length,
    count: sampled.length,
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
