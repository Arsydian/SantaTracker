/**
 * Screen 01: NORAD-66 Mission Countdown & Delivery Clock.
 * Features a wall-monitor-scale Nixie T-minus clock, Flight Director Go/No-Go lamp bank,
 * live Open-Meteo Rooftop & Chimney Weather Check with aviation wind compass & cloud gauges,
 * and global sector flyover schedule.
 */

import { CircularGauge } from '../components/hardware/CircularGauge';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { JewelLamp, type LampColor } from '../components/hardware/JewelLamp';
import { NixieColon, NixieDisplay } from '../components/hardware/NixieDisplay';
import { WindCompassGauge } from '../components/hardware/WindCompassGauge';
import type { FeedStatus } from '../hooks/useFlights';
import { cardinalDirection, formatCoord } from '../lib/geo';
import { computeCountdown } from '../lib/mission';
import { evaluateSleighConditions, formatTemperature, formatVisibility } from '../lib/weather';
import type { AppSettings } from '../types/settings';
import type { MissionState, WeatherTelemetry } from '../types/telemetry';

interface CountdownScreenProps {
  now: Date;
  mission: MissionState;
  settings: AppSettings;
  weather: WeatherTelemetry | null;
  weatherStatus: 'loading' | 'live' | 'error';
  flightStatus: FeedStatus;
  flightCount: number;
  musicPlaying: boolean;
  hasPlaylist: boolean;
  wakeLockActive: boolean;
}

const SECTOR_ZONES = [
  { zone: 'LINE ISLANDS', utcOffset: 14, code: 'UTC+14' },
  { zone: 'SYDNEY / PACIFIC', utcOffset: 11, code: 'UTC+11' },
  { zone: 'TOKYO / FAR EAST', utcOffset: 9, code: 'UTC+09' },
  { zone: 'LONDON / GMT', utcOffset: 0, code: 'UTC+00' },
  { zone: 'US EAST COAST', utcOffset: -5, code: 'UTC-05' },
  { zone: 'US PACIFIC', utcOffset: -8, code: 'UTC-08' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Renders the Mission Countdown & Delivery Clock 16:9 console view.
 */
export function CountdownScreen({
  now,
  mission,
  settings,
  weather,
  weatherStatus,
  flightStatus,
  flightCount,
  musicPlaying,
  hasPlaylist,
  wakeLockActive,
}: CountdownScreenProps) {
  const isAirborne = mission.phase === 'airborne';
  const primaryClock = isAirborne ? mission.localMidnightCountdown : mission.launchCountdown;
  const condition = evaluateSleighConditions(weather);

  const goNoGoLamps: Array<{
    name: string;
    status: string;
    color: LampColor;
    active: boolean;
    pulse?: boolean;
  }> = [
    {
      name: 'ADS-B RADAR',
      status: flightStatus === 'live' ? `${flightCount} TRK` : flightStatus.toUpperCase(),
      color: flightStatus === 'live' ? 'green' : flightStatus === 'stale' ? 'amber' : 'red',
      active: true,
    },
    {
      name: 'WX TELEMETRY',
      status: weatherStatus === 'live' ? condition.status : weatherStatus.toUpperCase(),
      color:
        weatherStatus !== 'live'
          ? 'amber'
          : condition.tone === 'green'
            ? 'green'
            : condition.tone === 'amber'
              ? 'amber'
              : 'red',
      active: true,
    },
    {
      name: 'SLEIGH TELEM',
      status: isAirborne ? (mission.isSimulated ? 'TEST FLT' : 'TRACKING') : 'HANGAR STBY',
      color: isAirborne ? 'red' : 'amber',
      active: true,
      pulse: isAirborne,
    },
    {
      name: 'COMMS TAPE',
      status: hasPlaylist ? (musicPlaying ? 'PLAYING' : 'CUED') : 'STANDBY',
      color: musicPlaying ? 'green' : hasPlaylist ? 'amber' : 'blue',
      active: hasPlaylist,
    },
    {
      name: 'RUDOLPH BEACON',
      status: condition.status === 'RUDOLPH REQ' || isAirborne ? 'ARMED' : 'PRE-CHECK',
      color: condition.status === 'RUDOLPH REQ' ? 'red' : 'green',
      active: true,
    },
    {
      name: 'WALL LOCK',
      status: wakeLockActive ? 'AWAKE' : settings.wallMode ? 'ACTIVE' : 'MANUAL',
      color: wakeLockActive ? 'green' : 'blue',
      active: settings.wallMode,
    },
  ];

  const year = now.getUTCFullYear();
  const nowMs = now.getTime();

  const milestones = [
    {
      label: 'NORTH POLE LAUNCH PREP & HARNESS CHECK',
      done: true,
      tag: 'COMPLETE',
    },
    {
      label: 'LOCAL SECTOR ADS-B CALIBRATION',
      done: flightStatus === 'live' || flightStatus === 'stale',
      tag: flightStatus === 'live' ? 'LOCKED' : 'SYNCING',
    },
    {
      label: 'LIFTOFF WINDOW • DEC 24 10:00 UTC',
      done: isAirborne || mission.phase === 'complete',
      tag: isAirborne ? 'AIRBORNE' : 'ARMED',
    },
    {
      label: `${settings.locationLabel} ROOFTOP FLYOVER`,
      done: mission.phase === 'complete' || (isAirborne && mission.sleigh.userFlyoverEtaSec === 0),
      tag: isAirborne ? 'INBOUND' : 'SCHEDULED',
    },
  ];

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Top Left + Center (Cols 1-8, Rows 1-7): Hero Master T-Minus Nixie Clock */}
      <ConsolePanel
        title="MASTER T-MINUS MISSION CLOCK"
        subtitle={
          isAirborne
            ? `TARGET: ${settings.locationLabel} LOCAL MIDNIGHT FLYOVER`
            : 'TARGET: CHRISTMAS EVE SLEIGH LIFTOFF • DEC 24 10:00 UTC'
        }
        lampColor={isAirborne ? 'red' : 'amber'}
        lampPulse={isAirborne}
        className="col-span-12 lg:col-span-8 row-span-7"
        headerRight={
          <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px] tracking-wider">
            {mission.isSimulated ? 'SIMULATED FLIGHT' : mission.phase.toUpperCase()}
          </span>
        }
      >
        <CrtScreen className="flex-1 px-4 py-3 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono-tech phosphor-text opacity-85">
            <span>
              SECTOR: {formatCoord(settings.lat, 'lat')} / {formatCoord(settings.lon, 'lon')}
            </span>
            <span>UTC SYNC: {now.toISOString().slice(0, 19).replace('T', ' ')}Z</span>
          </div>

          <div className="flex items-center justify-center gap-2 sm:gap-4 my-auto py-1">
            <NixieDisplay value={pad2(primaryClock.days)} label="DAYS" size="hero" />
            <NixieColon hero />
            <NixieDisplay value={pad2(primaryClock.hours)} label="HOURS" size="hero" />
            <NixieColon hero />
            <NixieDisplay value={pad2(primaryClock.minutes)} label="MINUTES" size="hero" />
            <NixieColon hero />
            <NixieDisplay value={pad2(primaryClock.seconds)} label="SECONDS" size="hero" />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono-tech text-[11px]">
            <div className="px-2.5 py-1 rounded bg-black/30">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">LOCAL MIDNIGHT</div>
              <div className="phosphor-text font-semibold">
                {pad2(mission.localMidnightCountdown.days)}D{' '}
                {pad2(mission.localMidnightCountdown.hours)}H{' '}
                {pad2(mission.localMidnightCountdown.minutes)}M
              </div>
            </div>
            <div className="px-2.5 py-1 rounded bg-black/30">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">SLEIGH STATUS</div>
              <div className="text-[var(--accent)] font-semibold truncate">
                {isAirborne ? `OVER ${mission.sleigh.currentCity.toUpperCase()}` : 'NORTH POLE PAD'}
              </div>
            </div>
            <div className="px-2.5 py-1 rounded bg-black/30">
              <div className="text-[9px] text-[var(--text-muted)] uppercase">LOCAL RADAR</div>
              <div className="phosphor-text font-semibold">
                {flightCount} LIVE CONTACTS ({settings.radarRangeNm} NM)
              </div>
            </div>
          </div>
        </CrtScreen>
      </ConsolePanel>

      {/* Top Right (Cols 9-12, Rows 1-7): Live Local Rooftop & Chimney Weather Check */}
      <ConsolePanel
        title="LOCAL ROOFTOP & CHIMNEY CHECK"
        subtitle={weather ? `OPEN-METEO • ${weather.weatherLabel}` : 'ACQUIRING SURFACE TELEMETRY'}
        lampColor={
          condition.tone === 'green' ? 'green' : condition.tone === 'amber' ? 'amber' : 'red'
        }
        className="col-span-12 lg:col-span-4 row-span-7"
        headerRight={
          <span
            className={`px-2 py-0.5 rounded font-display text-[10px] font-extrabold tracking-widest ${
              condition.tone === 'green'
                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-400/50'
                : condition.tone === 'amber'
                  ? 'bg-amber-950/80 text-amber-300 border border-amber-400/50'
                  : 'bg-red-950/80 text-red-300 border border-red-400/50'
            }`}
          >
            {condition.status}
          </span>
        }
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <div className="grid grid-cols-2 gap-2 flex-[1.2] min-h-0">
            <WindCompassGauge
              speedKt={weather?.windSpeedKt ?? 0}
              directionDeg={weather?.windDirectionDeg ?? 0}
              cardinal={weather ? cardinalDirection(weather.windDirectionDeg) : '--'}
              gustsKt={weather?.windGustsKt}
              theme={settings.theme}
              className="h-full"
            />
            <CircularGauge
              label="CLOUD COVER"
              value={weather?.cloudCoverPct ?? 0}
              min={0}
              max={100}
              unit="% SKY"
              readout={weather ? `${weather.cloudCoverPct}%` : '--%'}
              sublabel={weather?.weatherLabel ?? 'SYNC'}
              redZoneStart={0.85}
              majorTicks={5}
              theme={settings.theme}
              className="h-full"
            />
          </div>

          <CrtScreen className="flex-1 p-2.5 flex flex-col justify-between">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-tech text-xs">
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">TEMPERATURE</div>
                <div className="phosphor-text font-bold text-sm">
                  {weather ? formatTemperature(weather.temperatureC, settings.tempUnit) : '--'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">VISIBILITY</div>
                <div className="phosphor-text font-bold text-sm">
                  {weather ? formatVisibility(weather.visibilityM, settings.tempUnit) : '--'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">WIND GUSTS</div>
                <div className="text-[var(--accent)] font-semibold">
                  {weather ? `${weather.windGustsKt} KT` : '--'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">SNOWFALL</div>
                <div className="text-[var(--text-primary)] font-semibold">
                  {weather ? `${weather.snowfallCm} CM` : '--'}
                </div>
              </div>
            </div>
            <div className="pt-1 border-t border-white/10 font-mono-tech text-[10px] text-[var(--accent)] truncate">
              &gt; {condition.summary}
            </div>
          </CrtScreen>
        </div>
      </ConsolePanel>

      {/* Bottom Left (Cols 1-4, Rows 8-12): Flight Director Go / No-Go */}
      <ConsolePanel
        title="FLIGHT DIRECTOR GO / NO-GO"
        subtitle="SUBSYSTEM TELEMETRY BOARD"
        lampColor="green"
        className="col-span-12 lg:col-span-4 row-span-5"
      >
        <div className="grid grid-cols-2 gap-2 flex-1 min-h-0">
          {goNoGoLamps.map((item) => (
            <div
              key={item.name}
              className="rounded bg-black/35 border border-[var(--panel-border)] px-2.5 py-1.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-display text-[10px] font-bold tracking-wider uppercase text-[var(--text-primary)] truncate">
                  {item.name}
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                  {item.status}
                </div>
              </div>
              <JewelLamp color={item.color} active={item.active} pulse={item.pulse} size="md" />
            </div>
          ))}
        </div>
      </ConsolePanel>

      {/* Bottom Center (Cols 5-8, Rows 8-12): Sector Flyover Schedule */}
      <ConsolePanel
        title="SECTOR FLYOVER SCHEDULE"
        subtitle="GLOBAL MIDNIGHT WAVE PROGRESSION"
        lampColor="blue"
        className="col-span-12 lg:col-span-4 row-span-5"
      >
        <CrtScreen className="flex-1 p-2.5">
          <div className="space-y-1.5 font-mono-tech text-[11px]">
            {SECTOR_ZONES.map((sz) => {
              const targetMs = Date.UTC(year, 11, 25, 0, 0, 0) - sz.utcOffset * 3600 * 1000;
              const passed = nowMs >= targetMs;
              const cd = computeCountdown(nowMs, targetMs);
              return (
                <div
                  key={sz.zone}
                  className="flex items-center justify-between gap-2 border-b border-white/5 pb-1 last:border-b-0"
                >
                  <span className="text-[var(--text-primary)] truncate">{sz.zone}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-[var(--text-muted)]">{sz.code}</span>
                    <span className={passed ? 'text-[var(--accent)]' : 'phosphor-text font-semibold'}>
                      {passed
                        ? 'PASSED'
                        : `${cd.days > 0 ? `${cd.days}D ` : ''}${pad2(cd.hours)}:${pad2(cd.minutes)}:${pad2(cd.seconds)}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CrtScreen>
      </ConsolePanel>

      {/* Bottom Right (Cols 9-12, Rows 8-12): Countdown Milestones */}
      <ConsolePanel
        title="COUNTDOWN MILESTONES"
        subtitle="NORAD-66 OPERATIONS CHECKLIST"
        lampColor="amber"
        className="col-span-12 lg:col-span-4 row-span-5"
      >
        <div className="space-y-1.5 flex-1 min-h-0 flex flex-col justify-center">
          {milestones.map((m) => (
            <div
              key={m.label}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-black/30 border border-[var(--panel-border)]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <JewelLamp color={m.done ? 'green' : 'amber'} active size="sm" />
                <span className="font-mono-tech text-[10px] text-[var(--text-primary)] truncate">
                  {m.label}
                </span>
              </div>
              <span
                className={`font-mono-tech text-[10px] font-bold shrink-0 ${
                  m.done ? 'text-[var(--phosphor)]' : 'text-[var(--accent)]'
                }`}
              >
                {m.tag}
              </span>
            </div>
          ))}
        </div>
      </ConsolePanel>
    </div>
  );
}
