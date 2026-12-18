/**
 * Cloudflare Worker route handler for `/api/geocode`.
 * Reverse-geocodes user coordinates into a concise town/city name using BigDataCloud
 * with Nominatim fallback and 24-hour edge caching.
 */

import { type GeocodeApiResponse, jsonResponse, logEvent, parseLatLon } from '../types';

interface BigDataCloudResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
}

interface NominatimResponse {
  address?: {
    town?: string;
    city?: string;
    village?: string;
    hamlet?: string;
    municipality?: string;
  };
}

const GEOCODE_CACHE_TTL_SECONDS = 86_400;
const UPSTREAM_TIMEOUT_MS = 5000;
const USER_AGENT = 'NORAD66-SantaTracker/1.0.3';

function cleanTownName(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().slice(0, 32).toUpperCase();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Handles GET `/api/geocode?lat=...&lon=...` returning the resolved town/city name.
 */
export async function handleGeocodeRequest(
  request: Request,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const coords = parseLatLon(url);
  if (!coords) {
    return jsonResponse(
      {
        ok: false,
        town: null,
        source: 'unavailable',
        error: 'Invalid or missing lat/lon query parameters',
      } satisfies GeocodeApiResponse,
      400,
    );
  }

  const roundedLat = Number(coords.lat.toFixed(2));
  const roundedLon = Number(coords.lon.toFixed(2));

  const cacheKeyUrl = new URL(request.url);
  cacheKeyUrl.searchParams.set('lat', roundedLat.toFixed(2));
  cacheKeyUrl.searchParams.set('lon', roundedLon.toFixed(2));
  const cacheKey = new Request(cacheKeyUrl.toString(), { method: 'GET' });

  const edgeCache = (caches as unknown as { default?: Cache }).default;
  if (edgeCache) {
    try {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      logEvent('warn', 'geocode_cache_read_failed', { message: String(err) });
    }
  }

  const cacheAndReturn = (payload: GeocodeApiResponse): Response => {
    const response = jsonResponse(payload, 200, `public, max-age=${GEOCODE_CACHE_TTL_SECONDS}`);
    if (edgeCache) {
      ctx.waitUntil(
        edgeCache.put(cacheKey, response.clone()).catch((err) => {
          logEvent('warn', 'geocode_cache_write_failed', { message: String(err) });
        }),
      );
    }
    return response;
  };

  // Primary: BigDataCloud client reverse geocoder (no API key required).
  try {
    const bdcUrl =
      `https://api.bigdatacloud.net/data/reverse-geocode-client` +
      `?latitude=${roundedLat}&longitude=${roundedLon}&localityLanguage=en`;
    const res = await fetch(bdcUrl, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (res.ok) {
      const data = (await res.json()) as BigDataCloudResponse;
      const town =
        cleanTownName(data.city) ??
        cleanTownName(data.locality) ??
        cleanTownName(data.principalSubdivision);
      if (town) {
        logEvent('info', 'geocode_resolved', { source: 'bigdatacloud', town });
        return cacheAndReturn({ ok: true, town, source: 'bigdatacloud' });
      }
    }
  } catch (err) {
    logEvent('warn', 'geocode_bigdatacloud_failed', { error: String(err) });
  }

  // Fallback: OpenStreetMap Nominatim reverse geocoder.
  try {
    const nomUrl =
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
      `&lat=${roundedLat}&lon=${roundedLon}`;
    const res = await fetch(nomUrl, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (res.ok) {
      const data = (await res.json()) as NominatimResponse;
      const addr = data.address;
      const town =
        cleanTownName(addr?.town) ??
        cleanTownName(addr?.city) ??
        cleanTownName(addr?.village) ??
        cleanTownName(addr?.hamlet) ??
        cleanTownName(addr?.municipality);
      if (town) {
        logEvent('info', 'geocode_resolved', { source: 'nominatim', town });
        return cacheAndReturn({ ok: true, town, source: 'nominatim' });
      }
    }
  } catch (err) {
    logEvent('warn', 'geocode_nominatim_failed', { error: String(err) });
  }

  return jsonResponse(
    {
      ok: false,
      town: null,
      source: 'unavailable',
      error: 'Reverse geocoding unavailable',
    } satisfies GeocodeApiResponse,
    502,
  );
}
