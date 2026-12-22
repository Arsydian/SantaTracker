/**
 * Locked 1920x1080 single-page Arsydian Silent Night console featuring frosted obsidian
 * glass cards with crystalline rime corners, full-perimeter alternating red/warm-white
 * C9 Christmas lights, falling snow, sculpted moonlit snowbanks, Arsydian A-mark header,
 * live Santa-centered world map, 360-degree ADS-B radar, combined flight/audio visualizer,
 * live hourly weather forecast, and working quick-control toggles.
 */

import { useEffect, useMemo, useState } from 'react';
import { PpiRadarOverlay } from '../components/norad/PpiRadarOverlay';
import { FlightAudioVisualizerCanvas } from '../components/silent-night/FlightAudioVisualizerCanvas';
import { PerimeterLightsFrame } from '../components/silent-night/PerimeterLightsFrame';
import { SilentNightBackdrop } from '../components/silent-night/SilentNightBackdrop';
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
} from '../types/settings';
import type {
  AircraftContact,
  MissionState,
  WeatherTelemetry,
} from '../types/telemetry';

export interface SilentNightConsoleProps {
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
  onRefreshFlights: () => void;
}

const RADAR_RANGES: readonly RadarRangeNm[] = [25, 50, 100, 250];
const MIN_ALT_STEPS: readonly RadarMinAltFt[] = [0, 5000, 18000];
const TOTAL_GIFTS_TARGET = 7_920_000_000;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function wmoIcon(code: number): string {
  if (code === 0) return 'clear_night';
  if (code === 1 || code === 2) return 'partly_cloudy_night';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'foggy';
  if (code >= 71 && code <= 77) return 'weather_snowy';
  if (code === 85 || code === 86) return 'weather_snowy';
  if (code >= 95) return 'thunderstorm';
  return 'rainy';
}

function formatHourShort(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(11, 16);
  const h = dt.getHours();
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

function estimateDewPointC(tempC: number, humidityPct: number): number {
  const rh = Math.max(1, Math.min(100, humidityPct));
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * tempC) / (b + tempC) + Math.log(rh / 100);
  return (b * alpha) / (a - alpha);
}

/**
 * Authentic Arsydian three-piece mark (white left bar, gray right leg, crimson inner chevron).
 */
function ArsydianLogoMark() {
  return (
    <img
      src="/textures/arsydian-mark.png"
      alt="Arsydian logo"
      draggable={false}
      className="h-[52px] w-auto shrink-0 select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
    />
  );
}

/**
 * Renders the single-page Arsydian Silent Night frosted glass telemetry console.
 */
export function SilentNightConsole({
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
  onRefreshFlights,
}: SilentNightConsoleProps) {
  const [manualHex, setManualHex] = useState<string | null>(null);
  const [refreshSpin, setRefreshSpin] = useState(false);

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

  const [homeX, homeY] = mapView.project(settings.lon, settings.lat);
  const [sleighX, sleighY] = mapView.project(mission.sleigh.lon, mission.sleigh.lat);

  const cd = mission.launchCountdown;
  const countdownHeading =
    mission.phase === 'airborne'
      ? 'LOCAL FLYOVER ETA'
      : mission.phase === 'complete'
        ? 'MISSION COMPLETE'
        : 'SANTA LAUNCH COUNTDOWN';

  const cdDigits =
    mission.phase === 'pre-launch'
      ? [
          { val: pad2(cd.days), label: 'DAYS' },
          { val: pad2(cd.hours), label: 'HOURS' },
          { val: pad2(cd.minutes), label: 'MINUTES' },
          { val: pad2(cd.seconds), label: 'SECONDS' },
        ]
      : mission.phase === 'airborne'
        ? (() => {
            const eta = mission.sleigh.userFlyoverEtaSec ?? 0;
            const d = Math.floor(eta / 86400);
            const h = Math.floor((eta % 86400) / 3600);
            const m = Math.floor((eta % 3600) / 60);
            const s = eta % 60;
            return [
              { val: pad2(d), label: 'DAYS' },
              { val: pad2(h), label: 'HOURS' },
              { val: pad2(m), label: 'MINUTES' },
              { val: pad2(s), label: 'SECONDS' },
            ];
          })()
        : [
            { val: '00', label: 'DAYS' },
            { val: '00', label: 'HOURS' },
            { val: '00', label: 'MINUTES' },
            { val: '00', label: 'SECONDS' },
          ];

  const statusMeta = mission.isSimulated
    ? { label: 'TEST MODE', dot: 'bg-amber-400', text: 'text-amber-300' }
    : flightStatus === 'error' && weatherStatus === 'error'
      ? { label: 'OFFLINE', dot: 'bg-rose-500', text: 'text-rose-300' }
      : { label: 'OPERATIONAL', dot: 'bg-emerald-400', text: 'text-emerald-400' };

  const clockStr =
    settings.clockMode === 'utc'
      ? `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).toUpperCase()}, ${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())}:${pad2(now.getUTCSeconds())} UTC`
      : `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).toUpperCase()}, ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())} LOC`;

  const airspeedMph = Math.round(mission.sleigh.groundSpeedKt * 1.15078);
  const dewPointC = weather ? estimateDewPointC(weather.temperatureC, weather.humidityPct) : null;
  const baroDisplay =
    weather?.pressureHpa !== undefined
      ? settings.tempUnit === 'F'
        ? `${(weather.pressureHpa * 0.02953).toFixed(2)} IN`
        : `${Math.round(weather.pressureHpa)} HPA`
      : '--';

  // 12x5 emerald LED matrix filling based on sleigh airspeed / mission readiness
  const litColumns =
    mission.phase === 'airborne'
      ? Math.max(4, Math.min(12, Math.round((mission.sleigh.groundSpeedKt / 3600) * 12)))
      : 3;

  const handleRefresh = () => {
    setRefreshSpin(true);
    onRefreshFlights();
    window.setTimeout(() => setRefreshSpin(false), 650);
  };

  const cycleRange = () => {
    const idx = RADAR_RANGES.indexOf(settings.radarRangeNm);
    onUpdateSettings({ radarRangeNm: RADAR_RANGES[(idx + 1) % RADAR_RANGES.length] });
  };

  const cycleAlt = () => {
    const idx = MIN_ALT_STEPS.indexOf(settings.radarMinAltFt);
    onUpdateSettings({ radarMinAltFt: MIN_ALT_STEPS[(idx + 1) % MIN_ALT_STEPS.length] });
  };

  const departedLabel =
    mission.recentWaypoints.length > 0
      ? mission.recentWaypoints[mission.recentWaypoints.length - 1].city
      : 'NORTH POLE';
  const currentLabel =
    mission.phase === 'airborne'
      ? inboundAlert
        ? 'INBOUND ALERT'
        : 'EN ROUTE'
      : mission.phase === 'complete'
        ? 'RETURNED'
        : 'PRE-LAUNCH';

  return (
    <div className="relative w-[1920px] h-[1080px] overflow-hidden select-none text-slate-100">
      {/* Winter sky, falling snow, sleigh silhouette flyby & sculpted snowbanks */}
      <SilentNightBackdrop />

      {/* Inner padded console workspace (1804 x 976) inside perimeter lights */}
      <div className="relative z-10 w-full h-full pt-[50px] px-[58px] pb-[54px] flex flex-col gap-3.5">
        {/* ==================== HEADER (84px) ==================== */}
        <header className="h-[84px] shrink-0 flex items-center justify-between gap-4">
          {/* Left: Arsydian brand logo */}
          <div className="flex items-center gap-3.5 min-w-0">
            <ArsydianLogoMark />
            <div className="leading-none">
              <div className="font-display text-[36px] font-extrabold tracking-[0.06em] text-white leading-none">
                ARSYDIAN
              </div>
              <div className="font-mono-tech text-[12px] tracking-[0.06em] text-slate-300 mt-1">
                Operations : Telemetry : Santa Tracker
              </div>
            </div>
          </div>

          {/* Center: Frosted Launch Countdown Pill */}
          <div className="sn-card sn-card-compact px-7 py-2 flex flex-col items-center justify-center shrink-0">
            <div className="font-display text-[10px] font-bold tracking-[0.18em] text-rose-400 uppercase mb-0.5">
              {countdownHeading}
            </div>
            <div className="flex items-baseline gap-2.5">
              {cdDigits.map((seg, idx) => (
                <div key={seg.label} className="flex items-baseline gap-2.5">
                  <div className="flex flex-col items-center">
                    <span className="font-mono-tech text-[28px] font-bold tracking-[0.06em] text-white leading-none">
                      {seg.val}
                    </span>
                    <span className="font-mono-tech text-[8.5px] tracking-[0.14em] text-slate-400 mt-0.5">
                      {seg.label}
                    </span>
                  </div>
                  {idx < cdDigits.length - 1 && (
                    <span className="font-mono-tech text-[24px] font-bold text-slate-400 leading-none -translate-y-2">
                      :
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Status + Clock + Frosted Action Buttons */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' })
              }
              title="Toggle UTC / Local Time"
              className="text-right cursor-pointer hover:opacity-90"
            >
              <div className="flex items-center justify-end gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${statusMeta.dot} shadow-[0_0_8px_currentColor]`}
                />
                <span className="font-display text-[12px] font-bold tracking-[0.08em] text-slate-200 uppercase">
                  SYSTEM STATUS:{' '}
                  <span className={statusMeta.text}>{statusMeta.label}</span>
                </span>
              </div>
              <div className="font-mono-tech text-[11.5px] text-slate-300 mt-0.5">
                {clockStr}
              </div>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                className="sn-btn px-3.5 py-2 flex items-center gap-1.5 text-[12px] font-semibold text-slate-100 hover:border-sky-300/60 cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${refreshSpin ? 'animate-spin' : ''}`}
                >
                  refresh
                </span>
                Refresh
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="sn-btn px-3.5 py-2 flex items-center gap-1.5 text-[12px] font-semibold text-slate-100 hover:border-sky-300/60 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
                </span>
                {isFullscreen ? 'Exit Full' : 'Full Screen'}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="sn-settings-pulse rounded-[12px] border border-red-400/90 px-4 py-2 flex items-center gap-1.5 text-[12px] font-bold text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">settings</span>
                Settings
              </button>
            </div>
          </div>
        </header>

        {/* ==================== MAIN CONSOLE GRID (878px) ==================== */}
        <div className="flex-1 min-h-0 grid grid-cols-[1356px_1fr] gap-3.5">
          {/* ---------- LEFT + CENTER AREA (1356px) ---------- */}
          <div className="min-h-0 flex flex-col gap-3.5">
            {/* Top Row (546px) */}
            <div className="h-[546px] shrink-0 grid grid-cols-[418px_1fr] gap-3.5">
              {/* Left Stack (418px) */}
              <div className="flex flex-col gap-3.5 min-h-0">
                {/* 01 // SLEIGH */}
                <section className="sn-card h-[266px] shrink-0 p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="sn-tag">01 // SLEIGH</span>
                    <span className="font-mono-tech text-[10px] font-semibold text-emerald-300 uppercase">
                      {mission.phase === 'airborne' ? 'ACTIVE FLIGHT' : 'PRE-LAUNCH'}
                    </span>
                  </div>

                  <div>
                    <div className="font-display text-[11px] font-bold tracking-[0.14em] text-slate-300 uppercase">
                      SLEIGH FLIGHT TELEMETRY
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-display text-[42px] font-extrabold leading-none text-white tracking-tight">
                          {mission.phase === 'airborne'
                            ? `MACH ${mission.sleigh.machNumber}`
                            : 'STANDBY'}
                        </div>
                        <div className="font-mono-tech text-[11px] text-slate-300 mt-1">
                          AIRSPEED: {airspeedMph.toLocaleString()} MPH ({mission.sleigh.groundSpeedKt} KT)
                        </div>
                      </div>

                      {/* 12x5 glowing emerald LED status matrix */}
                      <div className="grid grid-cols-12 gap-[4px] p-2 rounded-lg bg-black/45 border border-emerald-400/20 shrink-0">
                        {Array.from({ length: 60 }, (_, idx) => {
                          const col = idx % 12;
                          const row = Math.floor(idx / 12);
                          const isLit =
                            col < litColumns && (mission.phase === 'airborne' || row >= 2);
                          return (
                            <span
                              key={idx}
                              className={`w-[5.5px] h-[5.5px] rounded-[1.5px] ${
                                isLit
                                  ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.9)]'
                                  : 'bg-emerald-950/70'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-white/10 font-mono-tech text-[10.5px]">
                    <div className="text-slate-400 truncate">
                      ALTITUDE:{' '}
                      <span className="text-white font-bold">
                        {mission.sleigh.altitudeFt.toLocaleString()} FT
                      </span>
                    </div>
                    <div className="text-slate-400 truncate">
                      HEADING:{' '}
                      <span className="text-white font-bold">
                        {Math.round(mission.sleigh.headingDeg)}° {cardinalDirection(mission.sleigh.headingDeg)}
                      </span>
                    </div>
                    <div className="text-slate-400 truncate">
                      DIST TO YOU:{' '}
                      <span className="text-sky-300 font-bold">
                        {Math.round(mission.sleigh.distanceToUserNm).toLocaleString()} NM
                      </span>
                    </div>
                    <div className="text-slate-400 truncate">
                      NEXT STOP:{' '}
                      <span className="text-white font-bold uppercase">
                        {mission.sleigh.nextCity}
                      </span>
                    </div>
                  </div>
                </section>

                {/* 02 // CHRISTMAS MUSIC PLAYER */}
                <section className="sn-card h-[266px] shrink-0 p-4 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="sn-tag">02 // CHRISTMAS MUSIC PLAYER</span>
                    <span className="font-mono-tech text-[10px] text-slate-300">
                      {player.playlistLength > 0
                        ? `${player.playlistIndex + 1}/${player.playlistLength}`
                        : 'READY'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      title="Configure YouTube Music playlist in Settings"
                      className="w-[92px] h-[92px] rounded-xl shrink-0 border border-sky-200/35 overflow-hidden flex flex-col items-center justify-center cursor-pointer hover:border-sky-300/75"
                      style={{
                        background:
                          'linear-gradient(160deg, #1d3557 0%, #457b9d 45%, #a8dadc 100%)',
                      }}
                    >
                      <span className="material-symbols-outlined text-[40px] text-white drop-shadow">
                        {player.isPlaying ? 'graphic_eq' : 'music_note'}
                      </span>
                      <span className="font-mono-tech text-[8.5px] font-bold tracking-[0.12em] text-white/90 uppercase">
                        HOLIDAY
                      </span>
                    </button>

                    <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div className="font-display text-[17px] font-bold text-white leading-tight truncate">
                          {player.error
                            ? player.error
                            : player.playlistId
                              ? player.trackTitle
                              : 'Holiday Playlist Ready'}
                        </div>
                        <div className="font-mono-tech text-[10.5px] text-slate-300 truncate mt-0.5">
                          {player.playlistId
                            ? player.isPlaying
                              ? 'Streaming via YouTube Music'
                              : 'Paused • Press play to listen'
                            : 'Open Settings to paste playlist URL'}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pr-2">
                        <button
                          type="button"
                          disabled={!player.playlistId}
                          onClick={player.prev}
                          title="Previous"
                          className="text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[24px]">skip_previous</span>
                        </button>
                        <button
                          type="button"
                          disabled={!player.playlistId}
                          onClick={player.togglePlay}
                          title={player.isPlaying ? 'Pause' : 'Play'}
                          className="w-10 h-10 rounded-full bg-white/15 border border-white/35 flex items-center justify-center text-white hover:bg-white/25 disabled:opacity-40 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[24px]">
                            {player.isPlaying ? 'pause' : 'play_arrow'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={!player.playlistId}
                          onClick={player.next}
                          title="Next"
                          className="text-slate-200 hover:text-white disabled:opacity-35 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[24px]">skip_next</span>
                        </button>
                        <button
                          type="button"
                          onClick={player.toggleShuffle}
                          title="Shuffle"
                          className={`cursor-pointer ${
                            player.isShuffled ? 'text-sky-300' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[19px]">shuffle</span>
                        </button>
                        <button
                          type="button"
                          onClick={player.toggleMute}
                          title={player.isMuted ? 'Unmute' : 'Mute'}
                          className={`cursor-pointer ${
                            player.isMuted ? 'text-rose-400' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[19px]">
                            {player.isMuted ? 'volume_off' : 'volume_up'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Level bar & footer */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={player.volume}
                        onChange={(e) => player.setVolume(Number(e.target.value))}
                        aria-label="Music player volume"
                        className="flex-1 h-1.5 accent-sky-400 cursor-pointer"
                      />
                      <span className="font-mono-tech text-[10px] text-slate-300 w-10 text-right">
                        {player.isMuted ? 'MUTE' : `${player.volume}%`}
                      </span>
                    </div>
                    <div className="font-mono-tech text-[10px] text-slate-400 truncate">
                      {player.playlistId
                        ? `PLAYLIST ACTIVE • ${player.isShuffled ? 'SHUFFLE ON' : 'IN ORDER'}`
                        : 'TIP: Paste any public YouTube Music playlist URL in Settings'}
                    </div>
                  </div>
                </section>
              </div>

              {/* Center World Map Card (924 x 546) */}
              <section className="sn-card overflow-hidden flex flex-col p-4">
                <div className="flex items-center justify-between mb-2 relative z-10">
                  <span className="font-display text-[15px] font-bold tracking-[0.08em] text-white uppercase">
                    SANTA FLIGHT TRACKER &amp; WORLD RADAR
                  </span>
                  <span className="font-mono-tech text-[10.5px] text-sky-200/90 uppercase">
                    HOME: {townName}
                  </span>
                </div>

                <div className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-sky-200/15 bg-[#0a131f]">
                  <svg
                    viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                    preserveAspectRatio="xMidYMid slice"
                    className="w-full h-full block"
                    style={{
                      background:
                        'radial-gradient(ellipse at 50% 45%, #16293d 0%, #09121d 84%)',
                    }}
                  >
                    <path d={mapView.geometry.landPath} fill="#354b62" fillOpacity="0.88" />
                    <path d={terminatorPath} fill="rgba(4, 9, 18, 0.45)" />
                    <path
                      d={mapView.geometry.bordersPath}
                      fill="none"
                      stroke="rgba(165, 214, 245, 0.34)"
                      strokeWidth="0.9"
                    />
                    <path
                      d={mapView.geometry.coastlinePath}
                      fill="none"
                      stroke="rgba(147, 219, 252, 0.65)"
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

                    {/* Home Sector marker */}
                    <g transform={`translate(${homeX}, ${homeY})`}>
                      <circle r="11" fill="#38bdf8" fillOpacity="0.2" />
                      <circle r="5.5" fill="none" stroke="#7dd3fc" strokeWidth="1.7" />
                      <circle r="2.5" fill="#ffffff" />
                      <text
                        y="-13"
                        textAnchor="middle"
                        fill="#e0f2fe"
                        fontSize="11.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {townName}
                      </text>
                    </g>

                    {/* Live glowing crimson sleigh beacon centered on map */}
                    <g transform={`translate(${sleighX}, ${sleighY})`}>
                      <circle
                        r="20"
                        fill="#ef4444"
                        fillOpacity={mission.phase === 'airborne' ? 0.28 : 0.18}
                      />
                      <circle
                        r="8"
                        fill="#ef4444"
                        stroke="#ffffff"
                        strokeWidth="2"
                        style={{
                          filter: `drop-shadow(0 0 10px ${
                            mission.phase === 'airborne'
                              ? 'rgba(239,68,68,0.95)'
                              : 'rgba(239,68,68,0.5)'
                          })`,
                        }}
                      />
                      <text
                        x="13"
                        y="4"
                        fill="#ffffff"
                        fontSize="12.5"
                        fontFamily="Inter, sans-serif"
                        fontWeight="800"
                      >
                        SLEIGH-01
                      </text>
                    </g>
                  </svg>

                  {/* Top-left floating frosted coordinates badge */}
                  <div className="pointer-events-none absolute top-3 left-3 rounded-xl bg-slate-950/72 border border-sky-200/30 backdrop-blur-md px-3.5 py-2 flex flex-col gap-1">
                    <span className="material-symbols-outlined text-[22px] text-sky-200">
                      {mission.phase === 'airborne' ? 'flight_takeoff' : 'ac_unit'}
                    </span>
                    <div className="font-mono-tech text-[10.5px] font-semibold text-white">
                      LAT: {formatCoord(mission.sleigh.lat, 'lat')}
                    </div>
                    <div className="font-mono-tech text-[10.5px] font-semibold text-sky-200">
                      LON: {formatCoord(mission.sleigh.lon, 'lon')}
                    </div>
                  </div>

                  {/* Bottom-right mini green radar medallion */}
                  <div className="pointer-events-none absolute bottom-12 right-4 flex flex-col items-center gap-1">
                    <div className="relative w-[78px] h-[78px] rounded-full border border-emerald-400/65 bg-emerald-950/55 shadow-[0_0_18px_rgba(16,185,129,0.35)] flex items-center justify-center overflow-hidden">
                      <div className="absolute inset-2 rounded-full border border-emerald-400/30" />
                      <div className="absolute inset-4 rounded-full border border-emerald-400/25" />
                      <div className="absolute inset-x-0 top-1/2 h-px bg-emerald-400/25" />
                      <div className="absolute inset-y-0 left-1/2 w-px bg-emerald-400/25" />
                      <div
                        className="absolute inset-0 rounded-full animate-spin"
                        style={{
                          animationDuration: '4.5s',
                          background:
                            'conic-gradient(from 0deg, rgba(16,185,129,0.55) 0deg, rgba(16,185,129,0) 68deg)',
                        }}
                      />
                      <span className="w-2 h-2 rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
                    </div>
                  </div>

                  {/* Bottom telemetry breadcrumb & presents counter pill */}
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2 font-mono-tech text-[10.5px] bg-slate-950/68 border border-white/15 rounded-lg px-3 py-1 backdrop-blur-md">
                        <span className="text-slate-400">
                          DEPARTED:{' '}
                          <span className="text-white font-bold uppercase">{departedLabel}</span>
                        </span>
                        <span className="text-sky-300">→</span>
                        <span className="text-slate-400">
                          STATUS:{' '}
                          <span className="text-emerald-300 font-bold uppercase">{currentLabel}</span>
                        </span>
                        <span className="text-sky-300">→</span>
                        <span className="text-slate-400">
                          NEXT:{' '}
                          <span className="text-white font-bold uppercase">
                            {mission.sleigh.nextCity}
                          </span>
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-2 rounded-lg bg-slate-950/76 border border-sky-200/28 px-3.5 py-1.5 backdrop-blur-md w-fit">
                        <span className="font-mono-tech text-[11px] font-semibold tracking-[0.06em] text-slate-300 uppercase">
                          PRESENTS DELIVERED:
                        </span>
                        <span className="font-mono-tech text-[14px] font-bold text-white">
                          {mission.sleigh.giftsDelivered.toLocaleString()}
                        </span>
                        <span className="font-mono-tech text-[11px] text-slate-400">
                          / {TOTAL_GIFTS_TARGET.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="font-mono-tech text-[10.5px] font-bold tracking-[0.08em] uppercase bg-slate-950/72 border border-white/15 rounded-md px-2.5 py-1 backdrop-blur-md">
                      SLEIGH RADAR:{' '}
                      <span
                        className={
                          mission.phase === 'airborne' ? 'text-emerald-400' : 'text-amber-300'
                        }
                      >
                        {mission.phase === 'airborne' ? 'ACTIVE' : 'STANDBY'}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* Bottom Row (318px) */}
            <div className="h-[318px] shrink-0 grid grid-cols-2 gap-3.5">
              {/* Flight Profile & Audio Visualizer */}
              <section className="sn-card p-4 flex flex-col justify-between min-h-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[14px] font-bold tracking-[0.08em] text-white uppercase">
                    FLIGHT PROFILE &amp; AUDIO VISUALIZER
                  </span>
                  <div className="flex items-center gap-3 font-mono-tech text-[10.5px] text-slate-300">
                    <span>
                      ALT:{' '}
                      <span className="text-sky-300 font-bold">
                        FL{String(mission.sleigh.altitudeFl).padStart(3, '0')}
                      </span>
                    </span>
                    <span>
                      PROG:{' '}
                      <span className="text-white font-bold">
                        {mission.sleigh.progressPct.toFixed(1)}%
                      </span>
                    </span>
                    <span>
                      PITCH: <span className="text-emerald-300 font-bold">0.2°</span>
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-h-0 mt-2">
                  <FlightAudioVisualizerCanvas
                    now={now}
                    progressPct={mission.sleigh.progressPct}
                    isPlaying={player.isPlaying}
                    isMuted={player.isMuted}
                    volume={player.volume}
                  />
                </div>
              </section>

              {/* 03 // WEATHER */}
              <section className="sn-card p-4 flex flex-col justify-between min-h-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="sn-tag">03 // WEATHER</span>
                    <span className="font-display text-[12px] font-bold tracking-[0.08em] text-slate-200 uppercase truncate">
                      LOCAL WEATHER // {townName}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono-tech text-[9.5px] font-bold border ${
                      rudolphVerdict.tone === 'red'
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : rudolphVerdict.tone === 'amber'
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    }`}
                  >
                    {rudolphVerdict.status}
                  </span>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-[175px_1fr_230px] gap-3 items-center py-2">
                  {/* Large current temp */}
                  <div className="flex flex-col justify-center">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[48px] font-extrabold leading-none text-white">
                        {weather
                          ? formatTemperature(weather.temperatureC, settings.tempUnit)
                          : `--°${settings.tempUnit}`}
                      </span>
                      <span className="material-symbols-outlined text-[36px] text-sky-200">
                        {weather ? wmoIcon(weather.weatherCode) : 'cloud'}
                      </span>
                    </div>
                    <div className="font-display text-[12px] font-bold tracking-[0.08em] text-slate-200 uppercase mt-2">
                      {weather?.weatherLabel ?? 'SYNCING...'}
                    </div>
                    <div className="font-mono-tech text-[11px] text-slate-300 mt-1">
                      FEELS LIKE:{' '}
                      <span className="text-sky-300 font-bold">
                        {weather
                          ? formatTemperature(weather.apparentTemperatureC, settings.tempUnit)
                          : '--'}
                      </span>
                    </div>
                  </div>

                  {/* Surface telemetry stats */}
                  <div className="space-y-1.5 font-mono-tech text-[11px] border-x border-white/10 px-3">
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px] text-sky-300">
                          air
                        </span>
                        WIND
                      </span>
                      <span className="text-white font-bold">
                        {weather
                          ? `${Math.round(weather.windSpeedKt)} KT ${cardinalDirection(weather.windDirectionDeg)}`
                          : '--'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px] text-sky-300">
                          humidity_percentage
                        </span>
                        HUMIDITY
                      </span>
                      <span className="text-white font-bold">
                        {weather ? `${weather.humidityPct}%` : '--'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px] text-sky-300">
                          visibility
                        </span>
                        VISIBILITY
                      </span>
                      <span className="text-white font-bold">
                        {weather ? formatVisibility(weather.visibilityM, settings.tempUnit) : '--'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px] text-sky-300">
                          dew_point
                        </span>
                        DEW POINT
                      </span>
                      <span className="text-white font-bold">
                        {dewPointC !== null ? formatTemperature(dewPointC, settings.tempUnit) : '--'}
                      </span>
                    </div>
                  </div>

                  {/* Hourly Forecast Strip (live Open-Meteo 4 hours) */}
                  <div className="flex flex-col gap-1.5">
                    <div className="font-mono-tech text-[10px] font-bold tracking-[0.12em] text-slate-300 uppercase">
                      HOURLY FORECAST
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {weather?.hourlyForecast && weather.hourlyForecast.length > 0
                        ? weather.hourlyForecast.slice(0, 4).map((pt) => (
                            <div
                              key={pt.timeIso}
                              className="rounded-lg bg-slate-950/55 border border-sky-200/18 py-2 px-1 flex flex-col items-center gap-1.5"
                            >
                              <span className="font-mono-tech text-[9.5px] text-slate-300">
                                {formatHourShort(pt.timeIso)}
                              </span>
                              <span className="material-symbols-outlined text-[20px] text-sky-200">
                                {wmoIcon(pt.weatherCode)}
                              </span>
                              <span className="font-mono-tech text-[11px] font-bold text-white">
                                {formatTemperature(pt.temperatureC, settings.tempUnit)}
                              </span>
                            </div>
                          ))
                        : Array.from({ length: 4 }, (_, i) => (
                            <div
                              key={i}
                              className="rounded-lg bg-slate-950/45 border border-white/10 py-3 px-1 flex flex-col items-center gap-1.5"
                            >
                              <span className="font-mono-tech text-[9.5px] text-slate-400">--</span>
                              <span className="material-symbols-outlined text-[18px] text-slate-500">
                                cloud
                              </span>
                              <span className="font-mono-tech text-[11px] text-slate-400">--</span>
                            </div>
                          ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between font-mono-tech text-[10.5px] text-slate-300">
                  <span>
                    PRECIP:{' '}
                    <span className="text-white font-bold">
                      {weather ? `${weather.precipitationMm.toFixed(1)} MM` : '--'}
                    </span>
                    {'  |  '}
                    BARO:{' '}
                    <span className="text-white font-bold">{baroDisplay}</span>
                  </span>
                  <span className="text-sky-300 uppercase">
                    CLOUD: {weather ? `${weather.cloudCoverPct}%` : '--'}
                  </span>
                </div>
              </section>
            </div>
          </div>

          {/* ---------- RIGHT COLUMN (434px) ---------- */}
          <div className="min-h-0 flex flex-col gap-3.5">
            {/* Airspace Radar // Sector Scan */}
            <section className="sn-card h-[456px] shrink-0 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display text-[13.5px] font-bold tracking-[0.08em] text-white uppercase truncate">
                    AIRSPACE RADAR // SECTOR SCAN
                  </div>
                  <div className="font-mono-tech text-[10px] text-emerald-300 truncate">
                    {filteredAircraft.length} LIVE • {flightSource.toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cycleRange}
                  className="px-2.5 py-1 rounded-md bg-slate-900/75 border border-sky-200/30 font-mono-tech text-[10px] font-bold text-sky-200 hover:border-sky-300 cursor-pointer shrink-0"
                >
                  {settings.radarRangeNm} NM
                </button>
              </div>

              {/* Centered circular 360-degree PPI radar scope */}
              <div className="relative flex-1 min-h-0 flex items-center justify-center">
                <div
                  className="relative rounded-full p-2 border border-emerald-400/40 flex items-center justify-center"
                  style={{
                    width: 298,
                    height: 298,
                    background:
                      'radial-gradient(circle, rgba(16, 48, 42, 0.56) 0%, rgba(6, 13, 20, 0.94) 76%)',
                    boxShadow:
                      'inset 0 0 28px rgba(52, 211, 153, 0.16), 0 0 20px rgba(52, 211, 153, 0.1)',
                  }}
                >
                  <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 font-mono-tech text-[9px] font-bold text-emerald-300/80">
                    N
                  </span>
                  <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 font-mono-tech text-[9px] font-bold text-emerald-300/80">
                    S
                  </span>
                  <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 font-mono-tech text-[9px] font-bold text-emerald-300/80">
                    W
                  </span>
                  <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 font-mono-tech text-[9px] font-bold text-emerald-300/80">
                    E
                  </span>

                  <div className="w-[280px] h-[280px]">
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
                      diameter={280}
                    />
                  </div>
                </div>
              </div>

              {/* Locked TARGET HUD strip (always displayed alongside SLEIGH-01) */}
              <div className="rounded-lg bg-slate-950/68 border border-sky-200/20 px-3 py-2 flex items-center justify-between gap-2 font-mono-tech text-[10.5px]">
                <div className="min-w-0">
                  <div className="text-[8.5px] text-slate-400 tracking-[0.12em]">
                    LOCKED TARGET ({settings.autoTrack ? 'AUTO' : 'MAN'})
                  </div>
                  <div className="font-display text-[14px] font-bold text-amber-300 truncate">
                    {selectedAircraft
                      ? selectedAircraft.callsign || selectedAircraft.hex.toUpperCase()
                      : 'NO CONTACT'}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-right shrink-0">
                  <div>
                    <div className="text-[8px] text-slate-400">ALT</div>
                    <div className="font-bold text-white">
                      {selectedAircraft?.altitudeFt !== null &&
                      selectedAircraft?.altitudeFt !== undefined
                        ? `FL${String(Math.round(selectedAircraft.altitudeFt / 100)).padStart(3, '0')}`
                        : '---'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[8px] text-slate-400">SPD</div>
                    <div className="font-bold text-white">
                      {selectedAircraft?.groundSpeedKt ?? '---'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[8px] text-slate-400">DIST</div>
                    <div className="font-bold text-emerald-300">
                      {selectedAircraft ? `${selectedAircraft.distanceNm.toFixed(1)}` : '---'}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Settings & Systems */}
            <section className="sn-card h-[408px] shrink-0 p-4 flex flex-col justify-between">
              <div className="font-display text-[13.5px] font-bold tracking-[0.08em] text-white uppercase">
                QUICK SETTINGS &amp; SYSTEMS
              </div>

              {/* 2x4 interactive toggle pills */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ testFlightEnabled: !settings.testFlightEnabled })
                  }
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-rose-400">
                      rocket_launch
                    </span>
                    TEST FLIGHT
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                      settings.testFlightEnabled
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                        : 'bg-slate-800 text-slate-400 border border-white/10'
                    }`}
                  >
                    {settings.testFlightEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={player.toggleMute}
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-sky-300">
                      {player.isMuted ? 'volume_off' : 'graphic_eq'}
                    </span>
                    AUDIO STREAM
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                      !player.isMuted
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-400/45'
                    }`}
                  >
                    {player.isMuted ? 'MUTE' : 'ON'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ autoTrack: !settings.autoTrack })}
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-emerald-300">
                      gps_fixed
                    </span>
                    AUTO-TRACK
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                      settings.autoTrack
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                        : 'bg-slate-800 text-slate-400 border border-white/10'
                    }`}
                  >
                    {settings.autoTrack ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ wallMode: !settings.wallMode })}
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-sky-200">tv</span>
                    WALL MODE
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                      settings.wallMode
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/55'
                        : 'bg-slate-800 text-slate-400 border border-white/10'
                    }`}
                  >
                    {settings.wallMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={cycleRange}
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-sky-300">
                      radar
                    </span>
                    RADAR RANGE
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40 font-mono-tech text-[9px] font-bold">
                    {settings.radarRangeNm} NM
                  </span>
                </button>

                <button
                  type="button"
                  onClick={cycleAlt}
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-amber-300">
                      altitude
                    </span>
                    MIN ALT
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-white/15 font-mono-tech text-[9px] font-bold">
                    {settings.radarMinAltFt === 0
                      ? 'ALL'
                      : settings.radarMinAltFt === 5000
                        ? '5K+'
                        : 'FL180'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ proximityInterrupt: !settings.proximityInterrupt })
                  }
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-emerald-300">
                      notifications_active
                    </span>
                    PROXIMITY
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                      settings.proximityInterrupt
                        ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/50'
                        : 'bg-slate-800 text-slate-400 border border-white/10'
                    }`}
                  >
                    {settings.proximityInterrupt ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ tempUnit: settings.tempUnit === 'F' ? 'C' : 'F' })
                  }
                  className="px-2.5 py-2 rounded-lg bg-slate-950/60 border border-white/15 hover:border-sky-300/45 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold text-slate-200 truncate">
                    <span className="material-symbols-outlined text-[15px] text-sky-200">
                      thermostat
                    </span>
                    TEMP UNITS
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/40 font-mono-tech text-[9px] font-bold">
                    °{settings.tempUnit}
                  </span>
                </button>
              </div>

              {/* Dual Live Sliders */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono-tech text-[10px] text-slate-300">
                    <span>VOLUME</span>
                    <span className="text-white font-bold">{player.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={player.volume}
                    onChange={(e) => player.setVolume(Number(e.target.value))}
                    aria-label="Master Volume"
                    className="w-full h-1.5 accent-sky-400 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono-tech text-[10px] text-slate-300">
                    <span>RADAR GAIN</span>
                    <span className="text-rose-300 font-bold">
                      {Math.round(settings.radarGain * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.4}
                    max={1.4}
                    step={0.05}
                    value={settings.radarGain}
                    onChange={(e) => onUpdateSettings({ radarGain: Number(e.target.value) })}
                    aria-label="Radar Gain"
                    className="w-full h-1.5 accent-rose-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Bottom action buttons */}
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      testFlightEnabled: true,
                      testFlightNearUser: !settings.testFlightNearUser,
                    })
                  }
                  className={`py-2.5 rounded-lg border font-display text-[11px] font-bold tracking-[0.06em] uppercase flex items-center justify-center gap-1.5 cursor-pointer ${
                    settings.testFlightEnabled && settings.testFlightNearUser
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-slate-950/65 border-white/15 text-slate-200 hover:border-sky-300/45'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">flight</span>
                  SECTOR FLYOVER
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="py-2.5 rounded-lg bg-rose-950/45 border border-rose-400/55 hover:bg-rose-900/55 font-display text-[11px] font-bold tracking-[0.06em] uppercase text-rose-100 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">tune</span>
                  OPEN SETTINGS
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Full-perimeter outdoor C9 red & warm-white Christmas lights */}
      <PerimeterLightsFrame
        mode={settings.silentNightLightMode}
        speed={settings.silentNightLightSpeed}
      />
    </div>
  );
}
