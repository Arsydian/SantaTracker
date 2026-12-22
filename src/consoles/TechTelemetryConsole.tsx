/**
 * Locked 1920x1080 single-page Tech Telemetry console styled in deep midnight glass
 * with thin animated Gemini-spectrum glowing borders, Santa-centered vector world map,
 * live 360-degree ADS-B radar, audio spectrum visualizer, and route timeline.
 */

import { useEffect, useMemo, useState } from 'react';
import { PpiRadarOverlay } from '../components/norad/PpiRadarOverlay';
import { AudioSpectrumCanvas } from '../components/tech/AudioSpectrumCanvas';
import type { FeedStatus } from '../hooks/useFlights';
import type { UseYouTubePlayerReturn } from '../hooks/useYouTubePlayer';
import type { ClientFlightSource } from '../lib/flights';
import { cardinalDirection, formatCoord } from '../lib/geo';
import {
  formatTownOnly,
  isLegacyPlaceholderLabel,
  resolveTownName,
} from '../lib/geocode';
import {
  evaluateSleighConditions,
  formatTemperature,
  formatVisibility,
} from '../lib/weather';
import {
  buildSantaFlightPaths,
  createWorldMapView,
  MAP_HEIGHT,
  MAP_WIDTH,
} from '../lib/worldMap';
import type {
  AppSettings,
  RadarMinAltFt,
  RadarRangeNm,
  RadarSweepRate,
} from '../types/settings';
import type {
  AircraftContact,
  MissionState,
  WeatherTelemetry,
} from '../types/telemetry';

export interface TechTelemetryConsoleProps {
  now: Date;
  mission: MissionState;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  aircraft: AircraftContact[];
  flightStatus: FeedStatus;
  flightSource: ClientFlightSource;
  flightError: string | null;
  weather: WeatherTelemetry | null;
  weatherStatus: 'loading' | 'live' | 'error';
  player: UseYouTubePlayerReturn;
  inboundAlert: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
}

const RADAR_RANGES: readonly RadarRangeNm[] = [25, 50, 100, 250];
const MIN_ALT_STEPS: readonly RadarMinAltFt[] = [0, 5000, 18000];
const SWEEP_STEPS: readonly RadarSweepRate[] = ['slow', 'med', 'fast'];

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function GeminiSparkle() {
  return (
    <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id="geminiSparkGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>
      </defs>
      <path
        d="M14 1 C14.8 9.2 18.8 13.2 27 14 C18.8 14.8 14.8 18.8 14 27 C13.2 18.8 9.2 14.8 1 14 C9.2 13.2 13.2 9.2 14 1 Z"
        fill="url(#geminiSparkGrad)"
        style={{ filter: 'drop-shadow(0 0 8px rgba(56,189,248,0.65))' }}
      />
    </svg>
  );
}

/**
 * Renders the single-page Tech Telemetry glass dashboard with Gemini glowing borders.
 */
export function TechTelemetryConsole({
  now,
  mission,
  settings,
  onUpdateSettings,
  aircraft,
  flightStatus,
  flightSource,
  flightError,
  weather,
  weatherStatus,
  player,
  inboundAlert,
  isFullscreen,
  onToggleFullscreen,
  onOpenSettings,
}: TechTelemetryConsoleProps) {
  const [manualHex, setManualHex] = useState<string | null>(null);

  // Auto-resolve legacy saved placeholders to the user's real town name.
  useEffect(() => {
    if (!isLegacyPlaceholderLabel(settings.locationLabel)) return;
    const controller = new AbortController();
    void resolveTownName(settings.lat, settings.lon, controller.signal).then((town) => {
      if (!controller.signal.aborted && town) {
        onUpdateSettings({ locationLabel: town });
      }
    });
    return () => controller.abort();
  }, [settings.lat, settings.lon, settings.locationLabel, onUpdateSettings]);

  const mapView = useMemo(
    () => createWorldMapView(mission.sleigh.lon, mission.sleigh.lat),
    [mission.sleigh.lon, mission.sleigh.lat],
  );
  const flightPaths = useMemo(
    () => buildSantaFlightPaths(mapView, mission),
    [mapView, mission],
  );

  const halfMinuteBucket = Math.floor(now.getTime() / 30_000);
  const terminatorPath = useMemo(() => {
    void halfMinuteBucket;
    return mapView.buildSolarTerminatorPath(now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapView, halfMinuteBucket]);

  const filteredAircraft = useMemo(
    () =>
      aircraft.filter(
        (a) =>
          a.distanceNm <= settings.radarRangeNm &&
          (settings.radarMinAltFt === 0 || (a.altitudeFt ?? 0) >= settings.radarMinAltFt),
      ),
    [aircraft, settings.radarRangeNm, settings.radarMinAltFt],
  );

  const selectedAircraft = useMemo(() => {
    if (manualHex) {
      const match = filteredAircraft.find((a) => a.hex === manualHex);
      if (match) return match;
    }
    if (settings.autoTrack && filteredAircraft.length > 0) {
      return filteredAircraft[0];
    }
    return null;
  }, [manualHex, filteredAircraft, settings.autoTrack]);

  const rudolphVerdict = useMemo(() => evaluateSleighConditions(weather), [weather]);
  const townName = formatTownOnly(settings.locationLabel);

  const hoursLeft = mission.launchCountdown.totalSeconds / 3600;
  const systemBadge = mission.isSimulated
    ? { text: 'TEST MODE', cls: 'text-amber-300' }
    : flightStatus === 'error' && weatherStatus === 'error'
      ? { text: 'FEED OFFLINE', cls: 'text-rose-300' }
      : { text: 'LIVE TRACKER', cls: 'text-emerald-300' };

  const modeLabel =
    mission.phase === 'airborne' && inboundAlert
      ? 'INBOUND ALERT'
      : mission.phase === 'airborne'
        ? 'SLEIGH AIRBORNE'
        : mission.phase === 'complete'
          ? 'MISSION DONE'
          : hoursLeft <= 1
            ? 'T-MINUS ALERT'
            : hoursLeft <= 24
              ? 'LAUNCH PREP'
              : hoursLeft <= 72
                ? 'PRE-FLIGHT'
                : 'COUNTDOWN';

  const clockStr =
    settings.clockMode === 'utc'
      ? `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())}:${pad2(now.getUTCSeconds())} UTC`
      : `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())} LOC`;

  const cd = mission.launchCountdown;
  const timerHeading =
    mission.phase === 'airborne'
      ? 'FLYOVER ETA'
      : mission.phase === 'complete'
        ? 'MISSION STATUS'
        : 'COUNTDOWN TO LAUNCH';
  const timerValue =
    mission.phase === 'pre-launch'
      ? `${pad2(cd.days)}D ${pad2(cd.hours)}:${pad2(cd.minutes)}:${pad2(cd.seconds)}`
      : mission.phase === 'airborne'
        ? (() => {
            const eta = mission.sleigh.userFlyoverEtaSec ?? 0;
            return `${pad2(Math.floor(eta / 3600))}:${pad2(Math.floor((eta % 3600) / 60))}:${pad2(eta % 60)}`;
          })()
        : 'COMPLETE';

  const [homeX, homeY] = mapView.project(settings.lon, settings.lat);
  const [sleighX, sleighY] = mapView.project(mission.sleigh.lon, mission.sleigh.lat);

  // Build concise 6-milestone timeline anchored on the user's town when airborne/pre-launch.
  const timelineStops = useMemo(() => {
    const wps = mission.routeWaypoints;
    if (wps.length <= 6) return wps;
    const picks = [0, 0.2, 0.42, 0.62, 0.82, 1];
    return picks.map((p) =>
      wps.reduce((best, w) =>
        Math.abs(w.progress - p) < Math.abs(best.progress - p) ? w : best,
      ),
    );
  }, [mission.routeWaypoints]);

  // Speed arc gauge calculation (0..5000 KT).
  const speedRatio =
    mission.phase === 'airborne'
      ? Math.max(0.08, Math.min(1, mission.sleigh.groundSpeedKt / 5000))
      : 0.03;
  const arcLen = 220;
  const dashOffset = arcLen * (1 - speedRatio);

  const cycleAlt = () => {
    const idx = MIN_ALT_STEPS.indexOf(settings.radarMinAltFt);
    onUpdateSettings({ radarMinAltFt: MIN_ALT_STEPS[(idx + 1) % MIN_ALT_STEPS.length] });
  };
  const cycleSweep = () => {
    const idx = SWEEP_STEPS.indexOf(settings.radarSweepRate);
    onUpdateSettings({ radarSweepRate: SWEEP_STEPS[(idx + 1) % SWEEP_STEPS.length] });
  };

  return (
    <div
      className="relative w-[1920px] h-[1080px] p-5 flex flex-col gap-3.5 overflow-hidden select-none text-slate-100"
      style={{
        background:
          'radial-gradient(ellipse at 18% 8%, rgba(56, 189, 248, 0.16) 0%, transparent 42%),' +
          'radial-gradient(ellipse at 82% 12%, rgba(168, 85, 247, 0.14) 0%, transparent 40%),' +
          'radial-gradient(ellipse at 50% 95%, rgba(236, 72, 153, 0.08) 0%, transparent 45%),' +
          'linear-gradient(180deg, #070d1a 0%, #040812 100%)',
      }}
    >
      {/* ==================== TOP HEADER BAR ==================== */}
      <header className="gemini-card h-[76px] shrink-0 px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5">
            <GeminiSparkle />
            <span className="font-display text-[22px] font-extrabold tracking-[0.06em] uppercase text-white">
              SANTA TRACKER
            </span>
          </div>

          <span className="gemini-pill px-3.5 py-1 flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                mission.isSimulated
                  ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                  : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
              }`}
            />
            <span className={`font-mono-tech text-[11px] font-bold tracking-[0.08em] ${systemBadge.cls}`}>
              {systemBadge.text}
            </span>
          </span>

          <span className="px-3 py-1 rounded-full bg-slate-800/70 border border-sky-400/25 font-mono-tech text-[11px] font-semibold tracking-[0.08em] text-sky-200 uppercase">
            {townName}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-display text-[13px] font-bold tracking-[0.12em] uppercase text-slate-300">
            GLOBAL FLIGHT TELEMETRY
          </span>
          <span className="px-3 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 font-mono-tech text-[11px] font-bold tracking-[0.08em] text-sky-300">
            {modeLabel}
          </span>
        </div>

        <div className="flex items-center gap-5 shrink-0">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' })
            }
            title="Switch between UTC and Local Time"
            className="text-right cursor-pointer hover:opacity-90"
          >
            <div className="font-mono-tech text-[14px] font-bold text-slate-100 leading-tight">
              {clockStr}
            </div>
            <div className="font-mono-tech text-[10px] tracking-[0.08em] text-slate-400 uppercase">
              {now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
            </div>
          </button>

          <div className="h-9 w-px bg-white/10" />

          <div className="text-right">
            <div className="font-mono-tech text-[9.5px] tracking-[0.14em] text-slate-400 uppercase">
              {timerHeading}
            </div>
            <div
              className="font-mono-tech text-[22px] font-bold tracking-[0.06em] leading-none"
              style={{
                background: 'linear-gradient(90deg, #7dd3fc, #38bdf8, #c084fc)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {timerValue}
            </div>
          </div>
        </div>
      </header>

      {/* ==================== MAIN 3-COLUMN BENTO GRID ==================== */}
      <div className="flex-1 min-h-0 grid grid-cols-[412px_1fr_412px] gap-3.5">
        {/* ---------- LEFT COLUMN ---------- */}
        <div className="min-h-0 flex flex-col gap-3.5">
          {/* Local Weather Card */}
          <section className="gemini-card h-[196px] shrink-0 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-300">
                LOCAL WEATHER CONDITIONS
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-mono-tech font-bold border ${
                  rudolphVerdict.tone === 'red'
                    ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                    : rudolphVerdict.tone === 'amber'
                      ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                      : 'bg-emerald-500/18 border-emerald-400/40 text-emerald-200'
                }`}
              >
                {rudolphVerdict.status}
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-[36px] font-extrabold leading-none text-white">
                  {weather ? formatTemperature(weather.temperatureC, settings.tempUnit) : `--°${settings.tempUnit}`}
                </span>
                <span className="font-mono-tech text-[12px] font-semibold uppercase text-sky-300">
                  {weather?.weatherLabel ?? 'SYNCING...'}
                </span>
              </div>
              <span className="font-mono-tech text-[10px] text-slate-400">
                {weather ? `VIS ${formatVisibility(weather.visibilityM, settings.tempUnit)}` : ''}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between font-mono-tech text-[10px] text-slate-400 mb-1">
                  <span>WIND</span>
                  <span className="text-slate-200 font-bold">
                    {weather
                      ? `${Math.round(weather.windSpeedKt)} KT ${cardinalDirection(weather.windDirectionDeg)}`
                      : '--'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${weather ? Math.min(100, (weather.windSpeedKt / 50) * 100) : 0}%`,
                      background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between font-mono-tech text-[10px] text-slate-400 mb-1">
                  <span>CLOUD COVER</span>
                  <span className="text-slate-200 font-bold">
                    {weather ? `${Math.round(weather.cloudCoverPct)}%` : '--'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${weather ? Math.min(100, weather.cloudCoverPct) : 0}%`,
                      background: 'linear-gradient(90deg, #34d399, #38bdf8, #a855f7)',
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Local Airspace PPI Radar Card */}
          <section className="gemini-card flex-1 min-h-0 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-200">
                  LOCAL AIRSPACE RADAR
                </div>
                <div className="font-mono-tech text-[10px] text-emerald-300/90 truncate">
                  {filteredAircraft.length} LIVE • {flightSource.toUpperCase()}
                </div>
              </div>

              <button
                type="button"
                onClick={cycleAlt}
                className="px-2 py-1 rounded-md bg-slate-800/80 border border-sky-400/25 font-mono-tech text-[9.5px] font-bold text-sky-200 hover:bg-slate-700/80 cursor-pointer"
              >
                ALT: {settings.radarMinAltFt === 0 ? 'ALL' : settings.radarMinAltFt === 5000 ? '5K+' : 'FL180+'}
              </button>
            </div>

            <div className="relative flex-1 min-h-0 flex items-center justify-center">
              <div
                className="relative rounded-full p-2 border border-sky-400/35 flex items-center justify-center"
                style={{
                  width: 316,
                  height: 316,
                  background:
                    'radial-gradient(circle, rgba(16, 42, 62, 0.55) 0%, rgba(5, 11, 22, 0.92) 78%)',
                  boxShadow:
                    'inset 0 0 28px rgba(56, 189, 248, 0.16), 0 0 24px rgba(56, 189, 248, 0.12)',
                }}
              >
                <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 font-mono-tech text-[9px] font-bold text-sky-300/75">
                  N
                </span>
                <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 font-mono-tech text-[9px] font-bold text-sky-300/75">
                  S
                </span>
                <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 font-mono-tech text-[9px] font-bold text-sky-300/75">
                  W
                </span>
                <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 font-mono-tech text-[9px] font-bold text-sky-300/75">
                  E
                </span>

                <div className="w-[294px] h-[294px]">
                  <PpiRadarOverlay
                    aircraft={aircraft}
                    selectedHex={selectedAircraft?.hex ?? null}
                    onSelectHex={(hex) => setManualHex(hex)}
                    radarRangeNm={settings.radarRangeNm}
                    radarGain={settings.radarGain}
                    sweepRate={settings.radarSweepRate}
                    minAltFt={settings.radarMinAltFt}
                    mission={mission}
                    flightStatus={flightStatus}
                    flightError={flightError}
                    diameter={294}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {RADAR_RANGES.map((r) => {
                const active = settings.radarRangeNm === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onUpdateSettings({ radarRangeNm: r })}
                    className={`py-1 rounded-md font-mono-tech text-[10px] font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/25 border border-sky-400/70 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                        : 'bg-slate-800/65 border border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {r} NM
                  </button>
                );
              })}
            </div>
          </section>

          {/* Velocity Arc & Locked Target Card (Always shows BOTH SLEIGH-01 & TARGET) */}
          <section className="gemini-card h-[238px] shrink-0 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-300">
                VELOCITY &amp; TARGET LOCK
              </span>
              <span className="font-mono-tech text-[9.5px] font-bold text-purple-300">
                {settings.autoTrack ? 'AUTO-TRACK' : 'MANUAL'}
              </span>
            </div>

            <div className="flex-1 min-h-0 flex items-center gap-3 pt-1">
              {/* SLEIGH-01 Arc Gauge */}
              <div className="relative w-[166px] h-[166px] shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full">
                  <defs>
                    <linearGradient id="velArcGrad" x1="0" y1="1" x2="1" y2="0">
                      <stop offset="0%" stopColor="#a855f7" />
                      <stop offset="50%" stopColor="#38bdf8" />
                      <stop offset="85%" stopColor="#34d399" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="rgba(148,163,184,0.16)"
                    strokeWidth="9"
                    strokeDasharray="220 290"
                    strokeLinecap="round"
                    transform="rotate(132 60 60)"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke="url(#velArcGrad)"
                    strokeWidth="9"
                    strokeDasharray={`${arcLen} 290`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    transform="rotate(132 60 60)"
                    style={{ transition: 'stroke-dashoffset 450ms ease' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pt-1">
                  <span className="font-mono-tech text-[9px] font-bold tracking-[0.12em] text-sky-300">
                    SLEIGH-01
                  </span>
                  <span className="font-display text-[22px] font-extrabold text-white leading-tight">
                    {mission.phase === 'airborne' ? mission.sleigh.groundSpeedKt : 'STBY'}
                  </span>
                  <span className="font-mono-tech text-[9.5px] text-slate-400">
                    {mission.phase === 'airborne'
                      ? `KT • M${mission.sleigh.machNumber}`
                      : `${Math.round(mission.sleigh.distanceToUserNm)} NM`}
                  </span>
                </div>
              </div>

              {/* Locked Radar Target Details */}
              <div className="flex-1 min-w-0 h-full rounded-xl bg-slate-950/65 border border-sky-400/20 p-3 flex flex-col justify-between">
                <div>
                  <div className="font-mono-tech text-[9px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                    LOCKED TARGET
                  </div>
                  <div className="font-display text-[17px] font-extrabold text-amber-300 truncate mt-0.5">
                    {selectedAircraft
                      ? selectedAircraft.callsign || selectedAircraft.hex.toUpperCase()
                      : 'NO LOCK'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-y-2 gap-x-2 font-mono-tech text-[10.5px]">
                  <div>
                    <div className="text-[8.5px] text-slate-500">ALT</div>
                    <div className="font-bold text-slate-100">
                      {selectedAircraft?.altitudeFt !== null &&
                      selectedAircraft?.altitudeFt !== undefined
                        ? `FL${String(Math.round(selectedAircraft.altitudeFt / 100)).padStart(3, '0')}`
                        : '---'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[8.5px] text-slate-500">SPD</div>
                    <div className="font-bold text-slate-100">
                      {selectedAircraft?.groundSpeedKt !== null &&
                      selectedAircraft?.groundSpeedKt !== undefined
                        ? `${selectedAircraft.groundSpeedKt} KT`
                        : '---'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[8.5px] text-slate-500">DIST</div>
                    <div className="font-bold text-emerald-300">
                      {selectedAircraft ? `${selectedAircraft.distanceNm.toFixed(1)} NM` : '---'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[8.5px] text-slate-500">HDG</div>
                    <div className="font-bold text-sky-300">
                      {selectedAircraft ? `${Math.round(selectedAircraft.bearingDeg)}°` : '---'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ---------- CENTER COLUMN ---------- */}
        <div className="min-h-0 flex flex-col gap-3.5">
          {/* Global Tracker Santa-Centered Vector Map */}
          <section className="gemini-card flex-1 min-h-0 overflow-hidden flex flex-col">
            <div className="relative flex-1 min-h-0 overflow-hidden rounded-[14px]">
              <svg
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                preserveAspectRatio="xMidYMid slice"
                className="w-full h-full block"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 45%, #0c1f3a 0%, #050d1c 80%)',
                }}
              >
                <path d={mapView.geometry.landPath} fill="#183256" fillOpacity="0.92" />
                <path d={terminatorPath} fill="rgba(2, 6, 18, 0.56)" />
                <path
                  d={mapView.geometry.bordersPath}
                  fill="none"
                  stroke="rgba(56, 189, 248, 0.28)"
                  strokeWidth="1"
                />
                <path
                  d={mapView.geometry.coastlinePath}
                  fill="none"
                  stroke="rgba(125, 211, 252, 0.62)"
                  strokeWidth="1.15"
                />

                {/* Faint red dashed trip path */}
                {flightPaths.tripPath && (
                  <path
                    d={flightPaths.tripPath}
                    fill="none"
                    stroke="#f87171"
                    strokeOpacity="0.45"
                    strokeWidth="1.9"
                    strokeDasharray="8 7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Faint green dotted path to next destination */}
                {flightPaths.nextLegPath && (
                  <path
                    d={flightPaths.nextLegPath}
                    fill="none"
                    stroke="#4ade80"
                    strokeOpacity="0.52"
                    strokeWidth="2.3"
                    strokeDasharray="0.5 7.5"
                    strokeLinecap="round"
                  />
                )}

                {flightPaths.nextDestinationPoint && (
                  <circle
                    cx={flightPaths.nextDestinationPoint[0]}
                    cy={flightPaths.nextDestinationPoint[1]}
                    r="3.5"
                    fill="#4ade80"
                    fillOpacity="0.55"
                  />
                )}

                {/* Home Sector beacon */}
                <g transform={`translate(${homeX}, ${homeY})`}>
                  <circle r="13" fill="#38bdf8" fillOpacity="0.18" />
                  <circle r="7" fill="none" stroke="#38bdf8" strokeWidth="1.8" />
                  <circle r="3" fill="#e0f2fe" />
                  <text
                    y="-15"
                    textAnchor="middle"
                    fill="#bae6fd"
                    fontSize="12"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {townName}
                  </text>
                </g>

                {/* Live SLEIGH-01 beacon centered on map */}
                <g transform={`translate(${sleighX}, ${sleighY})`}>
                  <circle
                    r="19"
                    fill="#fbbf24"
                    fillOpacity={mission.phase === 'airborne' ? 0.24 : 0.16}
                  />
                  <circle
                    r="8"
                    fill="#f59e0b"
                    stroke="#fef3c7"
                    strokeWidth="2.2"
                    style={{
                      filter: `drop-shadow(0 0 10px ${
                        mission.phase === 'airborne'
                          ? 'rgba(251,191,36,0.95)'
                          : 'rgba(251,191,36,0.5)'
                      })`,
                    }}
                  />
                  <text
                    x="14"
                    y="4"
                    fill="#fef3c7"
                    fontSize="14"
                    fontFamily="Archivo, sans-serif"
                    fontWeight="800"
                  >
                    SLEIGH-01
                  </text>
                </g>
              </svg>

              {/* Floating Top Glass HUD */}
              <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-col gap-1.5 items-start">
                <div className="flex items-center gap-3 w-full justify-between">
                  <div className="px-3 py-1 rounded-lg bg-slate-950/75 border border-sky-400/25 backdrop-blur-md font-display text-[13px] font-extrabold tracking-[0.1em] uppercase text-white">
                    GLOBAL TRACKER <span className="text-sky-400">//</span> TARGET: SLEIGH-01
                  </div>
                  <div className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-purple-400/30 backdrop-blur-md font-mono-tech text-[10.5px] font-bold text-purple-200">
                    DAYLIGHT TERMINATOR // SOLAR BOUNDARY
                  </div>
                </div>
                <div className="px-3 py-1 rounded-lg bg-slate-950/72 border border-white/10 backdrop-blur-md font-mono-tech text-[11px] text-slate-200">
                  REALTIME LOCATION:{' '}
                  <span className="text-sky-300 font-bold">
                    {formatCoord(mission.sleigh.lat, 'lat')}, {formatCoord(mission.sleigh.lon, 'lon')}
                  </span>{' '}
                  • SPEED:{' '}
                  <span className="text-amber-300 font-bold">
                    {mission.phase === 'airborne'
                      ? `Mach ${mission.sleigh.machNumber} (${mission.sleigh.groundSpeedKt} kt)`
                      : '0 kt (PRE-LAUNCH)'}
                  </span>{' '}
                  • ALT: <span className="text-emerald-300 font-bold">FL{String(mission.sleigh.altitudeFl).padStart(3, '0')}</span>
                </div>
              </div>

              {/* Floating Bottom-Left Glass Telemetry Pills */}
              <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-1.5">
                <div className="px-3 py-1 rounded-lg bg-slate-950/76 border border-white/12 backdrop-blur-md font-mono-tech text-[11px] text-slate-200">
                  PRESENTS DELIVERED:{' '}
                  <span className="text-white font-bold">
                    {mission.sleigh.giftsDelivered.toLocaleString()}
                  </span>
                </div>
                <div className="px-3 py-1 rounded-lg bg-slate-950/76 border border-white/12 backdrop-blur-md font-mono-tech text-[11px] text-slate-200">
                  NEXT STOP:{' '}
                  <span className="text-sky-300 font-bold uppercase">
                    {mission.sleigh.nextCity}
                  </span>
                </div>
                <div className="px-3 py-1 rounded-lg bg-slate-950/76 border border-white/12 backdrop-blur-md font-mono-tech text-[11px] text-slate-200">
                  ROUTE PROGRESS:{' '}
                  <span className="text-emerald-300 font-bold">
                    {mission.sleigh.progressPct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Flight Timeline & Telemetry Stream Card */}
          <section className="gemini-card h-[196px] shrink-0 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-200">
                FLIGHT TIMELINE &amp; TELEMETRY STREAM
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ autoTrack: !settings.autoTrack })}
                  className={`px-2.5 py-0.5 rounded-full font-mono-tech text-[9.5px] font-bold border cursor-pointer ${
                    settings.autoTrack
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                      : 'bg-slate-800/70 border-white/10 text-slate-400'
                  }`}
                >
                  AUTO TRACK
                </button>
                <button
                  type="button"
                  onClick={cycleSweep}
                  className="px-2.5 py-0.5 rounded-full bg-slate-800/70 border border-white/10 font-mono-tech text-[9.5px] font-bold text-slate-200 hover:border-sky-400/40 cursor-pointer uppercase"
                >
                  SWEEP: {settings.radarSweepRate}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ testFlightEnabled: !settings.testFlightEnabled })
                  }
                  className={`px-2.5 py-0.5 rounded-full font-mono-tech text-[9.5px] font-bold border cursor-pointer ${
                    settings.testFlightEnabled
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
                      : 'bg-slate-800/70 border-white/10 text-slate-400'
                  }`}
                >
                  {settings.testFlightEnabled ? 'SIM ACTIVE' : 'TEST FLIGHT'}
                </button>
              </div>
            </div>

            {/* Multi-stop Waypoint Progress Track */}
            <div className="relative pt-2 pb-1">
              <div className="h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.max(4, mission.sleigh.progressPct)}%`,
                    background: 'linear-gradient(90deg, #38bdf8, #818cf8, #c084fc)',
                    boxShadow: '0 0 12px rgba(56, 189, 248, 0.55)',
                  }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                {timelineStops.map((wp, idx) => {
                  const passed = mission.routeProgress >= wp.progress;
                  return (
                    <div
                      key={`${wp.id}-${idx}`}
                      className="flex flex-col items-center min-w-0 max-w-[140px]"
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full border mb-1 ${
                          passed
                            ? 'bg-sky-300 border-white shadow-[0_0_8px_rgba(56,189,248,0.9)]'
                            : 'bg-slate-900 border-slate-500'
                        }`}
                      />
                      <span
                        className={`font-mono-tech text-[9.5px] font-bold uppercase truncate w-full text-center ${
                          passed ? 'text-sky-200' : 'text-slate-400'
                        }`}
                      >
                        {wp.isUserSector ? townName : wp.city}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Decorative ambient telemetry bar strip */}
            <div className="h-[34px] flex items-center justify-between gap-[3px] opacity-75">
              {Array.from({ length: 64 }, (_, i) => {
                const wave =
                  Math.abs(Math.sin(i * 0.34 + now.getUTCSeconds() * 0.35)) * 0.72 +
                  0.18;
                const col =
                  i < 24 ? '#38bdf8' : i < 44 ? '#818cf8' : '#c084fc';
                return (
                  <span
                    key={i}
                    style={{
                      height: `${Math.round(wave * 100)}%`,
                      backgroundColor: col,
                      opacity: 0.4 + wave * 0.55,
                    }}
                    className="flex-1 rounded-full transition-all duration-300"
                  />
                );
              })}
            </div>
          </section>
        </div>

        {/* ---------- RIGHT COLUMN ---------- */}
        <div className="min-h-0 flex flex-col gap-3.5">
          {/* Now Playing / YouTube Music Controls */}
          <section className="gemini-card h-[296px] shrink-0 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-300">
                NOW PLAYING // SOUNDTRACK
              </span>
              <span className="font-mono-tech text-[10px] text-sky-300">
                {player.playlistLength > 0
                  ? `${player.playlistIndex + 1}/${player.playlistLength}`
                  : 'READY'}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-3.5 text-left group cursor-pointer"
            >
              <div
                className="w-[82px] h-[82px] rounded-xl shrink-0 flex items-center justify-center border border-sky-400/35"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(56,189,248,0.28) 0%, rgba(168,85,247,0.28) 60%, rgba(236,72,153,0.24) 100%)',
                }}
              >
                <span className="material-symbols-outlined text-[38px] text-sky-100">
                  {player.isPlaying ? 'graphic_eq' : 'music_note'}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="font-display text-[16px] font-bold text-white leading-snug line-clamp-2 group-hover:text-sky-200 transition-colors">
                  {player.error
                    ? player.error
                    : player.playlistId
                      ? player.trackTitle
                      : 'Holiday Playlist Ready'}
                </div>
                <div className="font-mono-tech text-[10.5px] text-slate-400 mt-1">
                  {player.playlistId
                    ? player.isPlaying
                      ? 'PLAYING • YOUTUBE MUSIC'
                      : 'PAUSED • CLICK PLAY'
                    : 'Click to load YouTube Music URL'}
                </div>
              </div>
            </button>

            {/* Transport buttons */}
            <div className="flex items-center justify-between px-4">
              <button
                type="button"
                onClick={player.toggleShuffle}
                title="Shuffle"
                className={`cursor-pointer ${
                  player.isShuffled ? 'text-sky-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">shuffle</span>
              </button>
              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.prev}
                title="Previous Track"
                className="text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[28px]">skip_previous</span>
              </button>
              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.togglePlay}
                title={player.isPlaying ? 'Pause' : 'Play'}
                className="w-12 h-12 rounded-full flex items-center justify-center text-white disabled:opacity-45 cursor-pointer transition-transform hover:scale-105"
                style={{
                  background: 'linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #a855f7 100%)',
                  boxShadow: '0 0 18px rgba(56,189,248,0.55)',
                }}
              >
                <span className="material-symbols-outlined text-[28px]">
                  {player.isPlaying ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.next}
                title="Next Track"
                className="text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[28px]">skip_next</span>
              </button>
              <button
                type="button"
                onClick={player.toggleMute}
                title={player.isMuted ? 'Unmute' : 'Mute'}
                className={`cursor-pointer ${
                  player.isMuted ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {player.isMuted ? 'volume_off' : 'volume_up'}
                </span>
              </button>
            </div>

            {/* Volume slider */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono-tech text-[9.5px] text-slate-400">
                <span>OUTPUT VOLUME</span>
                <span className="text-sky-300 font-bold">
                  {player.isMuted ? 'MUTED' : `${player.volume}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={player.volume}
                onChange={(e) => player.setVolume(Number(e.target.value))}
                aria-label="Output volume"
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>
          </section>

          {/* Audio Spectrum Visualizer Card */}
          <section className="gemini-card flex-1 min-h-0 p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-300">
                AUDIO SPECTRUM VISUALIZER
              </span>
              <span className="font-mono-tech text-[9.5px] font-bold text-emerald-300">
                {player.isPlaying && !player.isMuted ? 'ACTIVE' : 'STANDBY'}
              </span>
            </div>

            <div className="flex-1 min-h-0">
              <AudioSpectrumCanvas
                isPlaying={player.isPlaying}
                isMuted={player.isMuted}
                volume={player.volume}
              />
            </div>
          </section>

          {/* Controls // System & Display */}
          <section className="gemini-card h-[228px] shrink-0 p-4 flex flex-col justify-between">
            <span className="font-display text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-slate-300">
              CONTROLS // SYSTEM &amp; DISPLAY
            </span>

            <div className="grid grid-cols-2 grid-rows-3 gap-2.5 flex-1 pt-2.5">
              <button
                type="button"
                onClick={onOpenSettings}
                className="gemini-settings-pulse rounded-lg border border-red-500/80 flex items-center justify-center gap-2 font-display text-[12px] font-extrabold tracking-[0.09em] uppercase text-red-100 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">settings</span>
                SETTINGS
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                className={`rounded-lg border flex items-center justify-center gap-2 font-display text-[12px] font-bold tracking-[0.08em] uppercase cursor-pointer transition-colors ${
                  isFullscreen
                    ? 'bg-sky-500/25 border-sky-400/70 text-sky-100'
                    : 'bg-slate-800/60 border-white/12 text-slate-200 hover:border-sky-400/45'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">fullscreen</span>
                {isFullscreen ? 'EXIT FULL' : 'FULL SCREEN'}
              </button>

              <button
                type="button"
                onClick={player.toggleMute}
                className={`rounded-lg border flex items-center justify-center gap-2 font-display text-[12px] font-bold tracking-[0.08em] uppercase cursor-pointer transition-colors ${
                  player.isMuted
                    ? 'bg-rose-500/22 border-rose-400/60 text-rose-100'
                    : 'bg-slate-800/60 border-white/12 text-slate-200 hover:border-sky-400/45'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">
                  {player.isMuted ? 'volume_off' : 'volume_up'}
                </span>
                {player.isMuted ? 'UNMUTE' : 'MUTE AUDIO'}
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ wallMode: !settings.wallMode })}
                className={`rounded-lg border flex items-center justify-center gap-2 font-display text-[12px] font-bold tracking-[0.08em] uppercase cursor-pointer transition-colors ${
                  settings.wallMode
                    ? 'bg-purple-500/25 border-purple-400/65 text-purple-100'
                    : 'bg-slate-800/60 border-white/12 text-slate-200 hover:border-purple-400/45'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">tv</span>
                WALL LOCK
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ testFlightEnabled: !settings.testFlightEnabled })
                }
                className={`rounded-lg border flex items-center justify-center gap-2 font-display text-[12px] font-bold tracking-[0.08em] uppercase cursor-pointer transition-colors ${
                  settings.testFlightEnabled
                    ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                    : 'bg-slate-800/60 border-white/12 text-slate-200 hover:border-amber-400/45'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">flight_takeoff</span>
                TEST FLIGHT
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ tempUnit: settings.tempUnit === 'F' ? 'C' : 'F' })
                }
                className="rounded-lg bg-slate-800/60 border border-white/12 hover:border-sky-400/45 flex items-center justify-center gap-2 font-display text-[12px] font-bold tracking-[0.08em] uppercase text-slate-200 cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[17px]">thermostat</span>
                UNITS °{settings.tempUnit}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
