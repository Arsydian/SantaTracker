/**
 * Locked 1920x1080 photorealistic Cozy North Pole oiled-walnut and antique-brass
 * console backed by `/textures/north-pole-station-plate.jpg` with precision-aligned
 * transparent live instrumentation overlays, vintage split-flap clocks, and interactive controls.
 */

import { useEffect, useMemo, useState } from 'react';
import { DialNeedleOverlay } from '../components/norad/DialNeedleOverlay';
import { MercatorCrtOverlay } from '../components/norad/MercatorCrtOverlay';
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
import type { PlateCircle, PlateRect } from './noradLayout';
import { NORTH_POLE_LAYOUT } from './northPoleLayout';

export interface NorthPoleConsoleProps {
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

const GAIN_STEPS: readonly number[] = [0.4, 0.7, 1, 1.2, 1.4];
const RANGE_STEPS: readonly RadarRangeNm[] = [25, 50, 100, 250];
const SWEEP_STEPS: readonly RadarSweepRate[] = ['slow', 'med', 'fast'];
const MIN_ALT_STEPS: readonly RadarMinAltFt[] = [0, 5000, 18000];
const VOLUME_STEPS: readonly number[] = [0, 20, 40, 60, 80, 100];

function rectStyle(r: PlateRect): React.CSSProperties {
  return { position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h };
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

function lampGlow(color: 'green' | 'amber' | 'red' | 'dim'): React.CSSProperties {
  if (color === 'green') {
    return {
      background: 'radial-gradient(circle, rgba(187,247,208,0.92) 0%, rgba(34,197,94,0.82) 55%, transparent 100%)',
      boxShadow: '0 0 12px rgba(74,222,128,0.9)',
      mixBlendMode: 'screen',
    };
  }
  if (color === 'red') {
    return {
      background: 'radial-gradient(circle, rgba(254,202,202,0.95) 0%, rgba(239,68,68,0.92) 55%, transparent 100%)',
      boxShadow: '0 0 14px rgba(239,68,68,0.95)',
      mixBlendMode: 'screen',
    };
  }
  if (color === 'amber') {
    return {
      background: 'radial-gradient(circle, rgba(254,243,199,0.88) 0%, rgba(245,158,11,0.78) 55%, transparent 100%)',
      boxShadow: '0 0 10px rgba(245,158,11,0.75)',
      mixBlendMode: 'screen',
    };
  }
  return {
    background: 'radial-gradient(circle, rgba(40,28,18,0.4) 0%, transparent 100%)',
  };
}

/**
 * Renders the single-page 1920x1080 Cozy North Pole walnut & brass console.
 */
export function NorthPoleConsole({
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
}: NorthPoleConsoleProps) {
  const [manualHex, setManualHex] = useState<string | null>(null);
  const [vuLevel, setVuLevel] = useState(0);

  // Auto-resolve legacy saved placeholders to the user's real town.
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

  // Animate analog VU needle organically during playback.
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

  const activeDistNm =
    selectedAircraft?.distanceNm ??
    (mission.phase === 'airborne' ? mission.sleigh.distanceToUserNm : 0);
  const activeAzimuthDeg =
    selectedAircraft?.bearingDeg ??
    (mission.phase === 'airborne' ? mission.sleigh.bearingFromUserDeg : 0);
  const activeAltFl =
    selectedAircraft?.altitudeFt !== null && selectedAircraft?.altitudeFt !== undefined
      ? Math.round(selectedAircraft.altitudeFt / 100)
      : mission.phase === 'airborne'
        ? mission.sleigh.altitudeFl
        : 0;

  const windKt = weather ? Math.round(weather.windSpeedKt) : null;
  const cloudPct = weather ? Math.round(weather.cloudCoverPct) : null;
  const tempVal = weather
    ? settings.tempUnit === 'F'
      ? Math.round((weather.temperatureC * 9) / 5 + 32)
      : Math.round(weather.temperatureC)
    : null;

  const rudolphVerdict = useMemo(() => evaluateSleighConditions(weather), [weather]);

  // Split-flap clock values: left 3-window HH / MM / SS, right 4-window DD / HH / MM / SS.
  const clockHours = pad2(settings.clockMode === 'utc' ? now.getUTCHours() : now.getHours());
  const clockMins = pad2(settings.clockMode === 'utc' ? now.getUTCMinutes() : now.getMinutes());
  const clockSecs = pad2(settings.clockMode === 'utc' ? now.getUTCSeconds() : now.getSeconds());
  const leftClockPairs = [clockHours, clockMins, clockSecs];

  let rightPairs: [string, string, string, string] = ['00', '00', '00', '00'];
  let rightCaption = 'DAYS  :  HRS  :  MIN  :  SEC';
  if (mission.phase === 'pre-launch') {
    const cd = mission.launchCountdown;
    rightPairs = [pad2(cd.days), pad2(cd.hours), pad2(cd.minutes), pad2(cd.seconds)];
  } else if (mission.phase === 'airborne') {
    const eta = mission.sleigh.userFlyoverEtaSec ?? 0;
    rightPairs = [
      pad2(Math.floor(eta / 86400)),
      pad2(Math.floor((eta % 86400) / 3600)),
      pad2(Math.floor((eta % 3600) / 60)),
      pad2(eta % 60),
    ];
    rightCaption = 'FLYOVER ETA (D : H : M : S)';
  } else {
    rightCaption = 'MISSION COMPLETE';
  }

  const systemFlap: { value: string; tone: SplitFlapTone } = mission.isSimulated
    ? { value: 'TEST MODE', tone: 'amber' }
    : flightStatus === 'error' && weatherStatus === 'error'
      ? { value: 'OFFLINE', tone: 'red' }
      : { value: 'LIVE TRACKER', tone: 'green' };

  const hoursLeft = mission.launchCountdown.totalSeconds / 3600;
  const modeFlap: { value: string; tone: SplitFlapTone } =
    mission.phase === 'airborne' && inboundAlert
      ? { value: 'INBOUND ALERT', tone: 'red' }
      : mission.phase === 'airborne'
        ? { value: 'AIRBORNE', tone: 'green' }
        : mission.phase === 'complete'
          ? { value: 'COMPLETE', tone: 'green' }
          : hoursLeft <= 1
            ? { value: 'T-MINUS ALERT', tone: 'red' }
            : hoursLeft <= 24
              ? { value: 'LAUNCH PREP', tone: 'amber' }
              : { value: 'COUNTDOWN', tone: 'amber' };

  const townName = formatTownOnly(settings.locationLabel);

  const cycleValue = <T,>(arr: readonly T[], current: T, delta = 1): T => {
    const idx = Math.max(0, arr.indexOf(current));
    return arr[(idx + delta + arr.length) % arr.length];
  };

  const brassInk: React.CSSProperties = {
    color: '#1b1109',
    mixBlendMode: 'multiply',
  };

  const gaugeData = [
    {
      value: Math.min(250, activeDistNm),
      min: 0,
      max: 250,
      caption: selectedAircraft || mission.phase === 'airborne' ? `${activeDistNm.toFixed(1)} NM` : 'DIST --',
    },
    {
      value: activeAzimuthDeg,
      min: 0,
      max: 360,
      caption: `${Math.round(activeAzimuthDeg)}°`,
    },
    {
      value: Math.min(450, Math.max(0, activeAltFl)),
      min: 0,
      max: 450,
      caption: `FL${String(Math.min(450, Math.max(0, activeAltFl))).padStart(3, '0')}`,
    },
    {
      value: windKt !== null ? Math.min(60, Math.max(0, windKt)) : 0,
      min: 0,
      max: 60,
      caption: windKt !== null ? `${windKt} KT` : '-- KT',
    },
    {
      value: cloudPct !== null ? Math.min(100, Math.max(0, cloudPct)) : 0,
      min: 0,
      max: 100,
      caption: cloudPct !== null ? `${cloudPct}%` : '--%',
    },
    {
      value: tempVal,
      min: settings.tempUnit === 'F' ? -20 : -30,
      max: settings.tempUnit === 'F' ? 100 : 40,
      caption: weather ? formatTemperature(weather.temperatureC, settings.tempUnit) : `--°${settings.tempUnit}`,
    },
  ];

  const lampSpecs: Array<{
    id: string;
    label: string;
    color: 'green' | 'amber' | 'red' | 'dim';
    pulse?: boolean;
    onClick?: () => void;
    title?: string;
  }> = [
    {
      id: 'adsb',
      label: 'ADS-B',
      color: flightStatus === 'live' ? 'green' : flightStatus === 'error' ? 'red' : 'amber',
    },
    {
      id: 'wx',
      label: 'WX',
      color: weatherStatus === 'live' ? 'amber' : weatherStatus === 'error' ? 'red' : 'dim',
    },
    {
      id: 'sleigh',
      label: 'SLEIGH',
      color: mission.phase === 'airborne' ? 'green' : 'amber',
    },
    {
      id: 'rudolph',
      label: 'BEACON',
      color: rudolphVerdict.tone === 'red' ? 'red' : rudolphVerdict.tone === 'amber' ? 'amber' : 'green',
    },
    {
      id: 'tape',
      label: 'AUDIO',
      color: player.isPlaying ? 'amber' : 'dim',
    },
    {
      id: 'inbound',
      label: 'ALERT',
      color: inboundAlert ? 'red' : 'dim',
      pulse: inboundAlert,
    },
    {
      id: 'settings',
      label: 'SETTINGS',
      color: 'red',
      pulse: true,
      onClick: onOpenSettings,
      title: 'Open Station Calibration & Settings Drawer (S)',
    },
  ];

  const toggleSpecs = [
    {
      id: 'auto',
      label: 'AUTO',
      active: settings.autoTrack,
      onClick: () => onUpdateSettings({ autoTrack: !settings.autoTrack }),
    },
    {
      id: 'wall',
      label: 'WALL',
      active: settings.wallMode,
      onClick: () => onUpdateSettings({ wallMode: !settings.wallMode }),
    },
    {
      id: 'full',
      label: 'FULL',
      active: isFullscreen,
      onClick: onToggleFullscreen,
    },
    {
      id: 'crt',
      label: 'CRT',
      active: settings.crtScanlines,
      onClick: () => onUpdateSettings({ crtScanlines: !settings.crtScanlines }),
    },
    {
      id: 'test',
      label: 'TEST',
      active: settings.testFlightEnabled,
      onClick: () => onUpdateSettings({ testFlightEnabled: !settings.testFlightEnabled }),
    },
  ];

  const sleighStripText =
    mission.phase === 'airborne'
      ? `FL${String(mission.sleigh.altitudeFl).padStart(3, '0')} • ${mission.sleigh.groundSpeedKt} KT • ${Math.round(mission.sleigh.distanceToUserNm)} NM`
      : `STBY • ${Math.round(mission.sleigh.distanceToUserNm)} NM`;

  const targetStripText = selectedAircraft
    ? `${selectedAircraft.callsign || selectedAircraft.hex.toUpperCase()} • ${
        selectedAircraft.altitudeFt !== null
          ? `FL${String(Math.round(selectedAircraft.altitudeFt / 100)).padStart(3, '0')}`
          : '---'
      } • ${selectedAircraft.distanceNm.toFixed(1)} NM`
    : 'NO LOCK';

  return (
    <div className="relative w-[1920px] h-[1080px] select-none overflow-hidden shrink-0">
      {/* Photorealistic oiled-walnut & weathered antique brass console plate */}
      <img
        src="/textures/north-pole-station-plate.jpg"
        alt=""
        draggable={false}
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-fill"
      />

      {/* ==================== TOP BAR: SPLIT-FLAP CLOCKS & TITLE ==================== */}
      {NORTH_POLE_LAYOUT.header.clockLeftSlots.map((slot, i) => (
        <button
          key={`cl-${i}`}
          type="button"
          onClick={() =>
            onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' })
          }
          title="Click to switch between UTC and Local Time"
          style={{
            ...rectStyle(slot),
            background: 'linear-gradient(180deg, #1b1713 0%, #100d0a 49%, #0a0806 50%, #16120e 100%)',
          }}
          className="cursor-pointer rounded-[2px] flex items-center justify-center overflow-hidden"
        >
          <span
            key={leftClockPairs[i]}
            className="animate-split-flap font-mono-tech text-[34px] font-bold tracking-tight text-[#f8ecd0] leading-none"
          >
            {leftClockPairs[i]}
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-black/80"
          />
        </button>
      ))}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.header.clockLeftLabel), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[10px] font-extrabold tracking-[0.12em] uppercase"
      >
        {settings.clockMode === 'utc' ? '24-HOUR UTC TIME' : 'LOCAL STATION TIME'}
      </div>

      {/* Center Dark-Wood Brass Nameplate */}
      <div
        style={rectStyle(NORTH_POLE_LAYOUT.header.centerPlaque)}
        className="pointer-events-none flex items-center justify-between px-4 gap-3"
      >
        <span
          className="font-display text-[21px] font-extrabold tracking-[0.04em] uppercase text-[#f6e3b4] whitespace-nowrap"
          style={{ textShadow: '0 2px 4px rgba(0,0,0,0.85)' }}
        >
          SANTA TRACKING STATION — NORTH POLE
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <SplitFlapCard value={systemFlap.value} tone={systemFlap.tone} minWidth={98} />
          <SplitFlapCard value={modeFlap.value} tone={modeFlap.tone} minWidth={98} />
          <SplitFlapCard value={townName} tone="white" minWidth={92} />
        </div>
      </div>

      {/* Right 4-Window Split-Flap Countdown */}
      {NORTH_POLE_LAYOUT.header.clockRightSlots.map((slot, i) => (
        <div
          key={`cr-${i}`}
          style={{
            ...rectStyle(slot),
            background: 'linear-gradient(180deg, #1b1713 0%, #100d0a 49%, #0a0806 50%, #16120e 100%)',
          }}
          className="pointer-events-none rounded-[2px] flex items-center justify-center overflow-hidden"
        >
          <span
            key={rightPairs[i]}
            className="animate-split-flap font-mono-tech text-[34px] font-bold tracking-tight text-[#f8ecd0] leading-none"
          >
            {rightPairs[i]}
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-black/80"
          />
        </div>
      ))}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.header.clockRightLabel), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[10px] font-extrabold tracking-[0.11em] uppercase"
      >
        {rightCaption}
      </div>

      {/* ==================== UPPER-LEFT: 6 BRASS GAUGES ==================== */}
      {NORTH_POLE_LAYOUT.gauges.map((g, idx) => {
        const d = gaugeData[idx];
        return (
          <div key={g.id}>
            <div style={circleStyle(g.circle)} className="pointer-events-none">
              <DialNeedleOverlay
                value={d.value}
                min={d.min}
                max={d.max}
                arcStyle={g.arcStyle}
              />
            </div>
            <div
              style={{ ...rectStyle(g.plaque), ...brassInk }}
              className="pointer-events-none flex items-center justify-center font-display text-[9.5px] font-extrabold tracking-[0.06em] uppercase whitespace-nowrap"
            >
              {g.id === 'temp' ? `${g.label} ${d.caption}` : `${g.label} • ${d.caption}`}
            </div>
          </div>
        );
      })}

      {/* ==================== CENTER: GIANT BRASS PPI RADAR ==================== */}
      <div
        aria-hidden="true"
        style={{
          ...circleStyle(NORTH_POLE_LAYOUT.radar.lampLeft),
          ...lampGlow(flightStatus === 'live' ? 'green' : flightStatus === 'error' ? 'red' : 'amber'),
        }}
        className="pointer-events-none rounded-full"
      />
      <div
        aria-hidden="true"
        style={{
          ...circleStyle(NORTH_POLE_LAYOUT.radar.lampRight),
          ...lampGlow(
            inboundAlert ? 'red' : mission.phase === 'airborne' ? 'green' : 'amber',
          ),
        }}
        className={`pointer-events-none rounded-full ${inboundAlert ? 'animate-annunciator-red-pulse' : ''}`}
      />

      <div style={circleStyle(NORTH_POLE_LAYOUT.radar.scope)}>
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
          diameter={NORTH_POLE_LAYOUT.radar.scope.r * 2}
        />
      </div>

      {/* Shoulder knobs: GAIN (left) & MIN ALT (right) */}
      <button
        type="button"
        onClick={() => onUpdateSettings({ radarGain: cycleValue(GAIN_STEPS, settings.radarGain) })}
        title={`Radar Gain: ${settings.radarGain}x`}
        style={circleStyle(NORTH_POLE_LAYOUT.radar.knobLeft)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.radar.knobLeftPlaque), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[9px] font-extrabold tracking-[0.06em] uppercase"
      >
        GAIN {settings.radarGain.toFixed(1)}X
      </div>

      <button
        type="button"
        onClick={() =>
          onUpdateSettings({ radarMinAltFt: cycleValue(MIN_ALT_STEPS, settings.radarMinAltFt) })
        }
        title={`Minimum Altitude Filter: ${settings.radarMinAltFt === 0 ? 'ALL' : `${settings.radarMinAltFt} FT`}`}
        style={circleStyle(NORTH_POLE_LAYOUT.radar.knobRight)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.radar.knobRightPlaque), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[9px] font-extrabold tracking-[0.06em] uppercase"
      >
        ALT {settings.radarMinAltFt === 0 ? 'ALL' : settings.radarMinAltFt === 5000 ? '5K+' : 'FL180+'}
      </div>

      {/* ==================== UPPER-RIGHT: GLOBAL TRACKING MAP CRT ==================== */}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.map.header), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[15px] font-extrabold tracking-[0.11em] uppercase"
      >
        GLOBAL TRACKING MAP
      </div>
      <div style={rectStyle(NORTH_POLE_LAYOUT.map.crt)} className="relative">
        <MercatorCrtOverlay
          now={now}
          mission={mission}
          settings={settings}
          radius={NORTH_POLE_LAYOUT.map.crt.radius}
        />
        {/* Dual simultaneous SLEIGH-01 & TARGET HUD pinned cleanly inside top of CRT */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2 z-20 flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-black/62 border border-emerald-400/25">
          <span className="font-mono-tech text-[10px] font-bold text-[#ffcb77] truncate">
            SLEIGH: {sleighStripText}
          </span>
          <span className="font-mono-tech text-[10px] font-bold text-[#86efac] truncate">
            TGT: {targetStripText}
          </span>
        </div>
      </div>

      {/* ==================== LOWER-LEFT: ANTENNA & RECEIVER CONTROLS ==================== */}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.antenna.header), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.08em] uppercase"
      >
        ANTENNA &amp; RECEIVER CONTROLS
      </div>

      {NORTH_POLE_LAYOUT.antenna.lamps.map((lamp, idx) => {
        const spec = lampSpecs[idx];
        const Tag = spec.onClick ? 'button' : 'div';
        return (
          <div key={spec.id}>
            <Tag
              {...(spec.onClick
                ? { type: 'button' as const, onClick: spec.onClick, title: spec.title }
                : { title: spec.label })}
              style={{ ...circleStyle(lamp), ...lampGlow(spec.color) }}
              className={`rounded-full ${spec.onClick ? 'cursor-pointer hover:brightness-110' : 'pointer-events-none'} ${
                spec.pulse ? 'animate-annunciator-red-pulse' : ''
              }`}
            />
            <span
              style={{
                position: 'absolute',
                left: lamp.cx - 32,
                top: lamp.cy + lamp.r + 7,
                width: 64,
                ...brassInk,
              }}
              className="pointer-events-none text-center font-display text-[8.5px] font-extrabold tracking-[0.05em] uppercase leading-none"
            >
              {spec.label}
            </span>
          </div>
        );
      })}

      {/* Live contacts brass plaque */}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.antenna.plaque), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-mono-tech text-[9px] font-bold uppercase whitespace-nowrap"
      >
        {filteredAircraft.length} • {flightSource.toUpperCase()}
      </div>

      {/* 5 Interactive Toggle Switches */}
      {NORTH_POLE_LAYOUT.antenna.toggles.map((rect, idx) => {
        const spec = toggleSpecs[idx];
        return (
          <button
            key={spec.id}
            type="button"
            onClick={spec.onClick}
            title={`Toggle ${spec.label}`}
            style={rectStyle(rect)}
            className="cursor-pointer rounded-[4px] hover:bg-amber-200/15 flex flex-col items-center justify-end"
          >
            <span
              className="translate-y-[18px] font-display text-[8px] font-extrabold tracking-[0.05em] uppercase whitespace-nowrap"
              style={brassInk}
            >
              {spec.label}
            </span>
            <span
              aria-hidden="true"
              className={`absolute -top-2 w-2.5 h-2.5 rounded-full border border-black/60 ${
                spec.active ? 'bg-emerald-400 shadow-[0_0_6px_rgba(74,222,128,0.9)]' : 'bg-stone-700/70'
              }`}
            />
          </button>
        );
      })}

      {/* RANGE & SWEEP Knobs */}
      <button
        type="button"
        onClick={() =>
          onUpdateSettings({ radarRangeNm: cycleValue(RANGE_STEPS, settings.radarRangeNm) })
        }
        title={`Radar Range: ${settings.radarRangeNm} NM`}
        style={circleStyle(NORTH_POLE_LAYOUT.antenna.knobRange)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <span
        style={{
          position: 'absolute',
          left: NORTH_POLE_LAYOUT.antenna.knobRange.cx - 40,
          top: NORTH_POLE_LAYOUT.antenna.knobRange.cy + NORTH_POLE_LAYOUT.antenna.knobRange.r + 5,
          width: 80,
          ...brassInk,
        }}
        className="pointer-events-none text-center font-display text-[8.5px] font-extrabold uppercase whitespace-nowrap"
      >
        RNG {settings.radarRangeNm} NM
      </span>

      <button
        type="button"
        onClick={() =>
          onUpdateSettings({ radarSweepRate: cycleValue(SWEEP_STEPS, settings.radarSweepRate) })
        }
        title={`Sweep Rate: ${settings.radarSweepRate.toUpperCase()}`}
        style={circleStyle(NORTH_POLE_LAYOUT.antenna.knobSweep)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <span
        style={{
          position: 'absolute',
          left: NORTH_POLE_LAYOUT.antenna.knobSweep.cx - 44,
          top: NORTH_POLE_LAYOUT.antenna.knobSweep.cy + NORTH_POLE_LAYOUT.antenna.knobSweep.r + 2,
          width: 88,
          ...brassInk,
        }}
        className="pointer-events-none text-center font-display text-[8.5px] font-extrabold uppercase whitespace-nowrap"
      >
        SWP {settings.radarSweepRate.toUpperCase()}
      </span>

      {/* ==================== BOTTOM-CENTER: SIGNAL MONITOR ==================== */}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.signal.header), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[12px] font-extrabold tracking-[0.09em] uppercase"
      >
        SIGNAL MONITOR
      </div>

      <div style={circleStyle(NORTH_POLE_LAYOUT.signal.scope)}>
        <WaveformOverlay
          isPlaying={player.isPlaying}
          isMuted={player.isMuted}
          volume={player.volume}
          width={NORTH_POLE_LAYOUT.signal.scope.r * 2}
          height={NORTH_POLE_LAYOUT.signal.scope.r * 2}
          radius={NORTH_POLE_LAYOUT.signal.scope.r}
        />
      </div>

      {[
        { label: 'PREV', onClick: player.prev },
        { label: 'NEXT', onClick: player.next },
        { label: player.isPlaying ? 'PAUSE' : 'PLAY', onClick: player.togglePlay },
        { label: player.isShuffled ? 'SHF ON' : 'SHUFFLE', onClick: player.toggleShuffle },
      ].map((spec, idx) => {
        const knob = NORTH_POLE_LAYOUT.signal.knobs[idx];
        return (
          <div key={spec.label}>
            <button
              type="button"
              onClick={spec.onClick}
              disabled={!player.playlistId && idx !== 3}
              title={spec.label}
              style={circleStyle(knob)}
              className="rounded-full cursor-pointer hover:ring-2 hover:ring-emerald-400/70 disabled:opacity-50"
            />
            <span
              style={{
                position: 'absolute',
                left: knob.cx - 32,
                top: knob.cy + knob.r + 4,
                width: 64,
                ...brassInk,
              }}
              className="pointer-events-none text-center font-display text-[8px] font-extrabold uppercase whitespace-nowrap"
            >
              {spec.label}
            </span>
          </div>
        );
      })}

      {/* ==================== LOWER-RIGHT: SLEIGH COMMS ==================== */}
      <div
        style={{ ...rectStyle(NORTH_POLE_LAYOUT.comms.header), ...brassInk }}
        className="pointer-events-none flex items-center justify-center font-display text-[13px] font-extrabold tracking-[0.11em] uppercase"
      >
        SLEIGH COMMS
      </div>

      <div style={rectStyle(NORTH_POLE_LAYOUT.comms.vuFace)}>
        <VuNeedleOverlay value={vuLevel} muted={player.isMuted} />
      </div>

      <button
        type="button"
        onClick={onOpenSettings}
        style={{
          ...rectStyle(NORTH_POLE_LAYOUT.comms.trackBanner),
          color: '#1b1109',
        }}
        className="cursor-pointer flex items-center justify-center font-mono-tech text-[9.5px] font-extrabold uppercase truncate hover:underline"
        title={player.trackTitle}
      >
        {player.playlistId ? player.trackTitle : 'SET YT PLAYLIST'}
      </button>

      {/* Right Brass Knobs: VOLUME & UNITS */}
      <button
        type="button"
        onClick={() => player.setVolume(cycleValue(VOLUME_STEPS, VOLUME_STEPS.reduce((b, v) => (Math.abs(v - player.volume) < Math.abs(b - player.volume) ? v : b))))}
        title={`Volume: ${player.volume}%`}
        style={circleStyle(NORTH_POLE_LAYOUT.comms.knobVolume)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <span
        style={{
          position: 'absolute',
          left: NORTH_POLE_LAYOUT.comms.knobVolume.cx - 42,
          top: NORTH_POLE_LAYOUT.comms.knobVolume.cy + NORTH_POLE_LAYOUT.comms.knobVolume.r + 5,
          width: 84,
          ...brassInk,
        }}
        className="pointer-events-none text-center font-display text-[8.5px] font-extrabold uppercase"
      >
        VOL {player.volume}%
      </span>

      <button
        type="button"
        onClick={() => onUpdateSettings({ tempUnit: settings.tempUnit === 'F' ? 'C' : 'F' })}
        title={`Toggle temperature units (currently °${settings.tempUnit})`}
        style={circleStyle(NORTH_POLE_LAYOUT.comms.knobUnits)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <span
        style={{
          position: 'absolute',
          left: NORTH_POLE_LAYOUT.comms.knobUnits.cx - 42,
          top: NORTH_POLE_LAYOUT.comms.knobUnits.cy + NORTH_POLE_LAYOUT.comms.knobUnits.r + 5,
          width: 84,
          ...brassInk,
        }}
        className="pointer-events-none text-center font-display text-[8.5px] font-extrabold uppercase"
      >
        UNITS °{settings.tempUnit}
      </span>

      {/* 3 Lower-Left Audio Toggles */}
      {[
        { label: player.isPlaying ? 'PAUSE' : 'PLAY', active: player.isPlaying, onClick: player.togglePlay },
        { label: player.isMuted ? 'MUTED' : 'MUTE', active: player.isMuted, onClick: player.toggleMute },
        { label: 'SHUF', active: player.isShuffled, onClick: player.toggleShuffle },
      ].map((spec, idx) => (
        <button
          key={spec.label}
          type="button"
          onClick={spec.onClick}
          style={rectStyle(NORTH_POLE_LAYOUT.comms.toggles[idx])}
          className="cursor-pointer rounded-[4px] hover:bg-amber-200/15 flex flex-col items-center justify-end"
        >
          <span
            className="translate-y-[16px] font-display text-[8px] font-extrabold uppercase whitespace-nowrap"
            style={brassInk}
          >
            {spec.label}
          </span>
        </button>
      ))}

      {/* Lower-center small clock mode knob */}
      <button
        type="button"
        onClick={() =>
          onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' })
        }
        title="Switch UTC / Local Time"
        style={circleStyle(NORTH_POLE_LAYOUT.comms.knobClock)}
        className="rounded-full cursor-pointer hover:ring-2 hover:ring-amber-300/60"
      />
      <span
        style={{
          position: 'absolute',
          left: NORTH_POLE_LAYOUT.comms.knobClock.cx - 32,
          top: NORTH_POLE_LAYOUT.comms.knobClock.cy + NORTH_POLE_LAYOUT.comms.knobClock.r + 4,
          width: 64,
          ...brassInk,
        }}
        className="pointer-events-none text-center font-display text-[8px] font-extrabold uppercase whitespace-nowrap"
      >
        {settings.clockMode.toUpperCase()}
      </span>
    </div>
  );
}
