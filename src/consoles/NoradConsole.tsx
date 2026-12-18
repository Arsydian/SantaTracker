/**
 * Locked 1920x1080 photorealistic NORAD-66 Station 04 console backed by the
 * real 3D studio-lit photo-plate (`/textures/norad-station-04-plate.jpg`) with
 * precision-aligned transparent instrumentation overlays, spinning open tape reels,
 * interactive hotspots, and silkscreened multiply-blended labels.
 */

import { useEffect, useMemo, useState } from 'react';
import { DialNeedleOverlay } from '../components/norad/DialNeedleOverlay';
import { MercatorCrtOverlay } from '../components/norad/MercatorCrtOverlay';
import { NixieDigitsOverlay } from '../components/norad/NixieDigitsOverlay';
import { PpiRadarOverlay } from '../components/norad/PpiRadarOverlay';
import { SplitFlapCard, type SplitFlapTone } from '../components/norad/SplitFlapCard';
import { VuNeedleOverlay } from '../components/norad/VuNeedleOverlay';
import { WaveformOverlay } from '../components/norad/WaveformOverlay';
import type { FeedStatus } from '../hooks/useFlights';
import type { UseYouTubePlayerReturn } from '../hooks/useYouTubePlayer';
import type { ClientFlightSource } from '../lib/flights';
import {
  formatTownOnly,
  isLegacyPlaceholderLabel,
  resolveTownName,
} from '../lib/geocode';
import { evaluateSleighConditions, formatTemperature } from '../lib/weather';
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
import { NORAD_LAYOUT, type PlateCircle, type PlateRect } from './noradLayout';

interface NoradConsoleProps {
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

interface KnobOption<T> {
  value: T;
  label: string;
}

const GAIN_OPTIONS: readonly KnobOption<number>[] = [
  { value: 0.4, label: '0.4x' },
  { value: 0.7, label: '0.7x' },
  { value: 1, label: '1.0x' },
  { value: 1.2, label: '1.2x' },
  { value: 1.4, label: '1.4x' },
];

const RANGE_OPTIONS: readonly KnobOption<RadarRangeNm>[] = [
  { value: 25, label: '25 NM' },
  { value: 50, label: '50 NM' },
  { value: 100, label: '100 NM' },
  { value: 250, label: '250 NM' },
];

const SWEEP_OPTIONS: readonly KnobOption<RadarSweepRate>[] = [
  { value: 'slow', label: 'SLOW' },
  { value: 'med', label: 'MED' },
  { value: 'fast', label: 'FAST' },
];

const MIN_ALT_OPTIONS: readonly KnobOption<RadarMinAltFt>[] = [
  { value: 0, label: 'ALL' },
  { value: 5000, label: '5K+' },
  { value: 18000, label: 'FL180+' },
];

const VOLUME_OPTIONS: readonly KnobOption<number>[] = [
  { value: 0, label: '0%' },
  { value: 20, label: '20%' },
  { value: 40, label: '40%' },
  { value: 60, label: '60%' },
  { value: 80, label: '80%' },
  { value: 100, label: 'MAX' },
];

type TileTone = 'dim' | 'amber' | 'green' | 'nativeGreen' | 'red' | 'settings';

interface MatrixTileSpec {
  id: string;
  line1: string;
  line2: string;
  tone: TileTone;
  blink?: boolean;
  onClick?: () => void;
  title?: string;
}

function rectStyle(r: PlateRect): React.CSSProperties {
  return {
    position: 'absolute',
    left: r.x,
    top: r.y,
    width: r.w,
    height: r.h,
  };
}

function circleStyle(c: PlateCircle): React.CSSProperties {
  return {
    position: 'absolute',
    left: c.cx - c.r,
    top: c.cy - c.r,
    width: c.r * 2,
    height: c.r * 2,
  };
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatClockHhMmSs(now: Date, mode: 'utc' | 'local'): string {
  if (mode === 'utc') {
    return `${pad2(now.getUTCHours())}:${pad2(now.getUTCMinutes())}:${pad2(now.getUTCSeconds())}`;
  }
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
}

function formatMissionTimer(mission: MissionState): { label: string; value: string } {
  if (mission.phase === 'pre-launch') {
    const cd = mission.launchCountdown;
    const totalHours = Math.floor(cd.totalSeconds / 3600);
    if (totalHours <= 999) {
      return {
        label: 'T-MINUS LAUNCH (H:M:S):',
        value: `${String(totalHours).padStart(3, '0')}:${pad2(cd.minutes)}:${pad2(cd.seconds)}`,
      };
    }
    return {
      label: 'T-MINUS LAUNCH (D:H:M):',
      value: `${String(Math.min(999, cd.days)).padStart(3, '0')}:${pad2(cd.hours)}:${pad2(cd.minutes)}`,
    };
  }

  if (mission.phase === 'airborne') {
    const eta = mission.sleigh.userFlyoverEtaSec ?? 0;
    const hrs = Math.min(999, Math.floor(eta / 3600));
    const mins = Math.floor((eta % 3600) / 60);
    const secs = eta % 60;
    return {
      label: 'FLYOVER ETA (H:M:S):',
      value: `${String(hrs).padStart(3, '0')}:${pad2(mins)}:${pad2(secs)}`,
    };
  }

  return { label: 'MISSION COMPLETE:', value: '000:00:00' };
}

interface KnobHotspotProps<T> {
  circle: PlateCircle;
  label: string;
  options: readonly KnobOption<T>[];
  value: T;
  onChange: (next: T) => void;
  labelY: number;
  valueY: number;
}

function KnobHotspot<T>({
  circle,
  label,
  options,
  value,
  onChange,
  labelY,
  valueY,
}: KnobHotspotProps<T>) {
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const count = options.length;
  const deg = count <= 1 ? 0 : -125 + (activeIdx / (count - 1)) * 250;

  const stepIndex = (delta: number) => {
    if (count <= 1) return;
    const nextIdx = (activeIdx + delta + count) % count;
    onChange(options[nextIdx].value);
  };

  return (
    <>
      <span
        className="pointer-events-none absolute -translate-x-1/2 font-display text-[11px] font-extrabold tracking-[0.07em] uppercase text-center whitespace-nowrap"
        style={{
          left: circle.cx,
          top: labelY,
          color: '#111613',
          mixBlendMode: 'multiply',
        }}
      >
        {label}
      </span>

      <button
        type="button"
        onClick={(e) => stepIndex(e.shiftKey ? -1 : 1)}
        onContextMenu={(e) => {
          e.preventDefault();
          stepIndex(-1);
        }}
        onWheel={(e) => {
          e.preventDefault();
          stepIndex(e.deltaY > 0 ? -1 : 1);
        }}
        aria-label={`${label}: ${options[activeIdx]?.label ?? ''}`}
        title={`Click to cycle ${label}: ${options[activeIdx]?.label ?? ''} (Right-click reverses)`}
        style={circleStyle(circle)}
        className="rounded-full cursor-pointer focus:outline-none group"
      >
        {/* Crisp white index indicator rotating over the real fluted bakelite knob */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full transition-transform duration-150"
          style={{ transform: `rotate(${deg}deg)` }}
        >
          <span className="absolute left-1/2 top-[15%] -translate-x-1/2 w-[3.5px] h-[14px] rounded-full bg-[#f1f5f3] shadow-[0_0_3px_rgba(0,0,0,0.9)] group-hover:bg-amber-300" />
        </span>
      </button>

      <span
        className="pointer-events-none absolute -translate-x-1/2 font-mono-tech text-[11px] font-bold uppercase text-center whitespace-nowrap"
        style={{
          left: circle.cx,
          top: valueY,
          color: '#15241c',
          mixBlendMode: 'multiply',
        }}
      >
        {options[activeIdx]?.label ?? ''}
      </span>
    </>
  );
}

/**
 * Renders the photorealistic 1920x1080 NORAD Station 04 photo-plate console.
 */
export function NoradConsole({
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
}: NoradConsoleProps) {
  const [manualHex, setManualHex] = useState<string | null>(null);
  const [tapeCounter, setTapeCounter] = useState(0);
  const [vuLevel, setVuLevel] = useState(0);

  // Auto-resolve legacy saved placeholders (e.g. "WASHINGTON SECTOR", "LOCAL GPS SECTOR") to the real town.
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

  // Increment mechanical footage counter smoothly during YouTube playback.
  useEffect(() => {
    if (!player.isPlaying) return;
    const id = window.setInterval(() => {
      setTapeCounter((c) => (c + 1) % 10000);
    }, 1000);
    return () => window.clearInterval(id);
  }, [player.isPlaying]);

  // Drive VU needle dynamically proportional to playback state & volume.
  useEffect(() => {
    if (!player.isPlaying || player.isMuted || player.volume === 0) {
      setVuLevel(0);
      return;
    }
    let step = 0;
    const id = window.setInterval(() => {
      step += 0.45;
      const base = Math.max(18, player.volume * 0.78);
      const dynamic =
        Math.sin(step * 2.1) * 14 +
        Math.cos(step * 3.7) * 9 +
        Math.sin(step * 5.9) * 5;
      setVuLevel(Math.max(8, Math.min(92, base + dynamic)));
    }, 130);
    return () => window.clearInterval(id);
  }, [player.isPlaying, player.isMuted, player.volume]);

  const filteredAircraft = useMemo(
    () =>
      aircraft.filter(
        (a) =>
          a.distanceNm <= settings.radarRangeNm &&
          (settings.radarMinAltFt === 0 || (a.altitudeFt ?? 0) >= settings.radarMinAltFt),
      ),
    [aircraft, settings.radarRangeNm, settings.radarMinAltFt],
  );

  // Active radar contact: clicked blip first, else closest contact when Auto-Track is ON.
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

  const activeAzimuthDeg =
    selectedAircraft?.bearingDeg ??
    (mission.phase === 'airborne' ? mission.sleigh.bearingFromUserDeg : 0);
  const activeAltitudeFl =
    selectedAircraft?.altitudeFt !== null && selectedAircraft?.altitudeFt !== undefined
      ? Math.round(selectedAircraft.altitudeFt / 100)
      : mission.phase === 'airborne'
        ? mission.sleigh.altitudeFl
        : 0;

  const rudolphVerdict = useMemo(() => evaluateSleighConditions(weather), [weather]);
  const clockStr = formatClockHhMmSs(now, settings.clockMode);
  const missionTimer = formatMissionTimer(mission);

  const closestGain = GAIN_OPTIONS.reduce((best, opt) =>
    Math.abs(opt.value - settings.radarGain) < Math.abs(best.value - settings.radarGain)
      ? opt
      : best,
  ).value;

  const closestVolume = VOLUME_OPTIONS.reduce((best, opt) =>
    Math.abs(opt.value - player.volume) < Math.abs(best.value - player.volume) ? opt : best,
  ).value;

  const windKt = weather ? Math.round(weather.windSpeedKt) : null;
  const cloudPct = weather ? Math.round(weather.cloudCoverPct) : null;
  const tempVal = weather
    ? settings.tempUnit === 'F'
      ? Math.round((weather.temperatureC * 9) / 5 + 32)
      : Math.round(weather.temperatureC)
    : null;

  const systemFlap: { value: string; tone: SplitFlapTone } = mission.isSimulated
    ? { value: 'TEST MODE', tone: 'amber' }
    : flightStatus === 'error' && weatherStatus === 'error'
      ? { value: 'FEED OFFLINE', tone: 'red' }
      : { value: 'LIVE TRACKER', tone: 'green' };

  const hoursLeft = mission.launchCountdown.totalSeconds / 3600;
  const modeFlap: { value: string; tone: SplitFlapTone } =
    mission.phase === 'airborne' && inboundAlert
      ? { value: 'INBOUND ALERT', tone: 'red' }
      : mission.phase === 'airborne'
        ? { value: 'SLEIGH AIRBORNE', tone: 'green' }
        : mission.phase === 'complete'
          ? { value: 'MISSION DONE', tone: 'green' }
          : hoursLeft <= 1
            ? { value: 'T-MINUS ALERT', tone: 'red' }
            : hoursLeft <= 24
              ? { value: 'LAUNCH PREP', tone: 'amber' }
              : hoursLeft <= 72
                ? { value: 'PRE-FLIGHT', tone: 'amber' }
                : { value: 'COUNTDOWN', tone: 'amber' };

  const sectorFlap: { value: string; tone: SplitFlapTone } = {
    value: formatTownOnly(settings.locationLabel),
    tone: 'white',
  };

  const sleighStripText =
    mission.phase === 'airborne'
      ? `FL${String(mission.sleigh.altitudeFl).padStart(3, '0')} • ${mission.sleigh.groundSpeedKt} KT • ${Math.round(mission.sleigh.distanceToUserNm)} NM`
      : mission.phase === 'complete'
        ? `HANGAR • 0 KT • ${Math.round(mission.sleigh.distanceToUserNm)} NM`
        : `STBY • ${Math.round(mission.sleigh.distanceToUserNm)} NM • 0 KT`;

  const targetStripText = selectedAircraft
    ? `${selectedAircraft.callsign || selectedAircraft.hex.toUpperCase()} • ${
        selectedAircraft.altitudeFt !== null
          ? `FL${String(Math.round(selectedAircraft.altitudeFt / 100)).padStart(3, '0')}`
          : 'ALT ---'
      } • ${selectedAircraft.distanceNm.toFixed(1)} NM`
    : 'NO CONTACT LOCK';

  const handleStopTape = () => {
    if (player.isPlaying) {
      player.togglePlay();
    }
    setTapeCounter(0);
  };

  const localSolarHour =
    (now.getUTCHours() + now.getUTCMinutes() / 60 + settings.lon / 15 + 24) % 24;
  const sectorDaylight = localSolarHour >= 6 && localSolarHour < 18;

  // 3 columns x 6 rows = 18 real translucent Apollo annunciator lenses.
  const matrixTiles: readonly MatrixTileSpec[] = [
    {
      id: 'noradnet',
      line1: 'NORAD',
      line2: 'NET OK',
      tone: 'green',
    },
    {
      id: 'solar',
      line1: 'SECTOR',
      line2: sectorDaylight ? 'DAYLIGHT' : 'NIGHT',
      tone: sectorDaylight ? 'amber' : 'dim',
    },
    {
      id: 'crtpatina',
      line1: 'CRT',
      line2: settings.crtScanlines ? 'PATINA' : 'CLEAN',
      tone: settings.crtScanlines ? 'amber' : 'dim',
      onClick: () => onUpdateSettings({ crtScanlines: !settings.crtScanlines }),
      title: 'Toggle CRT phosphor scanline overlay',
    },
    {
      id: 'adsb',
      line1: 'ADS-B',
      line2:
        flightStatus === 'live'
          ? 'LIVE'
          : flightStatus === 'loading'
            ? 'SYNCING'
            : flightStatus === 'stale'
              ? 'STALE'
              : 'OFFLINE',
      tone:
        flightStatus === 'live' ? 'green' : flightStatus === 'error' ? 'red' : 'amber',
    },
    {
      id: 'wx',
      line1: 'WX',
      line2:
        weatherStatus === 'live' ? 'LINK' : weatherStatus === 'loading' ? 'SYNC' : 'OFFLINE',
      tone: weatherStatus === 'live' ? 'amber' : weatherStatus === 'error' ? 'red' : 'dim',
    },
    {
      id: 'autotrack',
      line1: 'AUTO',
      line2: 'TRACK',
      tone: settings.autoTrack ? 'amber' : 'dim',
      onClick: () => onUpdateSettings({ autoTrack: !settings.autoTrack }),
      title: 'Toggle automatic closest radar target lock',
    },
    {
      id: 'sleigh',
      line1: 'SLEIGH',
      line2:
        mission.phase === 'airborne'
          ? mission.isSimulated
            ? 'SIM AIR'
            : 'AIRBORNE'
          : mission.phase === 'complete'
            ? 'DONE'
            : 'STBY',
      tone: mission.phase === 'airborne' ? 'green' : 'amber',
    },
    {
      id: 'rudolph',
      line1: 'RUDOLPH',
      line2: rudolphVerdict.status === 'RUDOLPH REQ' ? 'BEACON' : rudolphVerdict.status,
      tone:
        rudolphVerdict.tone === 'red'
          ? 'red'
          : rudolphVerdict.tone === 'amber'
            ? 'amber'
            : 'dim',
    },
    {
      id: 'tape',
      line1: 'TAPE',
      line2: player.isPlaying ? 'ACTIVE' : 'STANDBY',
      tone: player.isPlaying ? 'amber' : 'dim',
    },
    {
      id: 'inbound',
      line1: 'INBOUND',
      line2: 'ALERT',
      tone: inboundAlert ? 'red' : 'dim',
      blink: inboundAlert,
    },
    {
      id: 'wall',
      line1: 'WALL',
      line2: 'LOCK',
      tone: settings.wallMode ? 'amber' : 'dim',
      onClick: () => onUpdateSettings({ wallMode: !settings.wallMode }),
      title: 'Toggle Wall Monitor Kiosk Mode (W)',
    },
    {
      id: 'fullscreen',
      line1: 'FULL',
      line2: 'SCREEN',
      tone: isFullscreen ? 'amber' : 'dim',
      onClick: onToggleFullscreen,
      title: 'Toggle Browser Fullscreen (F)',
    },
    {
      id: 'clockmode',
      line1: 'CLOCK',
      line2: settings.clockMode.toUpperCase(),
      tone: 'amber',
      onClick: () =>
        onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' }),
      title: 'Switch Nixie timebase between UTC and Local Time',
    },
    {
      id: 'airspace',
      line1: 'SECTOR',
      line2: filteredAircraft.length > 0 ? 'TRAFFIC' : 'CLEAR',
      tone: filteredAircraft.length > 0 ? 'amber' : 'dim',
    },
    {
      id: 'testflight',
      line1: 'TEST',
      line2: 'FLIGHT',
      tone: settings.testFlightEnabled ? 'amber' : 'dim',
      onClick: () => onUpdateSettings({ testFlightEnabled: !settings.testFlightEnabled }),
      title: 'Toggle Diagnostics Test Flight simulation',
    },
    {
      id: 'sysgo',
      line1: 'SYSTEM',
      line2: flightStatus === 'error' && weatherStatus === 'error' ? 'CHECK' : 'READY',
      // Bottom-left photo-plate lens is natively pale mint green
      tone: flightStatus === 'error' && weatherStatus === 'error' ? 'amber' : 'nativeGreen',
    },
    {
      id: 'tempunit',
      line1: 'UNITS',
      line2: `DEG °${settings.tempUnit}`,
      tone: 'dim',
      onClick: () => onUpdateSettings({ tempUnit: settings.tempUnit === 'F' ? 'C' : 'F' }),
      title: 'Toggle Fahrenheit / Celsius telemetry units',
    },
    {
      id: 'settings',
      line1: 'OPEN',
      line2: 'SETTINGS',
      tone: 'settings',
      blink: true,
      onClick: onOpenSettings,
      title: 'Open Station Calibration & Settings Drawer (S)',
    },
  ];

  const counterStr = String(tapeCounter).padStart(4, '0');
  const silkStyle: React.CSSProperties = {
    color: '#111613',
    mixBlendMode: 'multiply',
  };

  return (
    <div className="relative w-[1920px] h-[1080px] select-none overflow-hidden shrink-0">
      {/* Real studio-lit NORAD-66 hardware photo-plate */}
      <img
        src="/textures/norad-station-04-plate.jpg"
        alt=""
        draggable={false}
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-fill"
      />

      {/* ==================== TOP HEADER STRIP ==================== */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.header.clockLeftLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.09em] uppercase"
      >
        {settings.clockMode === 'utc' ? 'UTC TIME:' : 'LOCAL TIME:'}
      </div>

      <div style={rectStyle(NORAD_LAYOUT.header.clockLeft)}>
        <NixieDigitsOverlay
          value={clockStr}
          slotXs={NORAD_LAYOUT.header.clockLeftSlotXs}
          onClick={() =>
            onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' })
          }
          title="Click to switch between UTC and Local Time"
        />
      </div>

      <div
        style={{ ...rectStyle(NORAD_LAYOUT.header.mainPlaque), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[23px] font-extrabold tracking-[0.06em] uppercase"
      >
        NORAD / NASA SANTA TRACKING &amp; TELEMETRY NETWORK • STATION 04
      </div>

      <div
        style={rectStyle(NORAD_LAYOUT.header.subtitleRow)}
        className="pointer-events-none flex items-center justify-center gap-6"
      >
        <div className="flex items-center gap-2">
          <span
            style={silkStyle}
            className="font-display text-[13px] font-extrabold tracking-[0.07em] uppercase"
          >
            SYSTEM:
          </span>
          <SplitFlapCard value={systemFlap.value} tone={systemFlap.tone} minWidth={138} />
        </div>
        <div className="flex items-center gap-2">
          <span
            style={silkStyle}
            className="font-display text-[13px] font-extrabold tracking-[0.07em] uppercase"
          >
            MODE:
          </span>
          <SplitFlapCard value={modeFlap.value} tone={modeFlap.tone} minWidth={154} />
        </div>
        <div className="flex items-center gap-2">
          <span
            style={silkStyle}
            className="font-display text-[13px] font-extrabold tracking-[0.07em] uppercase"
          >
            SECTOR:
          </span>
          <SplitFlapCard value={sectorFlap.value} tone={sectorFlap.tone} minWidth={176} />
        </div>
      </div>

      <div
        style={{ ...rectStyle(NORAD_LAYOUT.header.clockRightLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.09em] uppercase"
      >
        {missionTimer.label}
      </div>

      <div style={rectStyle(NORAD_LAYOUT.header.clockRight)}>
        <NixieDigitsOverlay
          value={missionTimer.value}
          slotXs={NORAD_LAYOUT.header.clockRightSlotXs}
        />
      </div>

      {/* ==================== LEFT BAY: RADAR ==================== */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.radar.plaque), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.09em] uppercase"
      >
        RADAR TRACKING • PPI SCOPE
      </div>

      <div style={circleStyle(NORAD_LAYOUT.radar.azDial)} className="pointer-events-none">
        <DialNeedleOverlay value={activeAzimuthDeg} min={0} max={360} arcStyle="upper" />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.radar.azLabel), ...silkStyle }}
        className="pointer-events-none flex flex-col items-center leading-tight"
      >
        <span className="font-display text-[11px] font-extrabold tracking-[0.07em] uppercase">
          AZIMUTH
        </span>
        <span className="font-mono-tech text-[10px] font-bold">
          {Math.round(activeAzimuthDeg)}°
        </span>
      </div>

      <div style={circleStyle(NORAD_LAYOUT.radar.altDial)} className="pointer-events-none">
        <DialNeedleOverlay
          value={Math.min(450, Math.max(0, activeAltitudeFl))}
          min={0}
          max={450}
          arcStyle="upper"
        />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.radar.altLabel), ...silkStyle }}
        className="pointer-events-none flex flex-col items-center leading-tight"
      >
        <span className="font-display text-[11px] font-extrabold tracking-[0.07em] uppercase">
          ALTITUDE
        </span>
        <span className="font-mono-tech text-[10px] font-bold">
          FL{String(Math.min(450, Math.max(0, activeAltitudeFl))).padStart(3, '0')}
        </span>
      </div>

      <div style={circleStyle(NORAD_LAYOUT.radar.scope)}>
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
          diameter={NORAD_LAYOUT.radar.scope.r * 2}
        />
      </div>

      {/* Recessed Digital Contacts Readout Slot matching SLEIGH-01 & TARGET */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.radar.contactsLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-between px-1 font-display text-[11px] font-extrabold tracking-[0.08em] uppercase"
      >
        <span>SECTOR AIRSPACE CONTACTS</span>
        <span>RANGE: {settings.radarRangeNm} NM</span>
      </div>
      <div
        style={{
          ...rectStyle(NORAD_LAYOUT.radar.contactsPill),
          background: 'linear-gradient(180deg, #505854 0%, #252b28 100%)',
          boxShadow: '0 2px 6px rgba(0,0,0,0.5)',
        }}
        className="pointer-events-none rounded-[4px] border border-[#1d2320] p-[3px]"
      >
        <div
          className="relative w-full h-full rounded-[2px] bg-[#160f09] px-3.5 flex items-center justify-between overflow-hidden"
          style={{ boxShadow: 'inset 0 4px 10px rgba(0,0,0,0.95)' }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(125deg, rgba(255,255,255,0.08) 0%, transparent 42%)',
            }}
          />
          <span
            className="relative z-10 font-mono-tech text-[14.5px] font-bold tracking-wider truncate"
            style={{
              color: '#ffbe70',
              textShadow: '0 0 9px rgba(255, 132, 24, 0.72)',
            }}
          >
            CONTACTS: {filteredAircraft.length} • {flightStatus.toUpperCase()}
          </span>
          <span className="relative z-10 font-mono-tech text-[11px] font-semibold uppercase text-emerald-300/90 shrink-0 ml-2">
            SRC: {flightSource.toUpperCase()}
          </span>
        </div>
      </div>

      <KnobHotspot
        circle={NORAD_LAYOUT.radar.knobs.gain}
        label="GAIN"
        options={GAIN_OPTIONS}
        value={closestGain}
        onChange={(val) => onUpdateSettings({ radarGain: val })}
        labelY={NORAD_LAYOUT.radar.knobLabelsY}
        valueY={NORAD_LAYOUT.radar.knobValuesY}
      />
      <KnobHotspot
        circle={NORAD_LAYOUT.radar.knobs.range}
        label="RANGE (NM)"
        options={RANGE_OPTIONS}
        value={settings.radarRangeNm}
        onChange={(val) => onUpdateSettings({ radarRangeNm: val })}
        labelY={NORAD_LAYOUT.radar.knobLabelsY}
        valueY={NORAD_LAYOUT.radar.knobValuesY}
      />
      <KnobHotspot
        circle={NORAD_LAYOUT.radar.knobs.sweep}
        label="SWEEP RATE"
        options={SWEEP_OPTIONS}
        value={settings.radarSweepRate}
        onChange={(val) => onUpdateSettings({ radarSweepRate: val })}
        labelY={NORAD_LAYOUT.radar.knobLabelsY}
        valueY={NORAD_LAYOUT.radar.knobValuesY}
      />
      <KnobHotspot
        circle={NORAD_LAYOUT.radar.knobs.minAlt}
        label="MIN ALT"
        options={MIN_ALT_OPTIONS}
        value={settings.radarMinAltFt}
        onChange={(val) => onUpdateSettings({ radarMinAltFt: val })}
        labelY={NORAD_LAYOUT.radar.knobLabelsY}
        valueY={NORAD_LAYOUT.radar.knobValuesY}
      />

      {/* ==================== CENTER BAY: MERCATOR & TELEMETRY ==================== */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.center.plaque), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.09em] uppercase"
      >
        TELEMETRY &amp; VECTOR DISPLAYS
      </div>

      <div style={rectStyle(NORAD_LAYOUT.center.mapCrt)}>
        <MercatorCrtOverlay
          now={now}
          mission={mission}
          settings={settings}
          radius={NORAD_LAYOUT.center.mapCrt.radius}
        />
      </div>

      {/* SLEIGH-01 Digital Telemetry Slot (Always visible) */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.center.sleighLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-between px-1 font-display text-[11px] font-extrabold tracking-[0.08em] uppercase"
      >
        <span>SLEIGH-01 TELEMETRY</span>
        <span>{mission.sleigh.progressPct.toFixed(1)}% ROUTE</span>
      </div>
      <div
        style={rectStyle(NORAD_LAYOUT.center.sleighSlot)}
        className="pointer-events-none px-3.5 flex items-center justify-between"
      >
        <span
          className="font-mono-tech text-[15px] font-bold tracking-wider truncate"
          style={{
            color: '#ffbe70',
            textShadow: '0 0 9px rgba(255, 132, 24, 0.72)',
          }}
        >
          {sleighStripText}
        </span>
        <span className="font-mono-tech text-[11px] font-semibold uppercase text-emerald-300/90 shrink-0 ml-2 max-w-[145px] truncate">
          {mission.sleigh.currentCity}
        </span>
      </div>

      {/* TARGET Digital Telemetry Slot (Always visible alongside SLEIGH-01) */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.center.targetLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-between px-1 font-display text-[11px] font-extrabold tracking-[0.08em] uppercase"
      >
        <span>RADAR TARGET LOCK</span>
        <span>{settings.autoTrack ? 'AUTO-TRACK' : 'MANUAL'}</span>
      </div>
      <div
        style={rectStyle(NORAD_LAYOUT.center.targetSlot)}
        className="pointer-events-none px-3.5 flex items-center justify-between"
      >
        <span
          className="font-mono-tech text-[15px] font-bold tracking-wider truncate"
          style={{
            color: selectedAircraft ? '#ffd48e' : '#9c7852',
            textShadow: selectedAircraft ? '0 0 9px rgba(255, 132, 24, 0.72)' : 'none',
          }}
        >
          {targetStripText}
        </span>
        <span className="font-mono-tech text-[11px] font-semibold uppercase text-amber-200/85 shrink-0 ml-2">
          {selectedAircraft?.groundSpeedKt !== null &&
          selectedAircraft?.groundSpeedKt !== undefined
            ? `${selectedAircraft.groundSpeedKt} KT`
            : 'STANDBY'}
        </span>
      </div>

      {/* Center Weather Dial Needles & Captions */}
      <div style={circleStyle(NORAD_LAYOUT.center.windDial)} className="pointer-events-none">
        <DialNeedleOverlay
          value={windKt !== null ? Math.min(60, Math.max(0, windKt)) : 0}
          min={0}
          max={60}
          arcStyle="full"
        />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.center.windLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center gap-1.5 leading-none whitespace-nowrap"
      >
        <span className="font-display text-[11px] font-extrabold tracking-[0.06em] uppercase">
          WIND:
        </span>
        <span className="font-mono-tech text-[11px] font-bold">
          {windKt !== null ? `${windKt} KT` : '-- KT'}
        </span>
      </div>

      <div style={circleStyle(NORAD_LAYOUT.center.cloudDial)} className="pointer-events-none">
        <DialNeedleOverlay
          value={cloudPct !== null ? Math.min(100, Math.max(0, cloudPct)) : 0}
          min={0}
          max={100}
          arcStyle="full"
        />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.center.cloudLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center gap-1.5 leading-none whitespace-nowrap"
      >
        <span className="font-display text-[11px] font-extrabold tracking-[0.06em] uppercase">
          CLOUD:
        </span>
        <span className="font-mono-tech text-[11px] font-bold">
          {cloudPct !== null ? `${cloudPct}%` : '--%'}
        </span>
      </div>

      <div style={circleStyle(NORAD_LAYOUT.center.tempDial)} className="pointer-events-none">
        <DialNeedleOverlay
          value={tempVal}
          min={settings.tempUnit === 'F' ? -20 : -30}
          max={settings.tempUnit === 'F' ? 100 : 40}
          arcStyle="full"
        />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.center.tempLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center gap-1.5 leading-none whitespace-nowrap"
      >
        <span className="font-display text-[11px] font-extrabold tracking-[0.06em] uppercase">
          TEMP:
        </span>
        <span className="font-mono-tech text-[11px] font-bold">
          {weather
            ? formatTemperature(weather.temperatureC, settings.tempUnit)
            : `--°${settings.tempUnit}`}
        </span>
      </div>

      {/* ==================== RIGHT BAY: TAPE DECK ==================== */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.tape.plaque), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.09em] uppercase"
      >
        SIGNAL RECORDING &amp; COMMS
      </div>

      {/* Twin spinning photorealistic 3-window aluminum tape reels */}
      <img
        src="/textures/norad-reel.png"
        alt=""
        draggable={false}
        style={{
          ...circleStyle(NORAD_LAYOUT.tape.reelLeft),
          filter: 'drop-shadow(0 8px 13px rgba(0,0,0,0.48))',
        }}
        className={`pointer-events-none select-none ${player.isPlaying ? 'animate-reel-spin' : ''}`}
      />
      <img
        src="/textures/norad-reel.png"
        alt=""
        draggable={false}
        style={{
          ...circleStyle(NORAD_LAYOUT.tape.reelRight),
          filter: 'drop-shadow(0 8px 13px rgba(0,0,0,0.48))',
        }}
        className={`pointer-events-none select-none ${player.isPlaying ? 'animate-reel-spin' : ''}`}
      />

      {/* 4-digit mechanical tape counter overlay */}
      <div
        style={rectStyle(NORAD_LAYOUT.tape.counterSlot)}
        className="pointer-events-none flex items-center justify-between px-[5px]"
      >
        {counterStr.split('').map((d, i) => (
          <span
            key={i}
            className="font-mono-tech text-[11px] font-bold text-[#f1f5f3] leading-none"
          >
            {d}
          </span>
        ))}
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.tape.counterLabel), ...silkStyle }}
        className="pointer-events-none flex items-center font-display text-[9px] font-extrabold tracking-[0.08em] uppercase"
      >
        TAPE COUNT
      </div>

      {/* 5 Piano Key Interactive Hotspots */}
      {[
        { id: 'prev', label: 'PREV', onClick: player.prev, active: false, red: false },
        { id: 'next', label: 'NEXT', onClick: player.next, active: false, red: false },
        {
          id: 'play',
          label: player.isPlaying ? 'PAUS' : 'PLAY',
          onClick: player.togglePlay,
          active: player.isPlaying,
          red: false,
        },
        { id: 'stop', label: 'STOP', onClick: handleStopTape, active: !player.isPlaying, red: false },
        {
          id: 'shuf',
          label: 'SHUF',
          onClick: player.toggleShuffle,
          active: player.isShuffled,
          red: true,
        },
      ].map((key, idx) => {
        const disabled = !player.playlistId && key.id !== 'shuf';
        return (
          <button
            key={key.id}
            type="button"
            disabled={disabled}
            onClick={key.onClick}
            title={key.label}
            style={rectStyle(NORAD_LAYOUT.tape.pianoKeys[idx])}
            className={`rounded-[2px] flex items-center justify-center font-display text-[7.5px] font-extrabold tracking-tight uppercase cursor-pointer disabled:opacity-55 transition-colors ${
              key.active ? 'bg-black/15' : 'hover:bg-black/10'
            }`}
          >
            <span
              style={
                key.red
                  ? { color: '#fff1f2', textShadow: '0 1px 1px rgba(0,0,0,0.65)' }
                  : silkStyle
              }
            >
              {key.label}
            </span>
          </button>
        );
      })}

      <div
        style={{ ...rectStyle(NORAD_LAYOUT.tape.headLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[9px] font-extrabold tracking-[0.09em] uppercase"
      >
        MAGNETIC HEADS
      </div>

      {/* Tape Volume Knob Hotspot */}
      <KnobHotspot
        circle={NORAD_LAYOUT.tape.volumeKnob}
        label="VOLUME"
        options={VOLUME_OPTIONS}
        value={closestVolume}
        onChange={(vol) => player.setVolume(vol)}
        labelY={NORAD_LAYOUT.tape.volumeLabel.y}
        valueY={NORAD_LAYOUT.tape.volumeKnob.cy + NORAD_LAYOUT.tape.volumeKnob.r + 7}
      />

      {/* Now Playing Dark Slot */}
      <button
        type="button"
        onClick={onOpenSettings}
        title={player.trackTitle}
        style={rectStyle(NORAD_LAYOUT.tape.nowPlayingSlot)}
        className="px-2 flex items-center overflow-hidden cursor-pointer"
      >
        <span
          className="font-mono-tech text-[9.5px] font-bold truncate"
          style={{
            color: player.error ? '#fca5a5' : player.playlistId ? '#ffca7a' : '#9fe3b4',
          }}
        >
          {player.error
            ? player.error
            : player.playlistId
              ? player.trackTitle
              : 'SET YT PLAYLIST'}
        </span>
      </button>

      {/* VU Needle Overlay over the photographic warm-cream VU face */}
      <div style={rectStyle(NORAD_LAYOUT.tape.vuMeter)}>
        <VuNeedleOverlay value={vuLevel} muted={player.isMuted} />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.tape.vuLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[9.5px] font-extrabold tracking-[0.08em] uppercase"
      >
        OUTPUT LEVEL (VU)
      </div>

      {/* ==================== RIGHT BAY: 3x6 ANNUNCIATOR MATRIX ==================== */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.matrix.plaque), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.09em] uppercase"
      >
        STATUS &amp; ANNUNCIATOR MATRIX
      </div>

      {matrixTiles.map((tile, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const x = NORAD_LAYOUT.matrix.colXs[col];
        const y = NORAD_LAYOUT.matrix.rowYs[row];
        const w = NORAD_LAYOUT.matrix.cellW;
        const h = NORAD_LAYOUT.matrix.rowHs[row];
        const clickable = Boolean(tile.onClick);
        const Tag = clickable ? 'button' : 'div';

        let overlayStyle: React.CSSProperties = {};
        if (tile.tone === 'dim') {
          overlayStyle = { backgroundColor: 'rgba(18, 16, 12, 0.34)' };
        } else if (tile.tone === 'green') {
          overlayStyle = {
            backgroundColor: 'rgba(110, 231, 145, 0.45)',
            boxShadow: 'inset 0 0 12px rgba(220, 252, 231, 0.5), 0 0 10px rgba(74, 222, 128, 0.55)',
          };
        } else if (tile.tone === 'red') {
          overlayStyle = {
            backgroundColor: 'rgba(239, 68, 68, 0.52)',
            boxShadow: 'inset 0 0 12px rgba(254, 202, 202, 0.48), 0 0 10px rgba(239, 68, 68, 0.6)',
          };
        } else if (tile.tone === 'settings') {
          overlayStyle = {
            backgroundColor: 'rgba(220, 38, 38, 0.62)',
            boxShadow: 'inset 0 0 14px rgba(254, 202, 202, 0.5), 0 0 14px rgba(239, 68, 68, 0.8)',
          };
        }

        const animClass =
          tile.tone === 'settings'
            ? 'animate-annunciator-red-pulse'
            : tile.blink
              ? 'animate-annunciator-blink'
              : '';

        return (
          <Tag
            key={tile.id}
            {...(clickable
              ? { type: 'button' as const, onClick: tile.onClick, title: tile.title }
              : { title: tile.title })}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: w,
              height: h,
              borderRadius: 2,
              ...overlayStyle,
            }}
            className={`flex flex-col items-center justify-center px-1 text-center ${
              clickable ? 'cursor-pointer hover:brightness-105 active:translate-y-[1px]' : ''
            } ${animClass}`}
          >
            <span
              className="font-display text-[11px] font-extrabold tracking-[0.04em] uppercase leading-[1.08]"
              style={{
                color: tile.tone === 'settings' ? '#160303' : '#0e110d',
                mixBlendMode: 'multiply',
              }}
            >
              {tile.line1}
            </span>
            <span
              className="font-display text-[11px] font-extrabold tracking-[0.04em] uppercase leading-[1.08]"
              style={{
                color: tile.tone === 'settings' ? '#160303' : '#0e110d',
                mixBlendMode: 'multiply',
              }}
            >
              {tile.line2}
            </span>
          </Tag>
        );
      })}

      {/* ==================== RIGHT BAY: SCOPE, CAPS & SPEAKER ==================== */}
      <div style={rectStyle(NORAD_LAYOUT.aux.scopeCrt)}>
        <WaveformOverlay
          isPlaying={player.isPlaying}
          isMuted={player.isMuted}
          volume={player.volume}
          width={NORAD_LAYOUT.aux.scopeCrt.w}
          height={NORAD_LAYOUT.aux.scopeCrt.h}
          radius={NORAD_LAYOUT.aux.scopeCrt.radius}
        />
      </div>
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.aux.scopeLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[9.5px] font-extrabold tracking-[0.08em] uppercase"
      >
        AUDIO WAVEFORM CRT
      </div>

      {/* 6 Brushed-Metal Status Caps */}
      {[
        { label: 'DECK', val: player.isPlaying ? 'PLAY' : player.playlistId ? 'CUED' : 'IDLE' },
        { label: 'VOL', val: `${player.volume}%` },
        { label: 'SHUF', val: player.isShuffled ? 'ON' : 'OFF' },
        { label: 'LINK', val: player.playlistId ? 'LOCK' : 'NONE' },
        { label: 'RANGE', val: `${settings.radarRangeNm}` },
        { label: 'SIM', val: mission.isSimulated ? 'ON' : 'OFF' },
      ].map((cap, i) => (
        <div
          key={cap.label}
          style={{ ...rectStyle(NORAD_LAYOUT.aux.statusCaps[i]), ...silkStyle }}
          className="pointer-events-none flex flex-col items-center justify-center leading-tight"
        >
          <span className="font-display text-[7px] font-extrabold tracking-wider">
            {cap.label}
          </span>
          <span className="font-mono-tech text-[9.5px] font-bold">{cap.val}</span>
        </div>
      ))}

      {/* Speaker Label & Mute Toggle Switch + Jewel Lamp */}
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.aux.speakerLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[11px] font-extrabold tracking-[0.09em] uppercase"
      >
        AUDIO MONITOR
      </div>

      <div
        style={{ ...rectStyle(NORAD_LAYOUT.aux.muteTopLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[9px] font-extrabold tracking-[0.08em]"
      >
        ON
      </div>
      <button
        type="button"
        onClick={player.toggleMute}
        role="switch"
        aria-checked={!player.isMuted}
        aria-label={player.isMuted ? 'Unmute Audio Monitor' : 'Mute Audio Monitor'}
        title={player.isMuted ? 'Click to Unmute Audio Monitor' : 'Click to Mute Audio Monitor'}
        style={rectStyle(NORAD_LAYOUT.aux.muteSwitch)}
        className="cursor-pointer rounded-[4px] hover:bg-white/10"
      />
      <div
        style={{ ...rectStyle(NORAD_LAYOUT.aux.muteBottomLabel), ...silkStyle }}
        className="pointer-events-none flex items-center justify-center font-display text-[9px] font-extrabold tracking-[0.08em]"
      >
        MUTE
      </div>

      {/* Jewel indicator glow over the real glass jewel lens */}
      <div
        aria-hidden="true"
        style={{
          ...circleStyle(NORAD_LAYOUT.aux.muteLamp),
          background: player.isMuted
            ? 'radial-gradient(circle, rgba(254, 160, 160, 0.9) 0%, rgba(239, 68, 68, 0.85) 55%, transparent 100%)'
            : player.isPlaying
              ? 'radial-gradient(circle, rgba(167, 243, 208, 0.95) 0%, rgba(34, 197, 94, 0.85) 55%, transparent 100%)'
              : 'radial-gradient(circle, rgba(253, 230, 138, 0.78) 0%, rgba(245, 158, 11, 0.72) 55%, transparent 100%)',
          boxShadow: player.isMuted
            ? '0 0 10px rgba(239, 68, 68, 0.9)'
            : player.isPlaying
              ? '0 0 10px rgba(34, 197, 94, 0.9)'
              : '0 0 8px rgba(245, 158, 11, 0.65)',
          mixBlendMode: 'screen',
        }}
        className="pointer-events-none rounded-full"
      />
    </div>
  );
}
