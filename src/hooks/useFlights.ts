/**
 * React hook polling `/api/flights` every 10 seconds centered on the user's location.
 * Retains the last valid sweep on transient failures (`stale`) without fabricating flights.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFlights } from '../lib/flights';
import type { AircraftContact } from '../types/telemetry';

export type FeedStatus = 'loading' | 'live' | 'stale' | 'error';

export interface UseFlightsReturn {
  aircraft: AircraftContact[];
  status: FeedStatus;
  source: 'airplanes.live' | 'adsb.lol' | 'unavailable';
  lastUpdated: string | null;
  error: string | null;
  refreshNow: () => void;
}

const POLL_INTERVAL_MS = 10_000;

/**
 * Polls live ADS-B traffic and notifies optional dispatch callback when contacts enter/exit.
 */
export function useFlights(
  lat: number,
  lon: number,
  radiusNm: number,
  onSectorDelta?: (entered: AircraftContact[], exitedCount: number) => void,
): UseFlightsReturn {
  const [aircraft, setAircraft] = useState<AircraftContact[]>([]);
  const [status, setStatus] = useState<FeedStatus>('loading');
  const [source, setSource] = useState<'airplanes.live' | 'adsb.lol' | 'unavailable'>(
    'unavailable',
  );
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const prevHexesRef = useRef<Set<string>>(new Set());
  const hasDataRef = useRef(false);
  const deltaCallbackRef = useRef(onSectorDelta);
  deltaCallbackRef.current = onSectorDelta;

  const loadOnce = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const result = await fetchFlights(lat, lon, radiusNm, signal);
        if (signal?.aborted) return;

        const nextHexes = new Set(result.aircraft.map((a) => a.hex));
        if (hasDataRef.current && deltaCallbackRef.current) {
          const entered = result.aircraft.filter((a) => !prevHexesRef.current.has(a.hex));
          let exitedCount = 0;
          for (const oldHex of prevHexesRef.current) {
            if (!nextHexes.has(oldHex)) exitedCount += 1;
          }
          if (entered.length > 0 || exitedCount > 0) {
            deltaCallbackRef.current(entered, exitedCount);
          }
        }
        prevHexesRef.current = nextHexes;
        hasDataRef.current = true;

        setAircraft(result.aircraft);
        setSource(result.source);
        setLastUpdated(result.fetchedAt);
        setStatus('live');
        setError(null);
      } catch (err) {
        if (signal?.aborted) return;
        setStatus(hasDataRef.current ? 'stale' : 'error');
        setError(err instanceof Error ? err.message : 'Feed unavailable');
      }
    },
    [lat, lon, radiusNm],
  );

  useEffect(() => {
    // Reset prior sector tracking when coordinates or range change.
    prevHexesRef.current = new Set();
    hasDataRef.current = false;
    setStatus('loading');

    const controller = new AbortController();
    void loadOnce(controller.signal);

    const timer = window.setInterval(() => {
      void loadOnce(controller.signal);
    }, POLL_INTERVAL_MS);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [loadOnce]);

  const refreshNow = useCallback(() => {
    void loadOnce();
  }, [loadOnce]);

  return {
    aircraft,
    status,
    source,
    lastUpdated,
    error,
    refreshNow,
  };
}
