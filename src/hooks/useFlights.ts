/**
 * React hook polling `/api/flights` with adaptive intervals, exponential error backoff,
 * `Retry-After` compliance, and automatic pause while the browser tab is hidden.
 * Retains the last valid sweep on transient failures (`stale`) without fabricating flights.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { FlightFetchError, fetchFlights, type ClientFlightSource } from '../lib/flights';
import type { AircraftContact } from '../types/telemetry';

export type FeedStatus = 'loading' | 'live' | 'stale' | 'error';

export interface UseFlightsReturn {
  aircraft: AircraftContact[];
  status: FeedStatus;
  source: ClientFlightSource;
  lastUpdated: string | null;
  error: string | null;
  refreshNow: () => void;
}

const WORKER_POLL_INTERVAL_MS = 30_000;
const DIRECT_FALLBACK_POLL_INTERVAL_MS = 60_000;
const MAX_BACKOFF_MS = 300_000;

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
  const [source, setSource] = useState<ClientFlightSource>('unavailable');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const prevHexesRef = useRef<Set<string>>(new Set());
  const hasDataRef = useRef(false);
  const deltaCallbackRef = useRef(onSectorDelta);
  deltaCallbackRef.current = onSectorDelta;

  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const consecutiveErrorsRef = useRef(0);
  const nextDelayRef = useRef(WORKER_POLL_INTERVAL_MS);
  const lastAttemptAtRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);

  const clearScheduled = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const loadOnce = useCallback(
    async (signal?: AbortSignal): Promise<number> => {
      if (inFlightRef.current) {
        return nextDelayRef.current;
      }
      inFlightRef.current = true;
      lastAttemptAtRef.current = Date.now();

      try {
        const result = await fetchFlights(lat, lon, radiusNm, signal);
        if (signal?.aborted) return nextDelayRef.current;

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
        setStatus(result.stale ? 'stale' : 'live');
        setError(null);

        consecutiveErrorsRef.current = 0;
        const nextDelay = result.directFallback
          ? DIRECT_FALLBACK_POLL_INTERVAL_MS
          : WORKER_POLL_INTERVAL_MS;
        nextDelayRef.current = nextDelay;
        return nextDelay;
      } catch (err) {
        if (signal?.aborted) return nextDelayRef.current;

        consecutiveErrorsRef.current += 1;
        const exponent = Math.min(consecutiveErrorsRef.current - 1, 4);
        const backoffMs = Math.min(MAX_BACKOFF_MS, WORKER_POLL_INTERVAL_MS * 2 ** exponent);
        const retryAfterMs =
          err instanceof FlightFetchError && typeof err.retryAfterSec === 'number'
            ? err.retryAfterSec * 1000
            : 0;
        const nextDelay = Math.min(MAX_BACKOFF_MS, Math.max(backoffMs, retryAfterMs));
        nextDelayRef.current = nextDelay;

        setStatus(hasDataRef.current ? 'stale' : 'error');
        setError(err instanceof Error ? err.message : 'Feed unavailable');
        return nextDelay;
      } finally {
        inFlightRef.current = false;
      }
    },
    [lat, lon, radiusNm],
  );

  const scheduleNext = useCallback(
    (delayMs: number) => {
      clearScheduled();
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const controller = controllerRef.current;
        if (!controller || controller.signal.aborted) return;
        void loadOnce(controller.signal).then((nextDelay) => {
          if (!controller.signal.aborted) {
            scheduleNext(nextDelay);
          }
        });
      }, delayMs);
    },
    [clearScheduled, loadOnce],
  );

  useEffect(() => {
    // Reset prior sector tracking and backoff state when coordinates or range change.
    prevHexesRef.current = new Set();
    hasDataRef.current = false;
    consecutiveErrorsRef.current = 0;
    nextDelayRef.current = WORKER_POLL_INTERVAL_MS;
    lastAttemptAtRef.current = 0;
    setStatus('loading');

    const controller = new AbortController();
    controllerRef.current = controller;

    if (typeof document === 'undefined' || !document.hidden) {
      void loadOnce(controller.signal).then((nextDelay) => {
        if (!controller.signal.aborted) {
          scheduleNext(nextDelay);
        }
      });
    }

    const onVisibilityChange = () => {
      if (controller.signal.aborted) return;
      if (document.hidden) {
        clearScheduled();
        return;
      }

      const elapsedMs = Date.now() - lastAttemptAtRef.current;
      const remainingMs = nextDelayRef.current - elapsedMs;
      if (remainingMs <= 0) {
        clearScheduled();
        void loadOnce(controller.signal).then((nextDelay) => {
          if (!controller.signal.aborted) {
            scheduleNext(nextDelay);
          }
        });
      } else {
        scheduleNext(remainingMs);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      controller.abort();
      controllerRef.current = null;
      clearScheduled();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearScheduled, loadOnce, scheduleNext]);

  const refreshNow = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller || controller.signal.aborted || inFlightRef.current) return;
    consecutiveErrorsRef.current = 0;
    clearScheduled();
    void loadOnce(controller.signal).then((nextDelay) => {
      if (!controller.signal.aborted) {
        scheduleNext(nextDelay);
      }
    });
  }, [clearScheduled, loadOnce, scheduleNext]);

  return {
    aircraft,
    status,
    source,
    lastUpdated,
    error,
    refreshNow,
  };
}
