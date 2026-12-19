/**
 * Unit tests for the Cloudflare Worker `/api/flights` proxy and client flight fetcher:
 * optional API keys, provider ordering, circuit breakers, stale cache fallback,
 * OpenSky OAuth2 token exchange, and browser-direct AvioADSB CORS fallback.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FlightFetchError, fetchFlights, resetClientFlightState } from '../src/lib/flights';
import { handleFlightsRequest, resetFlightProviderState } from '../worker/routes/flights';
import type { FlightsApiResponse } from '../worker/types';

function createMockExecutionContext(): { ctx: ExecutionContext; pending: Promise<unknown>[] } {
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
    passThroughOnException() {},
  } as unknown as ExecutionContext;
  return { ctx, pending };
}

function createMockEdgeCache() {
  const store = new Map<string, Response>();
  const mockCache = {
    async match(request: Request | string): Promise<Response | undefined> {
      const key = typeof request === 'string' ? request : request.url;
      const hit = store.get(key);
      return hit ? hit.clone() : undefined;
    },
    async put(request: Request | string, response: Response): Promise<void> {
      const key = typeof request === 'string' ? request : request.url;
      store.set(key, response.clone());
    },
    async delete(request: Request | string): Promise<boolean> {
      const key = typeof request === 'string' ? request : request.url;
      return store.delete(key);
    },
  };
  return { store, mockCache };
}

const SAMPLE_ADSB_AIRCRAFT = {
  hex: 'a12345',
  flight: 'UAL123 ',
  t: 'B738',
  r: 'N12345',
  lat: 38.92,
  lon: -77.01,
  alt_baro: 12000,
  gs: 320,
  track: 90,
  baro_rate: 500,
  squawk: '1200',
  category: 'A3',
  seen: 0.4,
};

function getHeader(init: RequestInit | undefined, name: string): string | null {
  const headers = new Headers(init?.headers);
  return headers.get(name);
}

describe('worker /api/flights route', () => {
  const originalCaches = (globalThis as { caches?: unknown }).caches;

  beforeEach(() => {
    resetFlightProviderState();
    resetClientFlightState();
    vi.restoreAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
    delete (globalThis as { caches?: unknown }).caches;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalCaches === undefined) {
      delete (globalThis as { caches?: unknown }).caches;
    } else {
      Object.defineProperty(globalThis, 'caches', {
        value: originalCaches,
        configurable: true,
        writable: true,
      });
    }
  });

  it('skips airplanes.live when AIRPLANES_LIVE_API_KEY is unset and calls it with X-API-Key when set', async () => {
    const calledUrls: string[] = [];
    let airplanesKeyHeader: string | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        calledUrls.push(url);
        if (url.includes('api.airplanes.live')) {
          airplanesKeyHeader = getHeader(init, 'X-API-Key');
          return new Response(JSON.stringify({ ac: [SAMPLE_ADSB_AIRCRAFT] }), { status: 200 });
        }
        return new Response('rate limited', { status: 429, headers: { 'Retry-After': '120' } });
      }),
    );

    const { ctx } = createMockExecutionContext();
    const req1 = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res1 = await handleFlightsRequest(req1, {}, ctx);
    expect(res1.status).toBe(503);
    expect(calledUrls.some((u) => u.includes('api.airplanes.live'))).toBe(false);

    resetFlightProviderState();
    calledUrls.length = 0;

    const req2 = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res2 = await handleFlightsRequest(req2, { AIRPLANES_LIVE_API_KEY: 'live-secret' }, ctx);
    const body2 = (await res2.json()) as FlightsApiResponse;

    expect(res2.status).toBe(200);
    expect(body2.source).toBe('airplanes.live');
    expect(calledUrls[0]).toContain('api.airplanes.live');
    expect(airplanesKeyHeader).toBe('live-secret');
  });

  it('sends x-api-key to adsb.lol when configured along with descriptive User-Agent', async () => {
    let seenKey: string | null = null;
    let seenUa: string | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        seenKey = getHeader(init, 'x-api-key');
        seenUa = getHeader(init, 'User-Agent');
        return new Response(JSON.stringify({ ac: [SAMPLE_ADSB_AIRCRAFT] }), { status: 200 });
      }),
    );

    const { ctx } = createMockExecutionContext();
    const req = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res = await handleFlightsRequest(req, { ADSB_LOL_API_KEY: 'lol-key-123' }, ctx);
    const body = (await res.json()) as FlightsApiResponse;

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('adsb.lol');
    expect(seenKey).toBe('lol-key-123');
    expect(seenUa).toContain('NORAD66-SantaTracker/');
  });

  it('falls back from adsb.lol (429) to avioadsb (200) and clamps unkeyed radius to 100 NM', async () => {
    const calledUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calledUrls.push(url);
        if (url.includes('api.adsb.lol')) {
          return new Response('Too many requests', {
            status: 429,
            headers: { 'Retry-After': '180' },
          });
        }
        if (url.includes('avioadsb.org')) {
          return new Response(JSON.stringify({ ac: [SAMPLE_ADSB_AIRCRAFT] }), { status: 200 });
        }
        throw new Error(`Unexpected URL: ${url}`);
      }),
    );

    const { ctx } = createMockExecutionContext();
    const req = new Request(
      'https://santatrack.arsydian.com/api/flights?lat=38.8977&lon=-77.0365&radius=250',
    );
    const res = await handleFlightsRequest(req, {}, ctx);
    const body = (await res.json()) as FlightsApiResponse;

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.source).toBe('avioadsb');
    expect(body.count).toBe(1);
    expect(calledUrls[0]).toContain('https://api.adsb.lol/v2/point/38.9/-77/250');
    expect(calledUrls[1]).toContain('https://avioadsb.org/v1/point/38.9/-77/100');
  });

  it('skips cooled-down 429 and 403 providers on subsequent requests', async () => {
    const counts = new Map<string, number>();

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const host = new URL(url).hostname;
        counts.set(host, (counts.get(host) ?? 0) + 1);

        if (host === 'api.adsb.lol') {
          return new Response('rate limited', { status: 429, headers: { 'Retry-After': '120' } });
        }
        if (host === 'opendata.adsb.fi') {
          return new Response('forbidden', { status: 403 });
        }
        if (host === 'avioadsb.org') {
          return new Response('forbidden', { status: 403 });
        }
        if (host === 'opensky-network.org') {
          return new Response(JSON.stringify({ states: null }), { status: 503 });
        }
        return new Response('error', { status: 500 });
      }),
    );

    const { ctx } = createMockExecutionContext();
    const req1 = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res1 = await handleFlightsRequest(req1, {}, ctx);
    expect(res1.status).toBe(503);

    expect(counts.get('api.adsb.lol')).toBe(1);
    expect(counts.get('avioadsb.org')).toBe(1);
    expect(counts.get('opensky-network.org')).toBe(1);
    expect(counts.get('opendata.adsb.fi')).toBe(1);

    // Advance 30s: all providers remain on cooldown (60s–600s).
    vi.advanceTimersByTime(30_000);
    const req2 = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res2 = await handleFlightsRequest(req2, {}, ctx);
    const body2 = (await res2.json()) as FlightsApiResponse;

    expect(res2.status).toBe(503);
    expect(counts.get('api.adsb.lol')).toBe(1);
    expect(counts.get('avioadsb.org')).toBe(1);
    expect(counts.get('opensky-network.org')).toBe(1);
    expect(counts.get('opendata.adsb.fi')).toBe(1);
    expect(body2.providerErrors?.every((e) => e.includes('cooldown'))).toBe(true);
  });

  it('serves stale cached response when all upstream providers fail after a prior success', async () => {
    const { store, mockCache } = createMockEdgeCache();
    Object.defineProperty(globalThis, 'caches', {
      value: { default: mockCache },
      configurable: true,
      writable: true,
    });

    let shouldFail = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (!shouldFail) {
          return new Response(JSON.stringify({ ac: [SAMPLE_ADSB_AIRCRAFT] }), { status: 200 });
        }
        return new Response('rate limited', { status: 429, headers: { 'Retry-After': '120' } });
      }),
    );

    const { ctx, pending } = createMockExecutionContext();
    const req1 = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res1 = await handleFlightsRequest(req1, {}, ctx);
    expect(res1.status).toBe(200);
    await Promise.all(pending);

    // Expire only the fresh cache entry to simulate edge TTL expiry while stale cache persists.
    for (const key of Array.from(store.keys())) {
      if (!key.includes('stale=1')) {
        store.delete(key);
      }
    }

    shouldFail = true;
    const req2 = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res2 = await handleFlightsRequest(req2, {}, ctx);
    const body2 = (await res2.json()) as FlightsApiResponse;

    expect(res2.status).toBe(200);
    expect(res2.headers.get('X-Flight-Cache')).toBe('stale');
    expect(body2.ok).toBe(true);
    expect(body2.stale).toBe(true);
    expect(body2.count).toBe(1);
    expect(body2.source).toBe('adsb.lol');
  });

  it('returns 503 with Retry-After header and retryAfterSec when all providers fail with no stale cache', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('limited', { status: 429, headers: { 'Retry-After': '95' } })),
    );

    const { ctx } = createMockExecutionContext();
    const req = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res = await handleFlightsRequest(req, {}, ctx);
    const body = (await res.json()) as FlightsApiResponse;

    expect(res.status).toBe(503);
    expect(body.ok).toBe(false);
    expect(body.retryAfterSec).toBe(95);
    expect(res.headers.get('Retry-After')).toBe('95');
  });

  it('exchanges OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET for a Bearer token', async () => {
    let tokenCalls = 0;
    let openSkyAuth: string | null = null;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('auth.opensky-network.org')) {
          tokenCalls += 1;
          expect(init?.method).toBe('POST');
          expect(String(init?.body)).toContain('grant_type=client_credentials');
          expect(String(init?.body)).toContain('client_id=test-id');
          expect(String(init?.body)).toContain('client_secret=test-secret');
          return new Response(
            JSON.stringify({ access_token: 'oauth-token-xyz', expires_in: 1800 }),
            { status: 200 },
          );
        }
        if (url.includes('opensky-network.org/api/states/all')) {
          openSkyAuth = getHeader(init, 'Authorization');
          return new Response(
            JSON.stringify({
              states: [
                [
                  'a12345',
                  'DAL100  ',
                  'United States',
                  1797690000,
                  1797690000,
                  -77.01,
                  38.92,
                  3048,
                  false,
                  150,
                  180,
                  0,
                  null,
                  3100,
                  '1200',
                  false,
                  0,
                  4,
                ],
              ],
            }),
            { status: 200 },
          );
        }
        return new Response('nope', { status: 429 });
      }),
    );

    const { ctx } = createMockExecutionContext();
    const req = new Request('https://santatrack.arsydian.com/api/flights?lat=38.9&lon=-77.0&radius=50');
    const res = await handleFlightsRequest(
      req,
      {
        OPENSKY_CLIENT_ID: 'test-id',
        OPENSKY_CLIENT_SECRET: 'test-secret',
      },
      ctx,
    );
    const body = (await res.json()) as FlightsApiResponse;

    expect(res.status).toBe(200);
    expect(body.source).toBe('opensky');
    expect(body.count).toBe(1);
    expect(tokenCalls).toBe(1);
    expect(openSkyAuth).toBe('Bearer oauth-token-xyz');
  });
});

describe('client fetchFlights fallback', () => {
  beforeEach(() => {
    resetClientFlightState();
    vi.restoreAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('falls back to avioadsb (clamped to 100 NM) without calling airplanes.live or adsb.fi', async () => {
    const calledUrls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calledUrls.push(url);
        if (url.startsWith('/api/flights')) {
          return new Response(
            JSON.stringify({
              ok: false,
              source: 'unavailable',
              fetchedAt: new Date().toISOString(),
              aircraft: [],
              retryAfterSec: 90,
              error: 'All upstream ADS-B feeds unavailable',
            }),
            { status: 503, headers: { 'Retry-After': '90' } },
          );
        }
        if (url.includes('avioadsb.org/v1/point/')) {
          return new Response(JSON.stringify({ ac: [SAMPLE_ADSB_AIRCRAFT] }), { status: 200 });
        }
        throw new Error(`Unexpected URL: ${url}`);
      }),
    );

    const result = await fetchFlights(38.8977, -77.0365, 250);
    expect(result.source).toBe('avioadsb');
    expect(result.directFallback).toBe(true);
    expect(result.aircraft.length).toBe(1);
    expect(calledUrls.some((u) => u.includes('avioadsb.org/v1/point/38.9/-77/100'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('airplanes.live'))).toBe(false);
    expect(calledUrls.some((u) => u.includes('adsb.fi'))).toBe(false);
  });

  it('respects avioadsb 429 cooldown and throws FlightFetchError with retryAfterSec', async () => {
    let avioCalls = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.startsWith('/api/flights')) {
          return new Response(
            JSON.stringify({
              ok: false,
              source: 'unavailable',
              fetchedAt: new Date().toISOString(),
              aircraft: [],
              retryAfterSec: 120,
              error: 'Worker rate-limited',
            }),
            { status: 503, headers: { 'Retry-After': '120' } },
          );
        }
        if (url.includes('avioadsb.org/v1/point/')) {
          avioCalls += 1;
          return new Response('Too many requests', {
            status: 429,
            headers: { 'Retry-After': '180' },
          });
        }
        throw new Error(`Unexpected URL: ${url}`);
      }),
    );

    await expect(fetchFlights(38.9, -77.0, 50)).rejects.toSatisfy((err: unknown) => {
      return err instanceof FlightFetchError && err.retryAfterSec === 120;
    });
    expect(avioCalls).toBe(1);

    // Within cooldown window, AvioADSB should not be called again.
    vi.advanceTimersByTime(30_000);
    await expect(fetchFlights(38.9, -77.0, 50)).rejects.toBeInstanceOf(FlightFetchError);
    expect(avioCalls).toBe(1);
  });
});
