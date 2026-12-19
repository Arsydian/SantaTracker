/**
 * Cloudflare Worker route handler for `/api/flights`.
 * Queries a resilient multi-provider ADS-B chain (optional keyed feeds first, then
 * adsb.lol -> AvioADSB -> OpenSky -> adsb.fi) with per-provider circuit breakers,
 * coarsened edge caching, stale-cache fallback, and optional OpenSky OAuth2 support.
 */

import { sampleSpatialContacts } from '../../src/lib/radarSample';
import {
  type FlightFeedSource,
  type FlightsApiResponse,
  type FlightsSecretsEnv,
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

interface OpenSkyTokenResponse {
  access_token?: string;
  expires_in?: number;
}

interface ProviderCooldownEntry {
  until: number;
  reason: string;
}

interface FlightProvider {
  name: Exclude<FlightFeedSource, 'unavailable'>;
  run: () => Promise<NormalizedAircraft[]>;
}

const MAX_AIRCRAFT = 320;
const CACHE_TTL_SECONDS = 30;
const STALE_CACHE_TTL_SECONDS = 600;
const UPSTREAM_TIMEOUT_MS = 4500;
const OPENSKY_ANON_TIMEOUT_MS = 3500;
const USER_AGENT = 'NORAD66-SantaTracker/1.5 (+https://santatrack.arsydian.com)';
const OPENSKY_TOKEN_URL =
  'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';

const providerCooldowns = new Map<string, ProviderCooldownEntry>();
let openSkyTokenCache: { token: string; expiresAt: number } | null = null;

/**
 * Clears in-isolate provider cooldowns and cached OAuth2 tokens (intended for unit tests).
 */
export function resetFlightProviderState(): void {
  providerCooldowns.clear();
  openSkyTokenCache = null;
}

class UpstreamHttpError extends Error {
  readonly status?: number;
  readonly retryAfterSec?: number;
  readonly isTimeout?: boolean;

  constructor(
    message: string,
    options: { status?: number; retryAfterSec?: number; isTimeout?: boolean } = {},
  ) {
    super(message);
    this.name = 'UpstreamHttpError';
    this.status = options.status;
    this.retryAfterSec = options.retryAfterSec;
    this.isTimeout = options.isTimeout;
  }
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseRetryAfterSeconds(headers: Headers): number | undefined {
  const retryAfter = headers.get('Retry-After');
  if (retryAfter) {
    const trimmed = retryAfter.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric >= 0) {
      return Math.ceil(numeric);
    }
    const parsedDate = Date.parse(trimmed);
    if (Number.isFinite(parsedDate)) {
      const deltaSec = Math.ceil((parsedDate - Date.now()) / 1000);
      return Math.max(0, deltaSec);
    }
  }

  const rateLimitReset = headers.get('x-ratelimit-reset');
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

function isTimeoutError(err: unknown): boolean {
  if (err instanceof UpstreamHttpError && err.isTimeout) return true;
  if (err instanceof Error) {
    return (
      err.name === 'TimeoutError' ||
      err.name === 'AbortError' ||
      /timeout|aborted/i.test(err.message)
    );
  }
  return false;
}

function computeCooldownSeconds(err: unknown): number {
  if (err instanceof UpstreamHttpError) {
    if (err.status === 429) {
      return Math.round(clampNumber(err.retryAfterSec ?? 120, 60, 900));
    }
    if (err.status === 401 || err.status === 403) {
      return 600;
    }
    if (err.isTimeout) {
      return 120;
    }
    if (err.status !== undefined && err.status >= 500) {
      return 60;
    }
  }
  if (isTimeoutError(err)) {
    return 120;
  }
  return err instanceof TypeError ? 120 : 60;
}

function getEdgeCache(): Cache | undefined {
  if (typeof caches === 'undefined') return undefined;
  return (caches as unknown as { default?: Cache }).default;
}

/**
 * Normalizes a raw ADS-B v2 aircraft record (used by adsb.lol, AvioADSB, adsb.fi, airplanes.live).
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
 * Fetches an ADS-B v2 JSON feed supporting both `ac` (adsb.lol/AvioADSB/airplanes.live)
 * and `aircraft` (adsb.fi) array keys.
 */
async function fetchAdsbV2Feed(
  endpointUrl: string,
  extraHeaders: Record<string, string> = {},
): Promise<NormalizedAircraft[]> {
  const response = await fetch(endpointUrl, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    const retryAfterSec = parseRetryAfterSeconds(response.headers);
    await response.body?.cancel().catch(() => {});
    throw new UpstreamHttpError(`HTTP ${response.status}`, {
      status: response.status,
      retryAfterSec,
    });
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

async function getOpenSkyBearerToken(
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const now = Date.now();
  if (openSkyTokenCache && now < openSkyTokenCache.expiresAt) {
    return openSkyTokenCache.token;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const response = await fetch(OPENSKY_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: body.toString(),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    const retryAfterSec = parseRetryAfterSeconds(response.headers);
    await response.body?.cancel().catch(() => {});
    throw new UpstreamHttpError(`OAuth2 token HTTP ${response.status}`, {
      status: response.status,
      retryAfterSec,
    });
  }

  const tokenData = (await response.json()) as OpenSkyTokenResponse;
  const token = tokenData.access_token?.trim();
  if (!token) {
    throw new UpstreamHttpError('OAuth2 response missing access_token');
  }

  const ttlSec = Math.max(60, (tokenData.expires_in ?? 1800) - 60);
  openSkyTokenCache = {
    token,
    expiresAt: now + ttlSec * 1000,
  };
  return token;
}

/**
 * Fetches live state vectors inside a lat/lon bounding box from OpenSky Network.
 */
async function fetchOpenSkyFeed(
  lat: number,
  lon: number,
  radiusNm: number,
  clientId?: string,
  clientSecret?: string,
): Promise<NormalizedAircraft[]> {
  const dLat = radiusNm / 60;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const dLon = radiusNm / (60 * cosLat);

  const lamin = Math.max(-90, lat - dLat).toFixed(4);
  const lamax = Math.min(90, lat + dLat).toFixed(4);
  const lomin = Math.max(-180, lon - dLon).toFixed(4);
  const lomax = Math.min(180, lon + dLon).toFixed(4);

  const hasOAuth = Boolean(clientId && clientSecret);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': USER_AGENT,
  };

  if (hasOAuth && clientId && clientSecret) {
    const bearer = await getOpenSkyBearerToken(clientId, clientSecret);
    headers.Authorization = `Bearer ${bearer}`;
  }

  const url = `https://opensky-network.org/api/states/all?lamin=${lamin}&lomin=${lomin}&lamax=${lamax}&lomax=${lomax}`;
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(hasOAuth ? UPSTREAM_TIMEOUT_MS : OPENSKY_ANON_TIMEOUT_MS),
  });

  if (!response.ok) {
    if (response.status === 401) {
      openSkyTokenCache = null;
    }
    const retryAfterSec = parseRetryAfterSeconds(response.headers);
    await response.body?.cancel().catch(() => {});
    throw new UpstreamHttpError(`HTTP ${response.status}`, {
      status: response.status,
      retryAfterSec,
    });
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

function buildProviderChain(
  gridLat: number,
  gridLon: number,
  fetchRadiusNm: number,
  env: Partial<FlightsSecretsEnv>,
): FlightProvider[] {
  const adsbLolKey = env.ADSB_LOL_API_KEY?.trim() || undefined;
  const airplanesLiveKey = env.AIRPLANES_LIVE_API_KEY?.trim() || undefined;
  const avioAdsbKey = env.AVIOADSB_API_KEY?.trim() || undefined;
  const openSkyClientId = env.OPENSKY_CLIENT_ID?.trim() || undefined;
  const openSkyClientSecret = env.OPENSKY_CLIENT_SECRET?.trim() || undefined;
  const hasOpenSkyOAuth = Boolean(openSkyClientId && openSkyClientSecret);

  const avioRadius = avioAdsbKey ? fetchRadiusNm : Math.min(fetchRadiusNm, 100);

  const keyed: FlightProvider[] = [];
  const keyless: FlightProvider[] = [];

  if (adsbLolKey) {
    keyed.push({
      name: 'adsb.lol',
      run: () =>
        fetchAdsbV2Feed(`https://api.adsb.lol/v2/point/${gridLat}/${gridLon}/${fetchRadiusNm}`, {
          'x-api-key': adsbLolKey,
        }),
    });
  }

  if (airplanesLiveKey) {
    keyed.push({
      name: 'airplanes.live',
      run: () =>
        fetchAdsbV2Feed(
          `https://api.airplanes.live/v2/point/${gridLat}/${gridLon}/${fetchRadiusNm}`,
          { 'X-API-Key': airplanesLiveKey },
        ),
    });
  }

  if (avioAdsbKey) {
    keyed.push({
      name: 'avioadsb',
      run: () =>
        fetchAdsbV2Feed(`https://avioadsb.org/v1/point/${gridLat}/${gridLon}/${avioRadius}`, {
          'X-API-Key': avioAdsbKey,
        }),
    });
  }

  if (hasOpenSkyOAuth) {
    keyed.push({
      name: 'opensky',
      run: () =>
        fetchOpenSkyFeed(gridLat, gridLon, fetchRadiusNm, openSkyClientId, openSkyClientSecret),
    });
  }

  if (!adsbLolKey) {
    keyless.push({
      name: 'adsb.lol',
      run: () =>
        fetchAdsbV2Feed(`https://api.adsb.lol/v2/point/${gridLat}/${gridLon}/${fetchRadiusNm}`),
    });
  }

  if (!avioAdsbKey) {
    keyless.push({
      name: 'avioadsb',
      run: () =>
        fetchAdsbV2Feed(`https://avioadsb.org/v1/point/${gridLat}/${gridLon}/${avioRadius}`),
    });
  }

  if (!hasOpenSkyOAuth) {
    keyless.push({
      name: 'opensky',
      run: () => fetchOpenSkyFeed(gridLat, gridLon, fetchRadiusNm),
    });
  }

  keyless.push({
    name: 'adsb.fi',
    run: () =>
      fetchAdsbV2Feed(
        `https://opendata.adsb.fi/api/v2/lat/${gridLat}/lon/${gridLon}/dist/${fetchRadiusNm}`,
      ),
  });

  return [...keyed, ...keyless];
}

/**
 * Handles GET `/api/flights?lat=...&lon=...&radius=...`.
 */
export async function handleFlightsRequest(
  request: Request,
  env: Partial<Env & FlightsSecretsEnv>,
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

  // Coarsen to 0.1 deg (~11 km) and bucket radius so nearby requests share edge cache entries.
  const gridLat = Number(coords.lat.toFixed(1));
  const gridLon = Number(coords.lon.toFixed(1));
  const radiusNm = Math.round(parsedRadius);
  const fetchRadiusNm = radiusNm <= 50 ? 60 : radiusNm <= 100 ? 110 : 250;

  const freshCacheUrl = new URL('/api/flights', url.origin);
  freshCacheUrl.searchParams.set('v', '2');
  freshCacheUrl.searchParams.set('lat', gridLat.toFixed(1));
  freshCacheUrl.searchParams.set('lon', gridLon.toFixed(1));
  freshCacheUrl.searchParams.set('radius', String(fetchRadiusNm));
  const freshCacheKey = new Request(freshCacheUrl.toString(), { method: 'GET' });

  const staleCacheUrl = new URL(freshCacheUrl.toString());
  staleCacheUrl.searchParams.set('stale', '1');
  const staleCacheKey = new Request(staleCacheUrl.toString(), { method: 'GET' });

  const edgeCache = getEdgeCache();
  if (edgeCache) {
    try {
      const cached = await edgeCache.match(freshCacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      logEvent('warn', 'flights_cache_read_failed', { message: String(err) });
    }
  }

  const providers = buildProviderChain(gridLat, gridLon, fetchRadiusNm, env);

  let aircraft: NormalizedAircraft[] = [];
  let source: FlightFeedSource = 'unavailable';
  const providerErrors: string[] = [];

  for (const provider of providers) {
    const now = Date.now();
    const cooldown = providerCooldowns.get(provider.name);
    if (cooldown && now < cooldown.until) {
      const remainingSec = Math.max(1, Math.ceil((cooldown.until - now) / 1000));
      providerErrors.push(`${provider.name}: cooldown (${remainingSec}s, ${cooldown.reason})`);
      continue;
    }

    try {
      aircraft = await provider.run();
      source = provider.name;
      providerCooldowns.delete(provider.name);
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const cooldownSec = computeCooldownSeconds(err);
      providerCooldowns.set(provider.name, {
        until: Date.now() + cooldownSec * 1000,
        reason: msg,
      });
      providerErrors.push(`${provider.name}: ${msg}`);
      logEvent('warn', 'flights_provider_failed', {
        provider: provider.name,
        error: msg,
        cooldownSec,
      });
    }
  }

  if (source === 'unavailable') {
    if (edgeCache) {
      try {
        const staleMatch = await edgeCache.match(staleCacheKey);
        if (staleMatch) {
          const staleData = (await staleMatch.json()) as FlightsApiResponse;
          if (staleData.ok) {
            const stalePayload: FlightsApiResponse = {
              ...staleData,
              stale: true,
            };
            logEvent('warn', 'flights_serving_stale_cache', {
              source: staleData.source,
              count: staleData.count,
              providerErrors,
            });
            return jsonResponse(stalePayload, 200, `public, max-age=${CACHE_TTL_SECONDS}`, {
              'X-Flight-Cache': 'stale',
            });
          }
        }
      } catch (err) {
        logEvent('warn', 'flights_stale_cache_read_failed', { message: String(err) });
      }
    }

    const now = Date.now();
    let minRemainingSec = Infinity;
    for (const provider of providers) {
      const entry = providerCooldowns.get(provider.name);
      if (entry && entry.until > now) {
        minRemainingSec = Math.min(minRemainingSec, Math.ceil((entry.until - now) / 1000));
      }
    }
    const retryAfterSec = Number.isFinite(minRemainingSec)
      ? Math.round(clampNumber(minRemainingSec, 30, 300))
      : 60;

    logEvent('error', 'flights_all_providers_failed', { providerErrors, retryAfterSec });
    return jsonResponse(
      {
        ok: false,
        source: 'unavailable',
        fetchedAt: new Date().toISOString(),
        center: { lat: gridLat, lon: gridLon },
        radiusNm: fetchRadiusNm,
        count: 0,
        aircraft: [],
        retryAfterSec,
        error: `All upstream ADS-B feeds unavailable (${providerErrors.join('; ')})`,
        providerErrors,
      } satisfies FlightsApiResponse,
      503,
      'no-store',
      { 'Retry-After': String(retryAfterSec) },
    );
  }

  const sampled = sampleSpatialContacts(
    aircraft,
    gridLat,
    gridLon,
    fetchRadiusNm,
    MAX_AIRCRAFT,
  );

  const payload: FlightsApiResponse = {
    ok: true,
    source,
    fetchedAt: new Date().toISOString(),
    center: { lat: gridLat, lon: gridLon },
    radiusNm: fetchRadiusNm,
    count: sampled.length,
    aircraft: sampled,
  };

  logEvent('info', 'flights_fetched', {
    source,
    rawCount: aircraft.length,
    count: sampled.length,
    radiusNm: fetchRadiusNm,
  });

  const response = jsonResponse(payload, 200, `public, max-age=${CACHE_TTL_SECONDS}`);

  if (edgeCache) {
    const staleResponse = jsonResponse(payload, 200, `public, max-age=${STALE_CACHE_TTL_SECONDS}`);
    ctx.waitUntil(
      Promise.all([
        edgeCache.put(freshCacheKey, response.clone()).catch((err) => {
          logEvent('warn', 'flights_cache_write_failed', { message: String(err) });
        }),
        edgeCache.put(staleCacheKey, staleResponse).catch((err) => {
          logEvent('warn', 'flights_stale_cache_write_failed', { message: String(err) });
        }),
      ]),
    );
  }

  return response;
}
