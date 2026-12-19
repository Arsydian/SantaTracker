/**
 * Cloudflare Worker entrypoint for NORAD-66 Santa & Airspace Tracker.
 * Routes `/api/*` requests to live ADS-B and Open-Meteo proxies and serves
 * compiled SPA static assets via the ASSETS binding for all other routes.
 */

import { handleFlightsRequest } from './routes/flights';
import { handleGeocodeRequest } from './routes/geocode';
import { handleWeatherRequest } from './routes/weather';
import { type HealthApiResponse, jsonResponse, logEvent } from './types';

const SERVICE_VERSION = '1.5.0';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (request.method !== 'GET') {
        return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
      }

      try {
        if (url.pathname === '/api/health') {
          const health: HealthApiResponse = {
            ok: true,
            service: 'norad66-santa-tracker',
            version: SERVICE_VERSION,
            timestamp: new Date().toISOString(),
          };
          return jsonResponse(health, 200);
        }

        if (url.pathname === '/api/flights') {
          return await handleFlightsRequest(request, env, ctx);
        }

        if (url.pathname === '/api/weather') {
          return await handleWeatherRequest(request, ctx);
        }

        if (url.pathname === '/api/geocode') {
          return await handleGeocodeRequest(request, ctx);
        }

        return jsonResponse({ ok: false, error: 'API route not found' }, 404);
      } catch (err) {
        logEvent('error', 'worker_unhandled_error', {
          path: url.pathname,
          error: String(err),
        });
        return jsonResponse({ ok: false, error: 'Internal station telemetry error' }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
