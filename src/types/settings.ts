/**
 * Settings schema, theme definitions, hardware dial ranges, and default configuration
 * for the single-page NORAD-66 Santa & Airspace Telemetry Console.
 */

export type ThemeId =
  | 'norad-66'
  | 'modern-mission'
  | 'cozy-north-pole'
  | 'silent-night-tech';

export type RadarRangeNm = 25 | 50 | 100 | 250;
export type ProximityRadiusNm = 100 | 250 | 500;
export type TempUnit = 'F' | 'C';
export type ClockMode = 'utc' | 'local';
export type RadarSweepRate = 'slow' | 'med' | 'fast';
export type RadarMinAltFt = 0 | 5000 | 18000;
export type ChristmasLightMode =
  | 'alternating'
  | 'steady'
  | 'chasing'
  | 'twinkle'
  | 'fade'
  | 'off';
export type ChristmasLightSpeed = 'slow' | 'med' | 'fast';

export interface ChristmasLightModeMeta {
  id: ChristmasLightMode;
  label: string;
}

export const CHRISTMAS_LIGHT_MODES: readonly ChristmasLightModeMeta[] = [
  { id: 'alternating', label: 'Alternating' },
  { id: 'steady', label: 'Always On' },
  { id: 'chasing', label: 'Chasing' },
  { id: 'twinkle', label: 'Twinkle' },
  { id: 'fade', label: 'Slow Fade' },
  { id: 'off', label: 'Off' },
];

export interface AppSettings {
  lat: number;
  lon: number;
  locationLabel: string;
  radarRangeNm: RadarRangeNm;
  radarGain: number;
  radarSweepRate: RadarSweepRate;
  radarMinAltFt: RadarMinAltFt;
  autoTrack: boolean;
  clockMode: ClockMode;
  youtubePlaylist: string;
  theme: ThemeId;
  tempUnit: TempUnit;
  wallMode: boolean;
  autoHideChrome: boolean;
  wakeLock: boolean;
  burnInShift: boolean;
  crtScanlines: boolean;
  crtBloom: boolean;
  crtGlare: boolean;
  crtVignette: boolean;
  proximityInterrupt: boolean;
  proximityRadiusNm: ProximityRadiusNm;
  overheadSleighBells: boolean;
  sleighBellsVolume: number;
  testFlightEnabled: boolean;
  testFlightProgress: number;
  testFlightNearUser: boolean;
  silentNightLightMode: ChristmasLightMode;
  silentNightLightSpeed: ChristmasLightSpeed;
}

export interface ThemeMetaEntry {
  name: string;
  subtitle: string;
  swatchColors: [string, string, string];
  comingSoon?: boolean;
}

export const THEME_META: Record<ThemeId, ThemeMetaEntry> = {
  'norad-66': {
    name: 'NORAD-66',
    subtitle: '1960s Seafoam-Steel CRT, Nixie & Apollo Annunciator Console',
    swatchColors: ['#98a8a0', '#4ade80', '#ff8c1a'],
  },
  'modern-mission': {
    name: 'Tech Telemetry',
    subtitle: 'Midnight Glass, Gemini Glowing Borders & Live Vector Telemetry',
    swatchColors: ['#060a14', '#38bdf8', '#a855f7'],
  },
  'cozy-north-pole': {
    name: 'Cozy North Pole',
    subtitle: 'Oiled Walnut Cabinet, Antique Brass Gauges & Split-Flap Clocks',
    swatchColors: ['#3d2112', '#c89b3c', '#f2e2bc'],
  },
  'silent-night-tech': {
    name: 'Arsydian Silent Night',
    subtitle: 'Frosted Midnight Glass, Perimeter C9 Lights, Falling Snow & Live Radar',
    swatchColors: ['#090d14', '#38bdf8', '#e11d48'],
  },
};

export const DEFAULT_PLAYLIST_URL =
  'https://music.youtube.com/playlist?list=RDCLAK5uy_kOeihDkxwRjMxrIyvzrY3K-iUiWeaxZhY';

export const DEFAULT_SETTINGS: AppSettings = {
  lat: 38.8977,
  lon: -77.0365,
  locationLabel: 'WASHINGTON',
  radarRangeNm: 50,
  radarGain: 1,
  radarSweepRate: 'med',
  radarMinAltFt: 0,
  autoTrack: true,
  clockMode: 'utc',
  youtubePlaylist: DEFAULT_PLAYLIST_URL,
  theme: 'norad-66',
  tempUnit: 'F',
  wallMode: false,
  autoHideChrome: true,
  wakeLock: true,
  burnInShift: true,
  crtScanlines: true,
  crtBloom: true,
  crtGlare: true,
  crtVignette: true,
  proximityInterrupt: true,
  proximityRadiusNm: 250,
  overheadSleighBells: true,
  sleighBellsVolume: 40,
  testFlightEnabled: false,
  testFlightProgress: 0.45,
  testFlightNearUser: false,
  silentNightLightMode: 'alternating',
  silentNightLightSpeed: 'med',
};
