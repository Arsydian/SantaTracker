/**
 * Shared telemetry domain types for aircraft, weather, Santa's flight state,
 * and the CAPCOM teletype dispatch feed.
 */

export type MissionPhase = 'pre-launch' | 'airborne' | 'complete';

export interface AircraftContact {
  hex: string;
  callsign: string;
  type: string;
  registration: string;
  lat: number;
  lon: number;
  altitudeFt: number | null;
  groundSpeedKt: number | null;
  trackDeg: number | null;
  verticalRateFpm: number | null;
  squawk: string | null;
  category: string | null;
  seenSec: number | null;
  onGround: boolean;
  distanceNm: number;
  bearingDeg: number;
  noradTag: string;
}

export interface HourlyForecastPoint {
  timeIso: string;
  temperatureC: number;
  weatherCode: number;
}

export interface WeatherTelemetry {
  fetchedAt: string;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitationMm: number;
  snowfallCm: number;
  weatherCode: number;
  weatherLabel: string;
  cloudCoverPct: number;
  windSpeedKt: number;
  windDirectionDeg: number;
  windGustsKt: number;
  visibilityM: number;
  pressureHpa?: number;
  hourlyForecast?: HourlyForecastPoint[];
}

export interface SantaWaypoint {
  id: string;
  city: string;
  region: string;
  lat: number;
  lon: number;
  /** Normalized route progress [0..1] along the 28-hour Christmas Eve mission. */
  progress: number;
  altitudeFl: number;
  isUserSector?: boolean;
}

export interface SleighTelemetry {
  lat: number;
  lon: number;
  altitudeFt: number;
  altitudeFl: number;
  groundSpeedKt: number;
  machNumber: number;
  headingDeg: number;
  currentCity: string;
  nextCity: string;
  distanceToUserNm: number;
  bearingFromUserDeg: number;
  userFlyoverEtaSec: number | null;
  giftsDelivered: number;
  cookiesConsumed: number;
  progressPct: number;
}

export interface CountdownBreakdown {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  targetIso: string;
}

export interface MissionState {
  phase: MissionPhase;
  isSimulated: boolean;
  nowUtcIso: string;
  launchCountdown: CountdownBreakdown;
  localMidnightCountdown: CountdownBreakdown;
  routeProgress: number;
  sleigh: SleighTelemetry;
  recentWaypoints: SantaWaypoint[];
  nextWaypoints: SantaWaypoint[];
  routeWaypoints: SantaWaypoint[];
}

export interface DispatchEvent {
  id: string;
  timestampIso: string;
  channel: 'CAPCOM' | 'RADAR' | 'WEATHER' | 'SLEIGH';
  severity: 'info' | 'notice' | 'alert';
  message: string;
}
