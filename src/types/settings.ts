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
  testFlightEnabled: boolean;
  testFlightProgress: number;
  testFlightNearUser: boolean;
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
    name: 'Modern Mission Control',
    subtitle: 'Pitch-Black Aerospace Telemetry & Cyan Flight Deck',
    swatchColors: ['#000000', '#1EC8F4', '#FF8C24'],
    comingSoon: true,
  },
  'cozy-north-pole': {
    name: 'Cozy North Pole',
    subtitle: 'Oiled Walnut Console, Brass Dials & Vinyl Turntable',
    swatchColors: ['#3d2112', '#c89b3c', '#f2e2bc'],
    comingSoon: true,
  },
  'silent-night-tech': {
    name: 'Silent Night Tech',
    subtitle: 'Frosted midnight glass with rime corners, C9 lights & sleigh flybys',
    swatchColors: ['#050608', '#38d9a9', '#ff3b30'],
    comingSoon: true,
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  lat: 38.8977,
  lon: -77.0365,
  locationLabel: 'WASHINGTON SECTOR',
  radarRangeNm: 50,
  radarGain: 1,
  radarSweepRate: 'med',
  radarMinAltFt: 0,
  autoTrack: true,
  clockMode: 'utc',
  youtubePlaylist: '',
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
  testFlightEnabled: false,
  testFlightProgress: 0.45,
  testFlightNearUser: false,
};
