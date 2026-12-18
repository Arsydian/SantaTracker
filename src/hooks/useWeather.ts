/**
 * React hook polling `/api/weather` every 10 minutes for live local surface telemetry.
 */

import { useEffect, useState } from 'react';
import { fetchWeather } from '../lib/weather';
import type { WeatherTelemetry } from '../types/telemetry';

export interface UseWeatherReturn {
  weather: WeatherTelemetry | null;
  status: 'loading' | 'live' | 'error';
  error: string | null;
}

const WEATHER_POLL_MS = 10 * 60 * 1000;

/**
 * Fetches and periodically refreshes local Open-Meteo conditions for the given coordinates.
 */
export function useWeather(lat: number, lon: number): UseWeatherReturn {
  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [status, setStatus] = useState<'loading' | 'live' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');

    const run = async () => {
      try {
        const data = await fetchWeather(lat, lon, controller.signal);
        if (controller.signal.aborted) return;
        setWeather(data);
        setStatus('live');
        setError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Weather unavailable');
      }
    };

    void run();
    const timer = window.setInterval(() => {
      void run();
    }, WEATHER_POLL_MS);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [lat, lon]);

  return { weather, status, error };
}
