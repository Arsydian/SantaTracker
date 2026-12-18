/**
 * Settings schema, screen identifiers, theme definitions, and default configuration
 * for the NORAD-66 Santa & Airspace Telemetry Console.
 */

export type ScreenId = 'countdown' | 'radar' | 'global' | 'reindeer' | 'tapedeck';

export type ThemeId =
  | 'norad-66'
  | 'modern-mission'
  | 'cozy-north-pole'
  | 'silent-night-tech';

export type RadarRangeNm = 25 | 50 | 100 | 250;
export type ProximityRadiusNm = 100 | 250 | 500;
export type TempUnit = 'F' | 'C';

export interface AppSettings {
  lat: number;
  lon: number;
  locationLabel: string;
  radarRangeNm: RadarRangeNm;
  youtubePlaylist: string;
  theme: ThemeId;
  tempUnit: TempUnit;
  wallMode: boolean;
  cycleIntervalSec: number;
  /** null = automatic by mission phase (countdown+radar pre-launch, all 5 airborne). */
  rotationScreens: ScreenId[] | null;
  autoHideChrome: boolean;
  wakeLock: boolean;
  burnInShift: boolean;
  crtScanlines: boolean;
  crtBloom: boolean;
  crtGlare: boolean;
  crtVignette: boolean;
  proximityInterrupt: boolean;
  proximityRadiusNm: ProximityRadiusNm;
  showTeletype: boolean;
  testFlightEnabled: boolean;
  testFlightProgress: number;
  testFlightNearUser: boolean;
}

export const ALL_SCREENS: readonly ScreenId[] = [
  'countdown',
  'radar',
  'global',
  'reindeer',
  'tapedeck',
] as const;

export const PRE_LAUNCH_DEFAULT_SCREENS: readonly ScreenId[] = ['countdown', 'radar'] as const;

export const SCREEN_META: Record<
  ScreenId,
  { code: string; shortLabel: string; title: string; icon: string }
> = {
  countdown: {
    code: '01',
    shortLabel: 'COUNTDOWN',
    title: 'Mission Countdown & Delivery Clock',
    icon: 'timer',
  },
  radar: {
    code: '02',
    shortLabel: 'LOCAL RADAR',
    title: 'Local Sector PPI Radar',
    icon: 'radar',
  },
  global: {
    code: '03',
    shortLabel: 'GLOBAL PATH',
    title: 'Global Flight Path & Altitude',
    icon: 'public',
  },
  reindeer: {
    code: '04',
    shortLabel: 'REINDEER BIO',
    title: 'Reindeer Biometrics Monitor',
    icon: 'monitor_heart',
  },
  tapedeck: {
    code: '05',
    shortLabel: 'TAPE DECK',
    title: 'Secure Comms Tape Deck RT-66',
    icon: 'album',
  },
};

export const THEME_META: Record<
  ThemeId,
  { name: string; subtitle: string; swatchColors: [string, string, string] }
> = {
  'norad-66': {
    name: 'NORAD-66',
    subtitle: '1960s 3D Military CRT & Nixie Console',
    swatchColors: ['#1E252B', '#4ADE80', '#FF7A1A'],
  },
  'modern-mission': {
    name: 'Modern Mission Control',
    subtitle: 'Pitch-Black Aerospace Telemetry & Cyan Flight Deck',
    swatchColors: ['#000000', '#1EC8F4', '#FF8C24'],
  },
  'cozy-north-pole': {
    name: 'Cozy North Pole',
    subtitle: 'Oiled Walnut Console, Brass Dials & Vinyl Turntable',
    swatchColors: ['#3d2112', '#c89b3c', '#f2e2bc'],
  },
  'silent-night-tech': {
    name: 'Silent Night Tech',
    subtitle: 'Charcoal Frost Glass, Snow Caps & Falling Snow',
    swatchColors: ['#121316', '#f1f5f9', '#cbd5e1'],
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  lat: 38.8977,
  lon: -77.0365,
  locationLabel: 'WASHINGTON SECTOR',
  radarRangeNm: 50,
  youtubePlaylist: '',
  theme: 'norad-66',
  tempUnit: 'F',
  wallMode: false,
  cycleIntervalSec: 30,
  rotationScreens: null,
  autoHideChrome: true,
  wakeLock: true,
  burnInShift: true,
  crtScanlines: true,
  crtBloom: true,
  crtGlare: true,
  crtVignette: true,
  proximityInterrupt: true,
  proximityRadiusNm: 250,
  showTeletype: true,
  testFlightEnabled: false,
  testFlightProgress: 0.45,
  testFlightNearUser: false,
};
