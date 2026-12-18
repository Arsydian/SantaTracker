/**
 * Client-side Open-Meteo weather fetcher and Sleigh Approach condition evaluator.
 */

import type { TempUnit } from '../types/settings';
import type { WeatherTelemetry } from '../types/telemetry';

export interface SleighConditionVerdict {
  status: 'GO' | 'MARGINAL' | 'RUDOLPH REQ';
  tone: 'green' | 'amber' | 'red';
  summary: string;
}

/**
 * Fetches current local weather from the Cloudflare Worker `/api/weather` proxy.
 */
export async function fetchWeather(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<WeatherTelemetry> {
  const params = new URLSearchParams({
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
  });

  const res = await fetch(`/api/weather?${params.toString()}`, { signal });
  if (!res.ok) {
    throw new Error(`Weather feed HTTP ${res.status}`);
  }

  const data = (await res.json()) as WeatherTelemetry & { ok: boolean; error?: string };
  if (!data.ok) {
    throw new Error(data.error ?? 'Weather feed error');
  }

  return data;
}

/**
 * Evaluates whether local weather is clear, breezy, or requires Rudolph's fog-piercing beacon.
 */
export function evaluateSleighConditions(weather: WeatherTelemetry | null): SleighConditionVerdict {
  if (!weather) {
    return {
      status: 'GO',
      tone: 'amber',
      summary: 'AWAITING SURFACE TELEMETRY',
    };
  }

  const lowVis = weather.visibilityM < 2500;
  const heavySnowOrStorm = weather.snowfallCm >= 1 || weather.weatherCode >= 95;
  const fog = weather.weatherCode === 45 || weather.weatherCode === 48;

  if (lowVis || heavySnowOrStorm || fog) {
    return {
      status: 'RUDOLPH REQ',
      tone: 'red',
      summary: 'LOW CEILING / BEACON LEAD ENGAGED',
    };
  }

  if (weather.windSpeedKt >= 22 || weather.windGustsKt >= 30 || weather.visibilityM < 7000) {
    return {
      status: 'MARGINAL',
      tone: 'amber',
      summary: 'CROSSWINDS ELEVATED — COMPENSATING',
    };
  }

  return {
    status: 'GO',
    tone: 'green',
    summary: 'ROOFTOP APPROACH NOMINAL',
  };
}

/**
 * Converts Celsius to Fahrenheit or formats Celsius according to user setting.
 */
export function formatTemperature(celsius: number, unit: TempUnit): string {
  if (unit === 'F') {
    return `${Math.round((celsius * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(celsius)}°C`;
}

/**
 * Formats visibility meters into statute miles (imperial) or kilometers (metric).
 */
export function formatVisibility(meters: number, unit: TempUnit): string {
  if (unit === 'F') {
    const miles = meters / 1609.34;
    return miles >= 10 ? `${Math.round(miles)} MI` : `${miles.toFixed(1)} MI`;
  }
  const km = meters / 1000;
  return km >= 10 ? `${Math.round(km)} KM` : `${km.toFixed(1)} KM`;
}
