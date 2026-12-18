/**
 * Locked 1920x1080 single-page photorealistic 1960s NORAD-66 Station 04 console.
 * Combines brushed seafoam-sage-gray baseplate, dual Nixie clocks, giant PPI radar scope,
 * Mercator CRT world map, dual SLEIGH-01 & TARGET telemetry strips, 5 white-faced analog dials,
 * 4 fluted rotary switches, reel-to-reel YouTube audio bay, 3x4 Apollo annunciator matrix
 * (with blinking SETTINGS tile), waveform oscilloscope, and perforated speaker grille.
 */

import { useMemo, useState } from 'react';
import { AnnunciatorMatrix } from '../components/norad/AnnunciatorMatrix';
import { FlutedKnob, type FlutedKnobOption } from '../components/norad/FlutedKnob';
import { MercatorCrtMap } from '../components/norad/MercatorCrtMap';
import { NixieWindow } from '../components/norad/NixieWindow';
import { PpiRadarScope } from '../components/norad/PpiRadarScope';
import { RivetedPlaque, SlottedScrew } from '../components/norad/RivetedPlaque';
import { SpeakerGrille } from '../components/norad/SpeakerGrille';
import { TapeRecorderBay } from '../components/norad/TapeRecorderBay';
import { WaveformScope } from '../components/norad/WaveformScope';
import { WhiteFaceDial, type WhiteDialTick } from '../components/norad/WhiteFaceDial';
import type { FeedStatus } from '../hooks/useFlights';
import type { UseYouTubePlayerReturn } from '../hooks/useYouTubePlayer';
import type { ClientFlightSource } from '../lib/flights';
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

const GAIN_OPTIONS: readonly FlutedKnobOption<number>[] = [
  { value: 0.4, label: '0.4x' },
  { value: 0.7, label: '0.7x' },
  { value: 1, label: '1.0x' },
  { value: 1.2, label: '1.2x' },
  { value: 1.4, label: '1.4x' },
];

const RANGE_OPTIONS: readonly FlutedKnobOption<RadarRangeNm>[] = [
  { value: 25, label: '25' },
  { value: 50, label: '50' },
  { value: 100, label: '100' },
  { value: 250, label: '250' },
];

const SWEEP_OPTIONS: readonly FlutedKnobOption<RadarSweepRate>[] = [
  { value: 'slow', label: 'SLOW' },
  { value: 'med', label: 'MED' },
  { value: 'fast', label: 'FAST' },
];

const MIN_ALT_OPTIONS: readonly FlutedKnobOption<RadarMinAltFt>[] = [
  { value: 0, label: 'ALL' },
  { value: 5000, label: '5K+' },
  { value: 18000, label: 'FL180+' },
];

const AZIMUTH_TICKS: readonly WhiteDialTick[] = [
  { value: 0, label: '0', major: true },
  { value: 90, label: '90', major: true },
  { value: 180, label: '180', major: true },
  { value: 270, label: '270', major: true },
  { value: 360, label: '360', major: true },
];

const ALT_TICKS: readonly WhiteDialTick[] = [
  { value: 0, label: '0', major: true },
  { value: 150, label: '150', major: true },
  { value: 300, label: '300', major: true },
  { value: 450, label: '450', major: true },
];

const WIND_TICKS: readonly WhiteDialTick[] = [
  { value: 0, label: '0', major: true },
  { value: 15, label: '15', major: true },
  { value: 30, label: '30', major: true },
  { value: 45, label: '45', major: true },
  { value: 60, label: '60', major: true },
];

const CLOUD_TICKS: readonly WhiteDialTick[] = [
  { value: 0, label: '0', major: true },
  { value: 25, label: '25', major: true },
  { value: 50, label: '50', major: true },
  { value: 75, label: '75', major: true },
  { value: 100, label: '100', major: true },
];

const TEMP_F_TICKS: readonly WhiteDialTick[] = [
  { value: -20, label: '-20', major: true },
  { value: 10, label: '10', major: true },
  { value: 40, label: '40', major: true },
  { value: 70, label: '70', major: true },
  { value: 100, label: '100', major: true },
];

const TEMP_C_TICKS: readonly WhiteDialTick[] = [
  { value: -30, label: '-30', major: true },
  { value: -10, label: '-10', major: true },
  { value: 10, label: '10', major: true },
  { value: 25, label: '25', major: true },
  { value: 40, label: '40', major: true },
];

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
    return {
      label: 'T-MINUS LAUNCH:',
      value: `${pad2(cd.days)}:${pad2(cd.hours)}:${pad2(cd.minutes)}:${pad2(cd.seconds)}`,
    };
  }

  if (mission.phase === 'airborne') {
    const eta = mission.sleigh.userFlyoverEtaSec;
    if (eta !== null && eta > 0) {
      const d = Math.floor(eta / 86400);
      const h = Math.floor((eta % 86400) / 3600);
      const m = Math.floor((eta % 3600) / 60);
      const s = eta % 60;
      return {
        label: 'FLYOVER ETA:',
        value: `${pad2(d)}:${pad2(h)}:${pad2(m)}:${pad2(s)}`,
      };
    }
    return { label: 'FLYOVER ETA:', value: '00:00:00:00' };
  }

  return { label: 'MISSION COMPLETE:', value: '00:00:00:00' };
}

/**
 * Renders the single-page 1920x1080 NORAD Station 04 console chassis.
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

  const filteredAircraft = useMemo(
    () =>
      aircraft.filter(
        (a) =>
          a.distanceNm <= settings.radarRangeNm &&
          (settings.radarMinAltFt === 0 || (a.altitudeFt ?? 0) >= settings.radarMinAltFt),
      ),
    [aircraft, settings.radarRangeNm, settings.radarMinAltFt],
  );

  // Resolve the active radar target: user click first, else closest contact when Auto-Track is ON.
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

  // Small radar corner dials track selected contact (or SLEIGH-01 when airborne without selection).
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

  // Snap saved radarGain to nearest knob detent for visual alignment.
  const closestGain = GAIN_OPTIONS.reduce((best, opt) =>
    Math.abs(opt.value - settings.radarGain) < Math.abs(best.value - settings.radarGain)
      ? opt
      : best,
  ).value;

  const windKt = weather ? Math.round(weather.windSpeedKt) : null;
  const cloudPct = weather ? Math.round(weather.cloudCoverPct) : null;
  const tempVal = weather
    ? settings.tempUnit === 'F'
      ? Math.round((weather.temperatureC * 9) / 5 + 32)
      : Math.round(weather.temperatureC)
    : null;

  const modeLabel =
    mission.isSimulated
      ? 'TEST FLIGHT'
      : mission.phase === 'airborne'
        ? 'ACTIVE TRACKING'
        : mission.phase === 'complete'
          ? 'MISSION DEBRIEF'
          : 'PRE-LAUNCH STBY';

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

  return (
    <div
      className="relative w-[1920px] h-[1080px] p-[18px] select-none shrink-0"
      style={{
        background: 'linear-gradient(180deg, #687870 0%, #55645c 52%, #44514b 100%)',
        boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.22), 0 24px 64px rgba(0,0,0,0.85)',
      }}
    >
      {/* Inner 1880x1040 recessed seafoam-sage brushed steel cabinet */}
      <div
        className="relative w-full h-full border-2 border-[#1f2622] flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#98a69e',
          backgroundImage:
            "linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.08) 100%), url('/textures/norad-station-04-base.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* TOP HEADER STRIP (Brushed Silver Aluminum, 144px) */}
        <header
          className="relative h-[144px] shrink-0 px-7 flex items-center justify-between border-b-2 border-[#1f2622]"
          style={{
            background:
              'linear-gradient(180deg, #ced4d1 0%, #b4bcb8 52%, #9ea7a2 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -2px 6px rgba(0,0,0,0.2)',
          }}
        >
          <SlottedScrew angle={15} className="absolute top-2.5 left-2.5" />
          <SlottedScrew angle={-35} className="absolute top-2.5 right-2.5" />
          <SlottedScrew angle={50} className="absolute bottom-2.5 left-2.5" />
          <SlottedScrew angle={-18} className="absolute bottom-2.5 right-2.5" />

          {/* Left Nixie Clock (Click swaps UTC <-> LOCAL) */}
          <NixieWindow
            label={settings.clockMode === 'utc' ? 'UTC TIME:' : 'LOCAL TIME:'}
            value={clockStr}
            width={272}
            height={68}
            onClick={() =>
              onUpdateSettings({ clockMode: settings.clockMode === 'utc' ? 'local' : 'utc' })
            }
            title="Click to switch between UTC and Local Time"
          />

          {/* Center Riveted Title Plaque + Live Status Subtitle */}
          <div className="flex flex-col items-center justify-center gap-2.5">
            <RivetedPlaque
              size="lg"
              text="NORAD / NASA SANTA TRACKING & TELEMETRY NETWORK • STATION 04"
            />
            <div className="flex items-center gap-7 font-display text-[17px] font-extrabold tracking-[0.06em] uppercase text-[#171d1a]">
              <span>
                SYSTEM:{' '}
                <span className="text-[#14532d]">
                  {flightStatus === 'error' && weatherStatus === 'error' ? 'DEGRADED' : 'OPERATIONAL'}
                </span>
              </span>
              <span>
                MODE:{' '}
                <span className={mission.phase === 'airborne' ? 'text-[#14532d]' : 'text-[#7c2d12]'}>
                  {modeLabel}
                </span>
              </span>
              <span>
                SECTOR: <span className="text-[#161c19]">{settings.locationLabel}</span>
              </span>
            </div>
          </div>

          {/* Right Nixie Countdown / ETA Clock */}
          <NixieWindow
            label={missionTimer.label}
            value={missionTimer.value}
            width={326}
            height={68}
          />
        </header>

        {/* MAIN 3-COLUMN INSTRUMENT BODY (894px tall) */}
        <div className="flex-1 min-h-0 grid grid-cols-[606px_490px_780px] gap-[2px] bg-[#1f2622]">
          {/* LEFT COLUMN: RADAR TRACKING • PPI SCOPE */}
          <section className="norad-bay relative h-full px-5 pt-3 pb-3 flex flex-col items-center justify-between">
            <SlottedScrew angle={28} className="absolute top-2.5 left-2.5" />
            <SlottedScrew angle={-40} className="absolute top-2.5 right-2.5" />
            <SlottedScrew angle={12} className="absolute bottom-2.5 left-2.5" />
            <SlottedScrew angle={-64} className="absolute bottom-2.5 right-2.5" />

            <RivetedPlaque text="RADAR TRACKING • PPI SCOPE" />

            {/* Corner small White-Faced Dials flanking the upper shoulders of the PPI Scope */}
            <div className="relative w-full flex-1 min-h-0 flex flex-col items-center justify-center">
              <div className="absolute top-1 left-1 z-20">
                <WhiteFaceDial
                  label="AZIMUTH"
                  sublabel={`${Math.round(activeAzimuthDeg)}°`}
                  value={activeAzimuthDeg}
                  min={0}
                  max={360}
                  ticks={AZIMUTH_TICKS}
                  size={96}
                  arcStyle="upper"
                  unit="DEG"
                />
              </div>

              <div className="absolute top-1 right-1 z-20">
                <WhiteFaceDial
                  label="ALTITUDE"
                  sublabel={`FL${String(Math.min(450, Math.max(0, activeAltitudeFl))).padStart(3, '0')}`}
                  value={Math.min(450, Math.max(0, activeAltitudeFl))}
                  min={0}
                  max={450}
                  ticks={ALT_TICKS}
                  size={96}
                  arcStyle="upper"
                  unit="FL"
                />
              </div>

              {/* Oversized center PPI Radar CRT */}
              <div className="mt-5">
                <PpiRadarScope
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
                  size={502}
                />
              </div>

              {/* Compact Contact Status Strip */}
              <div className="mt-2.5 px-3 py-1 rounded-[3px] bg-[#141a17]/90 border border-[#3a453f] flex items-center gap-3">
                <span className="font-mono-tech text-[11px] font-bold text-[#86efac]">
                  CONTACTS: {filteredAircraft.length}
                </span>
                <span className="text-white/25">•</span>
                <span className="font-mono-tech text-[11px] text-[#ffbe6b]">
                  RANGE: {settings.radarRangeNm} NM
                </span>
                <span className="text-white/25">•</span>
                <span className="font-mono-tech text-[10px] uppercase text-[#cbd5d0]">
                  SRC: {flightSource.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Bottom 4 Fluted Radar Control Knobs */}
            <div className="w-full px-3 pt-1 flex items-end justify-between">
              <FlutedKnob
                label="GAIN"
                size={90}
                options={GAIN_OPTIONS}
                value={closestGain}
                onChange={(val) => onUpdateSettings({ radarGain: val })}
              />
              <FlutedKnob
                label="RANGE (NM)"
                size={90}
                options={RANGE_OPTIONS}
                value={settings.radarRangeNm}
                onChange={(val) => onUpdateSettings({ radarRangeNm: val })}
              />
              <FlutedKnob
                label="SWEEP RATE"
                size={90}
                options={SWEEP_OPTIONS}
                value={settings.radarSweepRate}
                onChange={(val) => onUpdateSettings({ radarSweepRate: val })}
              />
              <FlutedKnob
                label="MIN ALT"
                size={90}
                options={MIN_ALT_OPTIONS}
                value={settings.radarMinAltFt}
                onChange={(val) => onUpdateSettings({ radarMinAltFt: val })}
              />
            </div>
          </section>

          {/* CENTER COLUMN: MERCATOR CRT + TELEMETRY STRIPS + 3 WEATHER DIALS */}
          <div className="h-full grid grid-rows-[486px_406px] gap-[2px] bg-[#1f2622]">
            {/* Center Top: Curved 4:3 CRT Mercator World Map */}
            <section className="norad-bay relative px-4 pt-3 pb-3 flex flex-col items-center justify-between">
              <SlottedScrew angle={-20} className="absolute top-2.5 left-2.5" />
              <SlottedScrew angle={45} className="absolute top-2.5 right-2.5" />
              <SlottedScrew angle={-10} className="absolute bottom-2.5 left-2.5" />
              <SlottedScrew angle={35} className="absolute bottom-2.5 right-2.5" />

              <RivetedPlaque text="TELEMETRY & VECTOR DISPLAYS" />

              <div className="flex-1 flex items-center justify-center">
                <MercatorCrtMap now={now} mission={mission} settings={settings} />
              </div>
            </section>

            {/* Center Bottom: Dual SLEIGH-01 & TARGET Readouts + 3 Round Weather Dials */}
            <section className="norad-bay relative px-5 pt-4 pb-3 flex flex-col justify-between">
              <SlottedScrew angle={25} className="absolute top-2.5 left-2.5" />
              <SlottedScrew angle={-55} className="absolute top-2.5 right-2.5" />
              <SlottedScrew angle={15} className="absolute bottom-2.5 left-2.5" />
              <SlottedScrew angle={-32} className="absolute bottom-2.5 right-2.5" />

              {/* Dual Always-Visible Digital Telemetry Strip Windows */}
              <div className="space-y-2.5 pt-1">
                {/* SLEIGH-01 Strip (Always visible) */}
                <div className="flex items-center justify-between gap-2.5">
                  <span className="font-display text-[13px] font-extrabold tracking-[0.06em] uppercase text-[#171d1a] w-[86px] shrink-0">
                    SLEIGH-01:
                  </span>
                  <div
                    className="flex-1 h-[42px] rounded-[4px] bg-[#141716] border border-[#3e4641] p-[3px] flex items-center"
                    style={{ boxShadow: '0 2px 6px rgba(0,0,0,0.45)' }}
                  >
                    <div
                      className="w-full h-full rounded-[2px] bg-[#0a0705] px-2.5 flex items-center justify-between"
                      style={{ boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.92)' }}
                    >
                      <span
                        className="font-mono-tech text-[15px] font-bold tracking-wider truncate"
                        style={{
                          color: '#ffb766',
                          textShadow: '0 0 8px rgba(255, 132, 24, 0.55)',
                        }}
                      >
                        {sleighStripText}
                      </span>
                      <span className="font-mono-tech text-[10px] font-semibold uppercase text-emerald-300/80 shrink-0 ml-2 max-w-[138px] truncate">
                        {mission.sleigh.currentCity}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Selected / Closest ADS-B Target Strip (Always visible alongside Sleigh-01) */}
                <div className="flex items-center justify-between gap-2.5">
                  <span className="font-display text-[13px] font-extrabold tracking-[0.06em] uppercase text-[#171d1a] w-[86px] shrink-0">
                    TARGET:
                  </span>
                  <div
                    className="flex-1 h-[42px] rounded-[4px] bg-[#141716] border border-[#3e4641] p-[3px] flex items-center"
                    style={{ boxShadow: '0 2px 6px rgba(0,0,0,0.45)' }}
                  >
                    <div
                      className="w-full h-full rounded-[2px] bg-[#0a0705] px-2.5 flex items-center justify-between"
                      style={{ boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.92)' }}
                    >
                      <span
                        className="font-mono-tech text-[15px] font-bold tracking-wider truncate"
                        style={{
                          color: selectedAircraft ? '#ffd089' : '#8a6b4a',
                          textShadow: selectedAircraft
                            ? '0 0 8px rgba(255, 132, 24, 0.55)'
                            : 'none',
                        }}
                      >
                        {targetStripText}
                      </span>
                      <span className="font-mono-tech text-[10px] font-semibold uppercase text-amber-200/75 shrink-0 ml-2">
                        {selectedAircraft?.groundSpeedKt !== null &&
                        selectedAircraft?.groundSpeedKt !== undefined
                          ? `${selectedAircraft.groundSpeedKt} KT`
                          : 'STANDBY'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Three White-Faced Round Weather Telemetry Dials */}
              <div className="flex items-end justify-between px-1 pb-1">
                <WhiteFaceDial
                  label="WIND"
                  sublabel={windKt !== null ? `${windKt} KT` : '-- KT'}
                  value={windKt !== null ? Math.min(60, Math.max(0, windKt)) : 0}
                  min={0}
                  max={60}
                  ticks={WIND_TICKS}
                  size={130}
                  arcStyle="full"
                  unit="KTS"
                />
                <WhiteFaceDial
                  label="CLOUD"
                  sublabel={cloudPct !== null ? `${cloudPct}%` : '--%'}
                  value={cloudPct !== null ? Math.min(100, Math.max(0, cloudPct)) : 0}
                  min={0}
                  max={100}
                  ticks={CLOUD_TICKS}
                  size={130}
                  arcStyle="full"
                  unit="%"
                />
                <WhiteFaceDial
                  label={`TEMP (°${settings.tempUnit})`}
                  sublabel={weather ? formatTemperature(weather.temperatureC, settings.tempUnit) : `--°${settings.tempUnit}`}
                  value={tempVal}
                  min={settings.tempUnit === 'F' ? -20 : -30}
                  max={settings.tempUnit === 'F' ? 100 : 40}
                  ticks={settings.tempUnit === 'F' ? TEMP_F_TICKS : TEMP_C_TICKS}
                  size={130}
                  arcStyle="full"
                  unit={`°${settings.tempUnit}`}
                />
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: TAPE RECORDER BAY + ANNUNCIATOR MATRIX + SCOPE + SPEAKER */}
          <div className="h-full grid grid-rows-[396px_496px] gap-[2px] bg-[#1f2622]">
            {/* Right Top: Signal Recording & Comms Tape Deck */}
            <TapeRecorderBay player={player} onOpenSettings={onOpenSettings} />

            {/* Right Bottom: 3x4 Annunciator Matrix + Waveform/Speaker Rack */}
            <div className="h-full grid grid-cols-[424px_354px] gap-[2px] bg-[#1f2622]">
              <AnnunciatorMatrix
                flightStatus={flightStatus}
                weatherStatus={weatherStatus}
                autoTrack={settings.autoTrack}
                onToggleAutoTrack={() => onUpdateSettings({ autoTrack: !settings.autoTrack })}
                phase={mission.phase}
                isSimulated={mission.isSimulated}
                rudolphVerdict={rudolphVerdict}
                tapePlaying={player.isPlaying}
                inboundAlert={inboundAlert}
                wallMode={settings.wallMode}
                onToggleWallMode={() => onUpdateSettings({ wallMode: !settings.wallMode })}
                isFullscreen={isFullscreen}
                onToggleFullscreen={onToggleFullscreen}
                testFlightEnabled={settings.testFlightEnabled}
                onToggleTestFlight={() =>
                  onUpdateSettings({ testFlightEnabled: !settings.testFlightEnabled })
                }
                onOpenSettings={onOpenSettings}
              />

              {/* Lower-Right Split: Oscilloscope + Readout Tiles / Audio Monitor Speaker */}
              <div className="h-full grid grid-rows-[238px_256px] gap-[2px] bg-[#1f2622]">
                {/* Top: Waveform CRT + 2x2 Recessed Status Grid */}
                <section className="norad-bay relative px-3.5 py-3 flex items-center justify-between gap-2.5">
                  <SlottedScrew angle={38} className="absolute top-2 left-2" />
                  <SlottedScrew angle={-22} className="absolute top-2 right-2" />
                  <SlottedScrew angle={-48} className="absolute bottom-2 left-2" />
                  <SlottedScrew angle={16} className="absolute bottom-2 right-2" />

                  <div className="flex flex-col items-center gap-1">
                    <WaveformScope
                      isPlaying={player.isPlaying}
                      isMuted={player.isMuted}
                      volume={player.volume}
                    />
                    <span className="font-display text-[9.5px] font-extrabold tracking-[0.09em] uppercase text-[#171d1a]">
                      AUDIO WAVEFORM CRT
                    </span>
                  </div>

                  {/* 2x2 Recessed Status Plaques echoing the reference console */}
                  <div
                    className="flex-1 h-[162px] rounded-[4px] bg-[#212623] border border-[#3d4540] p-[5px] grid grid-cols-2 grid-rows-2 gap-[5px]"
                    style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.85)' }}
                  >
                    {[
                      {
                        label: 'DECK',
                        val: player.isPlaying ? 'PLAY' : player.playlistId ? 'CUED' : 'IDLE',
                      },
                      { label: 'VOL', val: `${player.volume}%` },
                      { label: 'SHUF', val: player.isShuffled ? 'ON' : 'OFF' },
                      { label: 'YT LINK', val: player.playlistId ? 'LOCK' : 'NONE' },
                    ].map((cell) => (
                      <div
                        key={cell.label}
                        className="rounded-[2px] border border-black/75 flex flex-col items-center justify-center px-1 text-center"
                        style={{
                          background:
                            'linear-gradient(180deg, #b8bfbb 0%, #8f9893 100%)',
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
                        }}
                      >
                        <span className="font-display text-[8.5px] font-extrabold tracking-wider text-[#262d29]">
                          {cell.label}
                        </span>
                        <span className="font-mono-tech text-[11px] font-bold text-[#0f1512]">
                          {cell.val}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Bottom: Perforated Chrome Audio Monitor Speaker Grille */}
                <section className="norad-bay relative">
                  <SlottedScrew angle={10} className="absolute top-2 left-2" />
                  <SlottedScrew angle={-54} className="absolute top-2 right-2" />
                  <SlottedScrew angle={42} className="absolute bottom-2 left-2" />
                  <SlottedScrew angle={-15} className="absolute bottom-2 right-2" />

                  <SpeakerGrille
                    isMuted={player.isMuted}
                    isPlaying={player.isPlaying}
                    onToggleMute={player.toggleMute}
                  />
                </section>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
