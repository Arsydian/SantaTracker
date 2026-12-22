/**
 * Settings persistence via localStorage and compact shareable URL encoding (`?cfg=...&mode=wall`).
 */

import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type ChristmasLightMode,
  type ChristmasLightSpeed,
  type ProximityRadiusNm,
  type RadarMinAltFt,
  type RadarRangeNm,
  type RadarSweepRate,
  type ThemeId,
} from '../types/settings';
import { isValidLatLon } from './geo';

const STORAGE_KEY = 'norad66.settings.v1';

const VALID_RANGES = new Set<RadarRangeNm>([25, 50, 100, 250]);
const VALID_SWEEP_RATES = new Set<RadarSweepRate>(['slow', 'med', 'fast']);
const VALID_MIN_ALTS = new Set<RadarMinAltFt>([0, 5000, 18000]);
const VALID_PROX_RADII = new Set<ProximityRadiusNm>([100, 250, 500]);
const VALID_LIGHT_MODES = new Set<ChristmasLightMode>([
  'alternating',
  'steady',
  'chasing',
  'twinkle',
  'fade',
  'off',
]);
const VALID_LIGHT_SPEEDS = new Set<ChristmasLightSpeed>(['slow', 'med', 'fast']);

/**
 * Sanitizes an arbitrary partial settings object against defaults and valid bounds.
 */
export function sanitizeSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;

  const lat = typeof obj.lat === 'number' ? obj.lat : DEFAULT_SETTINGS.lat;
  const lon = typeof obj.lon === 'number' ? obj.lon : DEFAULT_SETTINGS.lon;
  const validCoords = isValidLatLon(lat, lon);

  const radarGainRaw =
    typeof obj.radarGain === 'number' && Number.isFinite(obj.radarGain)
      ? Math.max(0.4, Math.min(1.4, obj.radarGain))
      : DEFAULT_SETTINGS.radarGain;

  const testFlightProgressRaw =
    typeof obj.testFlightProgress === 'number' && Number.isFinite(obj.testFlightProgress)
      ? Math.max(0, Math.min(1, obj.testFlightProgress))
      : DEFAULT_SETTINGS.testFlightProgress;

  const sleighBellsVolumeRaw =
    typeof obj.sleighBellsVolume === 'number' && Number.isFinite(obj.sleighBellsVolume)
      ? Math.max(0, Math.min(100, Math.round(obj.sleighBellsVolume)))
      : DEFAULT_SETTINGS.sleighBellsVolume;

  // All four single-page themes are active in v1.3.0; unknown values fall back to NORAD-66.
  const theme: ThemeId =
    obj.theme === 'cozy-north-pole' ||
    obj.theme === 'modern-mission' ||
    obj.theme === 'silent-night-tech'
      ? obj.theme
      : 'norad-66';

  return {
    lat: validCoords ? Number(lat.toFixed(4)) : DEFAULT_SETTINGS.lat,
    lon: validCoords ? Number(lon.toFixed(4)) : DEFAULT_SETTINGS.lon,
    locationLabel:
      typeof obj.locationLabel === 'string' && obj.locationLabel.trim().length > 0
        ? obj.locationLabel.trim().slice(0, 32)
        : DEFAULT_SETTINGS.locationLabel,
    radarRangeNm: VALID_RANGES.has(obj.radarRangeNm as RadarRangeNm)
      ? (obj.radarRangeNm as RadarRangeNm)
      : DEFAULT_SETTINGS.radarRangeNm,
    radarGain: Number(radarGainRaw.toFixed(2)),
    radarSweepRate: VALID_SWEEP_RATES.has(obj.radarSweepRate as RadarSweepRate)
      ? (obj.radarSweepRate as RadarSweepRate)
      : DEFAULT_SETTINGS.radarSweepRate,
    radarMinAltFt: VALID_MIN_ALTS.has(obj.radarMinAltFt as RadarMinAltFt)
      ? (obj.radarMinAltFt as RadarMinAltFt)
      : DEFAULT_SETTINGS.radarMinAltFt,
    autoTrack:
      typeof obj.autoTrack === 'boolean' ? obj.autoTrack : DEFAULT_SETTINGS.autoTrack,
    clockMode:
      obj.clockMode === 'utc' || obj.clockMode === 'local'
        ? obj.clockMode
        : DEFAULT_SETTINGS.clockMode,
    youtubePlaylist:
      typeof obj.youtubePlaylist === 'string'
        ? obj.youtubePlaylist.trim().slice(0, 240)
        : DEFAULT_SETTINGS.youtubePlaylist,
    theme,
    tempUnit: obj.tempUnit === 'C' || obj.tempUnit === 'F' ? obj.tempUnit : DEFAULT_SETTINGS.tempUnit,
    wallMode: typeof obj.wallMode === 'boolean' ? obj.wallMode : DEFAULT_SETTINGS.wallMode,
    autoHideChrome:
      typeof obj.autoHideChrome === 'boolean'
        ? obj.autoHideChrome
        : DEFAULT_SETTINGS.autoHideChrome,
    wakeLock: typeof obj.wakeLock === 'boolean' ? obj.wakeLock : DEFAULT_SETTINGS.wakeLock,
    burnInShift:
      typeof obj.burnInShift === 'boolean' ? obj.burnInShift : DEFAULT_SETTINGS.burnInShift,
    crtScanlines:
      typeof obj.crtScanlines === 'boolean' ? obj.crtScanlines : DEFAULT_SETTINGS.crtScanlines,
    crtBloom: typeof obj.crtBloom === 'boolean' ? obj.crtBloom : DEFAULT_SETTINGS.crtBloom,
    crtGlare: typeof obj.crtGlare === 'boolean' ? obj.crtGlare : DEFAULT_SETTINGS.crtGlare,
    crtVignette:
      typeof obj.crtVignette === 'boolean' ? obj.crtVignette : DEFAULT_SETTINGS.crtVignette,
    proximityInterrupt:
      typeof obj.proximityInterrupt === 'boolean'
        ? obj.proximityInterrupt
        : DEFAULT_SETTINGS.proximityInterrupt,
    proximityRadiusNm: VALID_PROX_RADII.has(obj.proximityRadiusNm as ProximityRadiusNm)
      ? (obj.proximityRadiusNm as ProximityRadiusNm)
      : DEFAULT_SETTINGS.proximityRadiusNm,
    overheadSleighBells:
      typeof obj.overheadSleighBells === 'boolean'
        ? obj.overheadSleighBells
        : DEFAULT_SETTINGS.overheadSleighBells,
    sleighBellsVolume: sleighBellsVolumeRaw,
    testFlightEnabled:
      typeof obj.testFlightEnabled === 'boolean'
        ? obj.testFlightEnabled
        : DEFAULT_SETTINGS.testFlightEnabled,
    testFlightProgress: testFlightProgressRaw,
    testFlightNearUser:
      typeof obj.testFlightNearUser === 'boolean'
        ? obj.testFlightNearUser
        : DEFAULT_SETTINGS.testFlightNearUser,
    silentNightLightMode: VALID_LIGHT_MODES.has(obj.silentNightLightMode as ChristmasLightMode)
      ? (obj.silentNightLightMode as ChristmasLightMode)
      : DEFAULT_SETTINGS.silentNightLightMode,
    silentNightLightSpeed: VALID_LIGHT_SPEEDS.has(obj.silentNightLightSpeed as ChristmasLightSpeed)
      ? (obj.silentNightLightSpeed as ChristmasLightSpeed)
      : DEFAULT_SETTINGS.silentNightLightSpeed,
  };
}

function toBase64Url(jsonStr: string): string {
  const bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const base64 = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes current settings into a compact shareable URL (`?cfg=...&mode=wall`).
 */
export function encodeSettingsToUrl(settings: AppSettings, baseOriginAndPath: string): string {
  const url = new URL(baseOriginAndPath);
  url.searchParams.set('cfg', toBase64Url(JSON.stringify(settings)));
  if (settings.wallMode) {
    url.searchParams.set('mode', 'wall');
  } else {
    url.searchParams.delete('mode');
  }
  return url.toString();
}

/**
 * Decodes `?cfg=...` and optional `?mode=wall` from URL search params.
 */
export function decodeSettingsFromSearch(search: string): {
  settings: Partial<AppSettings> | null;
  wallModeOverride: boolean | null;
} {
  const params = new URLSearchParams(search);
  const modeParam = params.get('mode');
  const wallModeOverride =
    modeParam === 'wall' ? true : modeParam === 'desktop' ? false : null;

  const cfgToken = params.get('cfg');
  if (!cfgToken) {
    return { settings: null, wallModeOverride };
  }

  try {
    const parsed = JSON.parse(fromBase64Url(cfgToken)) as unknown;
    const sanitized = sanitizeSettings(parsed);
    return { settings: sanitized, wallModeOverride };
  } catch {
    return { settings: null, wallModeOverride };
  }
}

/**
 * Loads initial settings prioritizing URL parameters over localStorage and defaults.
 */
export function loadInitialSettings(search = ''): {
  settings: AppSettings;
  loadedFromUrl: boolean;
} {
  let stored: AppSettings = { ...DEFAULT_SETTINGS };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        stored = sanitizeSettings(JSON.parse(raw));
      }
    } catch {
      stored = { ...DEFAULT_SETTINGS };
    }
  }

  const { settings: urlSettings, wallModeOverride } = decodeSettingsFromSearch(search);
  let merged = urlSettings ? sanitizeSettings({ ...stored, ...urlSettings }) : stored;
  if (wallModeOverride !== null) {
    merged = { ...merged, wallMode: wallModeOverride };
  }

  return {
    settings: merged,
    loadedFromUrl: Boolean(urlSettings || wallModeOverride !== null),
  };
}

/**
 * Persists settings to browser localStorage.
 */
export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-browsing write errors gracefully.
  }
}
