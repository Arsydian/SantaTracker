/**
 * Cloudflare Worker route handler for `/api/weather`.
 * Proxies Open-Meteo current conditions for the user's configured sector and caches for 10 minutes.
 */

import {
  type HourlyForecastPoint,
  type WeatherApiResponse,
  jsonResponse,
  logEvent,
  parseLatLon,
} from '../types';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    snowfall?: number;
    weather_code?: number;
    cloud_cover?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    wind_gusts_10m?: number;
    visibility?: number;
    surface_pressure?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    weather_code?: number[];
  };
}

const WEATHER_CACHE_TTL_SECONDS = 600;
const UPSTREAM_TIMEOUT_MS = 6000;

/**
 * Translates WMO weather interpretation codes into concise NORAD aviation labels.
 */
function describeWmoCode(code: number): string {
  if (code === 0) return 'CLEAR SKY';
  if (code === 1) return 'MAINLY CLEAR';
  if (code === 2) return 'PARTLY CLOUDY';
  if (code === 3) return 'OVERCAST';
  if (code === 45 || code === 48) return 'FOG / RIME';
  if (code >= 51 && code <= 57) return 'DRIZZLE';
  if (code >= 61 && code <= 67) return 'RAIN';
  if (code >= 71 && code <= 77) return 'SNOWFALL';
  if (code >= 80 && code <= 82) return 'RAIN SHOWERS';
  if (code === 85 || code === 86) return 'SNOW SHOWERS';
  if (code >= 95) return 'THUNDERSTORM';
  return 'MIXED SKY';
}

/**
 * Handles GET `/api/weather?lat=...&lon=...`.
 */
export async function handleWeatherRequest(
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
        temperatureC: 0,
        apparentTemperatureC: 0,
        humidityPct: 0,
        precipitationMm: 0,
        snowfallCm: 0,
        weatherCode: 0,
        weatherLabel: 'NO DATA',
        cloudCoverPct: 0,
        windSpeedKt: 0,
        windDirectionDeg: 0,
        windGustsKt: 0,
        visibilityM: 0,
        error: 'Invalid or missing lat/lon query parameters',
      } satisfies WeatherApiResponse,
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
      logEvent('warn', 'weather_cache_read_failed', { message: String(err) });
    }
  }

  const upstreamUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${roundedLat}&longitude=${roundedLon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,` +
    `weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,surface_pressure` +
    `&hourly=temperature_2m,weather_code&forecast_hours=6` +
    `&wind_speed_unit=kn&temperature_unit=celsius&timezone=auto`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'NORAD66-SantaTracker/0.1.0',
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      throw new Error(`Open-Meteo HTTP ${upstream.status}`);
    }

    const data = (await upstream.json()) as OpenMeteoResponse;
    const c = data.current;
    if (!c) {
      throw new Error('Missing current weather payload');
    }

    const weatherCode = typeof c.weather_code === 'number' ? c.weather_code : 0;
    const hourlyForecast: HourlyForecastPoint[] = [];
    const hTimes = data.hourly?.time ?? [];
    const hTemps = data.hourly?.temperature_2m ?? [];
    const hCodes = data.hourly?.weather_code ?? [];
    const startIdx = hTimes.length > 4 ? 1 : 0;
    for (let i = startIdx; i < hTimes.length && hourlyForecast.length < 4; i += 1) {
      const timeIso = hTimes[i];
      const temp = hTemps[i];
      const code = hCodes[i];
      if (typeof timeIso === 'string' && typeof temp === 'number') {
        hourlyForecast.push({
          timeIso,
          temperatureC: Number(temp.toFixed(1)),
          weatherCode: typeof code === 'number' ? code : weatherCode,
        });
      }
    }
    const payload: WeatherApiResponse = {
      ok: true,
      source: 'open-meteo',
      fetchedAt: new Date().toISOString(),
      center: { lat: roundedLat, lon: roundedLon },
      temperatureC: Number((c.temperature_2m ?? 0).toFixed(1)),
      apparentTemperatureC: Number((c.apparent_temperature ?? c.temperature_2m ?? 0).toFixed(1)),
      humidityPct: Math.round(c.relative_humidity_2m ?? 0),
      precipitationMm: Number((c.precipitation ?? 0).toFixed(2)),
      snowfallCm: Number((c.snowfall ?? 0).toFixed(2)),
      weatherCode,
      weatherLabel: describeWmoCode(weatherCode),
      cloudCoverPct: Math.round(c.cloud_cover ?? 0),
      windSpeedKt: Math.round(c.wind_speed_10m ?? 0),
      windDirectionDeg: Math.round(c.wind_direction_10m ?? 0) % 360,
      windGustsKt: Math.round(c.wind_gusts_10m ?? c.wind_speed_10m ?? 0),
      visibilityM: Math.round(c.visibility ?? 10000),
      pressureHpa:
        typeof c.surface_pressure === 'number'
          ? Number(c.surface_pressure.toFixed(1))
          : undefined,
      hourlyForecast: hourlyForecast.length > 0 ? hourlyForecast : undefined,
    };

    logEvent('info', 'weather_fetched', {
      weatherCode,
      windSpeedKt: payload.windSpeedKt,
    });

    const response = jsonResponse(payload, 200, `public, max-age=${WEATHER_CACHE_TTL_SECONDS}`);

    if (edgeCache) {
      ctx.waitUntil(
        edgeCache.put(cacheKey, response.clone()).catch((err) => {
          logEvent('warn', 'weather_cache_write_failed', { message: String(err) });
        }),
      );
    }

    return response;
  } catch (err) {
    logEvent('error', 'weather_fetch_failed', { error: String(err) });
    return jsonResponse(
      {
        ok: false,
        source: 'unavailable',
        fetchedAt: new Date().toISOString(),
        center: { lat: roundedLat, lon: roundedLon },
        temperatureC: 0,
        apparentTemperatureC: 0,
        humidityPct: 0,
        precipitationMm: 0,
        snowfallCm: 0,
        weatherCode: 0,
        weatherLabel: 'OFFLINE',
        cloudCoverPct: 0,
        windSpeedKt: 0,
        windDirectionDeg: 0,
        windGustsKt: 0,
        visibilityM: 0,
        error: 'Weather telemetry temporarily unavailable',
      } satisfies WeatherApiResponse,
      502,
    );
  }
}
