/**
 * Screen 02: NORAD-66 Local Sector PPI Radar & Telemetry Console.
 * Renders an animated DPR-scaled Canvas PPI radar centered on the user's location
 * displaying real live ADS-B traffic, clickable/auto-spotlit aircraft telemetry,
 * rotary range switching (25/50/100/250 NM), live weather summary, and CAPCOM dispatch log.
 * STRICT PRE-LAUNCH RULE: Prior to Christmas Eve (without Test Flight), displays ONLY live flights.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { JewelLamp } from '../components/hardware/JewelLamp';
import { RotarySwitch } from '../components/hardware/RotarySwitch';
import type { ClientFlightSource } from '../lib/flights';
import type { FeedStatus } from '../hooks/useFlights';
import { formatAltitude, formatSpeedKt } from '../lib/flights';
import { cardinalDirection, formatCoord, projectToRadar } from '../lib/geo';
import { formatDurationCompact } from '../lib/mission';
import { evaluateSleighConditions, formatTemperature } from '../lib/weather';
import type { AppSettings, RadarRangeNm } from '../types/settings';
import type {
  AircraftContact,
  DispatchEvent,
  MissionState,
  WeatherTelemetry,
} from '../types/telemetry';

interface LocalRadarScreenProps {
  settings: AppSettings;
  onChangeRange: (range: RadarRangeNm) => void;
  mission: MissionState;
  aircraft: AircraftContact[];
  flightStatus: FeedStatus;
  flightSource: ClientFlightSource;
  flightError: string | null;
  weather: WeatherTelemetry | null;
  events: DispatchEvent[];
}

const RANGE_OPTIONS: readonly { value: RadarRangeNm; label: string }[] = [
  { value: 25, label: '25 NM' },
  { value: 50, label: '50 NM' },
  { value: 100, label: '100 NM' },
  { value: 250, label: '250 NM' },
];

interface PlottedBlip {
  hex: string;
  px: number;
  py: number;
}

/**
 * Renders the Local Sector PPI Radar screen with live ADS-B contacts and interactive spotlighting.
 */
export function LocalRadarScreen({
  settings,
  onChangeRange,
  mission,
  aircraft,
  flightStatus,
  flightSource,
  flightError,
  weather,
  events,
}: LocalRadarScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const plottedRef = useRef<PlottedBlip[]>([]);
  const [selectedHex, setSelectedHex] = useState<string | null>(null);
  const [manualLock, setManualLock] = useState(false);

  const isAirborne = mission.phase === 'airborne';
  const sleighProj = useMemo(
    () =>
      projectToRadar(
        settings.lat,
        settings.lon,
        mission.sleigh.lat,
        mission.sleigh.lon,
        settings.radarRangeNm,
      ),
    [settings.lat, settings.lon, mission.sleigh.lat, mission.sleigh.lon, settings.radarRangeNm],
  );
  const sleighInLocalRadar = isAirborne && sleighProj.inRange;

  // Auto-spotlight contacts in Wall Monitor Mode every 8 seconds unless manually locked.
  useEffect(() => {
    if (aircraft.length === 0) {
      setSelectedHex(null);
      return;
    }

    if (selectedHex && aircraft.some((a) => a.hex === selectedHex)) {
      if (!settings.wallMode || manualLock) return;
    } else {
      setSelectedHex(aircraft[0].hex);
    }

    if (!settings.wallMode || manualLock) return;

    const id = window.setInterval(() => {
      setSelectedHex((prev) => {
        if (aircraft.length === 0) return null;
        const pool = aircraft.slice(0, Math.min(12, aircraft.length));
        const idx = pool.findIndex((a) => a.hex === prev);
        return pool[(idx + 1) % pool.length].hex;
      });
    }, 8000);

    return () => window.clearInterval(id);
  }, [aircraft, selectedHex, settings.wallMode, manualLock]);

  const spotlightAircraft =
    aircraft.find((a) => a.hex === selectedHex) ?? aircraft[0] ?? null;

  // Store latest dynamic props in refs so the 60fps Canvas loop never restarts unnecessarily.
  const drawStateRef = useRef({
    aircraft,
    rangeNm: settings.radarRangeNm,
    originLat: settings.lat,
    originLon: settings.lon,
    selectedHex: spotlightAircraft?.hex ?? null,
    sleighInLocalRadar,
    sleighLat: mission.sleigh.lat,
    sleighLon: mission.sleigh.lon,
    sleighHeading: mission.sleigh.headingDeg,
    sleighFl: mission.sleigh.altitudeFl,
  });
  drawStateRef.current = {
    aircraft,
    rangeNm: settings.radarRangeNm,
    originLat: settings.lat,
    originLon: settings.lon,
    selectedHex: spotlightAircraft?.hex ?? null,
    sleighInLocalRadar,
    sleighLat: mission.sleigh.lat,
    sleighLon: mission.sleigh.lon,
    sleighHeading: mission.sleigh.headingDeg,
    sleighFl: mission.sleigh.altitudeFl,
  };

  // Animated 60fps DPR-scaled PPI Radar Canvas loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const sweepPeriodSec = 4.6;

    const renderFrame = (nowMs: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(200, Math.floor(rect.width * dpr));
      const targetH = Math.max(200, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = rect.width;
      const h = rect.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Read live CSS theme colors from root computed style.
      const styles = getComputedStyle(document.documentElement);
      const isCozy = document.documentElement.dataset.theme === 'cozy-north-pole';
      const radarBg = styles.getPropertyValue('--radar-bg').trim() || '#07130f';
      const phosphor = styles.getPropertyValue('--phosphor').trim() || '#4ade80';
      const sweepRgb = styles.getPropertyValue('--radar-sweep').trim() || '74, 222, 128';
      const accent = styles.getPropertyValue('--accent').trim() || '#f59e0b';
      const sleighColor = styles.getPropertyValue('--radar-sleigh').trim() || '#ff4d4d';

      ctx.fillStyle = radarBg;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.max(40, Math.min(w, h) * 0.45);

      const {
        aircraft: acList,
        rangeNm,
        originLat,
        originLon,
        selectedHex: activeHex,
        sleighInLocalRadar: showSleigh,
        sleighLat,
        sleighLon,
        sleighFl,
      } = drawStateRef.current;

      // Subtle radial glow inside PPI scope.
      const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius);
      bgGrad.addColorStop(0, `rgba(${sweepRgb}, 0.09)`);
      bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Concentric range rings.
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        const r = (radius * i) / 4;
        ctx.strokeStyle = `rgba(${sweepRgb}, ${i === 4 ? 0.45 : 0.2})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        const ringNm = Math.round((rangeNm * i) / 4);
        ctx.fillStyle = `rgba(${sweepRgb}, 0.65)`;
        ctx.font = '600 10px "Source Code Pro", monospace';
        ctx.fillText(`${ringNm}`, cx + 4, cy - r + 11);
      }

      // Crosshairs & compass ticks.
      ctx.strokeStyle = `rgba(${sweepRgb}, 0.16)`;
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Cozy North Pole: thick antique-brass graduated circular bezel around the green P7 CRT.
      if (isCozy) {
        const bezelGrad = ctx.createLinearGradient(
          cx - radius,
          cy - radius,
          cx + radius,
          cy + radius,
        );
        bezelGrad.addColorStop(0, '#e5bf65');
        bezelGrad.addColorStop(0.5, '#9c742b');
        bezelGrad.addColorStop(1, '#5e4112');
        ctx.strokeStyle = bezelGrad;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#3d2409';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 10.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let deg = 0; deg < 360; deg += 15) {
        const rad = ((deg - 90) * Math.PI) / 180;
        const inner = deg % 30 === 0 ? radius - 7 : radius - 3.5;
        ctx.strokeStyle = isCozy
          ? `rgba(253, 230, 138, ${deg % 90 === 0 ? 0.85 : 0.42})`
          : `rgba(${sweepRgb}, ${deg % 90 === 0 ? 0.6 : 0.28})`;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
        ctx.lineTo(cx + Math.cos(rad) * radius, cy + Math.sin(rad) * radius);
        ctx.stroke();
      }

      ctx.fillStyle = isCozy ? '#fde68a' : `rgba(${sweepRgb}, 0.85)`;
      ctx.font = '700 11px "Archivo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', cx, cy - radius - (isCozy ? 13 : 6));
      ctx.fillText('S', cx, cy + radius + (isCozy ? 20 : 14));
      ctx.fillText('E', cx + radius + (isCozy ? 17 : 10), cy + 4);
      ctx.fillText('W', cx - radius - (isCozy ? 18 : 11), cy + 4);
      ctx.textAlign = 'left';

      // Rotating radar sweep angle (radians, 0 = North, clockwise).
      const sweepBearing = (((nowMs / 1000) % sweepPeriodSec) / sweepPeriodSec) * Math.PI * 2;
      const sweepCanvasAngle = sweepBearing - Math.PI / 2;

      // Trailing phosphor wedge (42 degrees behind leading sweep arm).
      const steps = 18;
      const wedgeSpan = 0.72;
      for (let s = 0; s < steps; s++) {
        const a1 = sweepCanvasAngle - (s / steps) * wedgeSpan;
        const a2 = sweepCanvasAngle - ((s + 1) / steps) * wedgeSpan;
        const alpha = (1 - s / steps) * 0.16;
        ctx.fillStyle = `rgba(${sweepRgb}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, a2, a1);
        ctx.closePath();
        ctx.fill();
      }

      // Leading sweep beam.
      ctx.strokeStyle = phosphor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(
        cx + Math.cos(sweepCanvasAngle) * radius,
        cy + Math.sin(sweepCanvasAngle) * radius,
      );
      ctx.stroke();

      // Plot live ADS-B contacts with exponential phosphor afterglow.
      const nextPlotted: PlottedBlip[] = [];
      for (const ac of acList) {
        const proj = projectToRadar(originLat, originLon, ac.lat, ac.lon, rangeNm);
        if (!proj.inRange) continue;

        const px = cx + proj.x * radius;
        const py = cy + proj.y * radius;
        nextPlotted.push({ hex: ac.hex, px, py });

        const targetAngle = (proj.bearingDeg * Math.PI) / 180;
        let delta = sweepBearing - targetAngle;
        if (delta < 0) delta += Math.PI * 2;
        const decay = Math.max(0.32, Math.exp(-delta * 0.32));
        const isSelected = ac.hex === activeHex;

        // Heading vector.
        if (ac.trackDeg !== null) {
          const hRad = ((ac.trackDeg - 90) * Math.PI) / 180;
          ctx.strokeStyle = isSelected ? accent : `rgba(${sweepRgb}, ${decay * 0.8})`;
          ctx.lineWidth = isSelected ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(hRad) * 11, py + Math.sin(hRad) * 11);
          ctx.stroke();
        }

        // Blip dot.
        ctx.fillStyle = isSelected ? accent : `rgba(${sweepRgb}, ${decay})`;
        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 4.2 : 3, 0, Math.PI * 2);
        ctx.fill();

        // Selection lock reticle.
        if (isSelected) {
          const pulseR = 9 + Math.sin(nowMs / 180) * 2;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Callsign + Altitude label for selected or nearest few contacts.
        if (isSelected || ac.distanceNm < rangeNm * 0.72) {
          ctx.fillStyle = isSelected ? accent : `rgba(${sweepRgb}, ${Math.min(0.92, decay + 0.15)})`;
          ctx.font = isSelected
            ? '700 10px "Source Code Pro", monospace'
            : '500 9px "Source Code Pro", monospace';
          const altShort =
            ac.altitudeFt !== null && ac.altitudeFt >= 1000
              ? ` ${Math.round(ac.altitudeFt / 100)}`
              : '';
          ctx.fillText(`${ac.callsign}${altShort}`, px + 7, py - 4);
        }
      }
      plottedRef.current = nextPlotted;

      // STRICT PRE-LAUNCH RULE: Only draw SLEIGH-01 when airborne AND inside radar range.
      if (showSleigh) {
        const sp = projectToRadar(originLat, originLon, sleighLat, sleighLon, rangeNm);
        if (sp.inRange) {
          const sx = cx + sp.x * radius;
          const sy = cy + sp.y * radius;
          const pingR = 8 + ((nowMs / 40) % 18);
          const pingAlpha = Math.max(0, 1 - (pingR - 8) / 18);

          ctx.strokeStyle = sleighColor;
          ctx.globalAlpha = pingAlpha;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(sx, sy, pingR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;

          // Diamond SLEIGH-01 beacon.
          ctx.fillStyle = sleighColor;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 6);
          ctx.lineTo(sx + 6, sy);
          ctx.lineTo(sx, sy + 6);
          ctx.lineTo(sx - 6, sy);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fff5f5';
          ctx.font = '700 10px "Source Code Pro", monospace';
          ctx.fillText(`SLEIGH-01 FL${sleighFl}`, sx + 9, sy + 3);
        }
      }

      // Origin sector crosshair.
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      animId = window.requestAnimationFrame(renderFrame);
    };

    animId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(animId);
  }, []);

  // Hit-test clicks on the PPI radar canvas to lock onto any aircraft blip.
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let closest: PlottedBlip | null = null;
    let bestDist = 18; // px hit radius
    for (const blip of plottedRef.current) {
      const d = Math.hypot(blip.px - clickX, blip.py - clickY);
      if (d < bestDist) {
        bestDist = d;
        closest = blip;
      }
    }

    if (closest) {
      setSelectedHex(closest.hex);
      setManualLock(true);
    }
  };

  const wxCondition = evaluateSleighConditions(weather);

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Left/Center (Cols 1-7, Rows 1-12): PPI Radar Scope */}
      <ConsolePanel
        title="LOCAL SECTOR PPI RADAR"
        subtitle={`${settings.locationLabel} • ${formatCoord(settings.lat, 'lat')} ${formatCoord(settings.lon, 'lon')}`}
        lampColor={flightStatus === 'live' ? 'green' : flightStatus === 'stale' ? 'amber' : 'red'}
        lampPulse={flightStatus === 'loading'}
        className="col-span-12 lg:col-span-7 row-span-12"
        headerRight={
          <div className="flex items-center gap-2">
            <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px]">
              FEED: {flightSource.toUpperCase()}
            </span>
            <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px]">
              {aircraft.length} CONTACTS
            </span>
          </div>
        }
      >
        <div className="flex-1 min-h-0 flex gap-3">
          <CrtScreen className="flex-1 min-h-0 radar-scope-frame">
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              title="Click any aircraft blip to lock telemetry"
              className="w-full h-full block cursor-crosshair"
            />
            {flightStatus === 'error' && aircraft.length === 0 && (
              <div className="absolute inset-x-4 bottom-3 z-20 px-3 py-1.5 rounded bg-red-950/85 border border-red-400/50 font-mono-tech text-[11px] text-red-200">
                ADS-B FEED OFFLINE: {flightError ?? 'Retrying every 10s'}
              </div>
            )}
          </CrtScreen>

          {/* Side hardware strip: Rotary Range + Feed Status + Weather summary */}
          <div className="w-44 shrink-0 hidden xl:flex flex-col justify-between gap-2.5">
            <RotarySwitch
              label="RADAR RANGE"
              options={RANGE_OPTIONS}
              value={settings.radarRangeNm}
              onChange={onChangeRange}
            />

            <div className="p-2.5 rounded-md bg-black/30 border border-[var(--panel-border)] space-y-2">
              <div className="font-display text-[10px] font-bold tracking-[0.14em] uppercase text-[var(--text-muted)]">
                SECTOR WEATHER
              </div>
              <div className="font-mono-tech text-sm font-bold phosphor-text">
                {weather ? formatTemperature(weather.temperatureC, settings.tempUnit) : '--'} •{' '}
                {weather?.weatherLabel ?? 'SYNC'}
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                WIND: {weather ? `${weather.windSpeedKt} KT ${cardinalDirection(weather.windDirectionDeg)}` : '--'}
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-white/10">
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">SLEIGH WX</span>
                <span className="font-mono-tech text-[10px] font-bold text-[var(--accent)]">
                  {wxCondition.status}
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-md bg-black/30 border border-[var(--panel-border)] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-[10px] font-bold tracking-wider uppercase text-[var(--text-muted)]">
                  TRACK LOCK
                </span>
                <JewelLamp color={manualLock ? 'amber' : 'green'} active size="sm" />
              </div>
              <div className="font-mono-tech text-[10px] text-[var(--text-primary)]">
                {manualLock
                  ? 'MANUAL BLIP LOCK'
                  : settings.wallMode
                    ? 'AUTO-SPOTLIGHT (8S)'
                    : 'CLICK BLIP TO LOCK'}
              </div>
              {manualLock && (
                <button
                  type="button"
                  onClick={() => setManualLock(false)}
                  className="tactile-btn w-full py-1 rounded bg-black/45 font-mono-tech text-[10px] text-[var(--accent)] cursor-pointer"
                >
                  RELEASE LOCK
                </button>
              )}
            </div>
          </div>
        </div>
      </ConsolePanel>

      {/* Top Right (Cols 8-12, Rows 1-5): Always-visible Sleigh-01 + Selected Target Card */}
      <ConsolePanel
        title="SLEIGH-01 & TARGET TELEMETRY"
        subtitle={
          isAirborne
            ? mission.isSimulated
              ? 'DIAGNOSTICS TEST FLIGHT • LIVE ADS-B LOCKED'
              : 'SLEIGH AIRBORNE • LIVE ADS-B LOCKED'
            : 'SLEIGH STANDBY • MONITORING LIVE ADS-B SECTOR'
        }
        lampColor={isAirborne ? 'red' : 'amber'}
        lampPulse={sleighInLocalRadar}
        className="col-span-12 lg:col-span-5 row-span-5"
        headerRight={
          <div className="flex xl:hidden gap-1">
            {RANGE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => onChangeRange(o.value)}
                className={`tactile-btn px-1.5 py-0.5 rounded font-mono-tech text-[10px] cursor-pointer ${
                  settings.radarRangeNm === o.value
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-black/40 text-[var(--text-muted)]'
                }`}
              >
                {o.value}
              </button>
            ))}
          </div>
        }
      >
        <CrtScreen className="flex-1 p-2.5 flex flex-col justify-between">
          {/* Top Section: SLEIGH-01 Telemetry (ALWAYS visible) */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <JewelLamp
                  color={isAirborne ? 'red' : mission.phase === 'complete' ? 'green' : 'amber'}
                  active
                  pulse={isAirborne}
                  size="sm"
                />
                <span className="font-display text-xs font-extrabold tracking-wider text-red-400">
                  SLEIGH-01
                </span>
                <span className="label-plate px-1.5 py-0.5 rounded font-mono-tech text-[9px]">
                  {isAirborne
                    ? mission.isSimulated
                      ? 'TEST FLIGHT'
                      : 'AIRBORNE'
                    : mission.phase === 'complete'
                      ? 'COMPLETE'
                      : 'STANDBY'}
                </span>
              </div>
              <span className="font-mono-tech text-[10px] text-[var(--accent)] truncate">
                {isAirborne
                  ? `OVER ${mission.sleigh.currentCity.toUpperCase()}`
                  : 'NORTH POLE PAD'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 font-mono-tech text-[11px]">
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">RANGE</div>
                <div className="phosphor-text font-semibold">
                  {Math.round(mission.sleigh.distanceToUserNm).toLocaleString()} NM
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">FLYOVER ETA</div>
                <div className="text-[var(--accent)] font-semibold truncate">
                  {isAirborne ? formatDurationCompact(mission.sleigh.userFlyoverEtaSec) : 'DEC 24-25'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">ALTITUDE</div>
                <div className="phosphor-text font-semibold">
                  {isAirborne ? `FL${String(mission.sleigh.altitudeFl).padStart(3, '0')}` : 'GND'}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-[var(--text-muted)]">SPEED</div>
                <div className="phosphor-text font-semibold">{mission.sleigh.groundSpeedKt} KT</div>
              </div>
            </div>
          </div>

          <div className="border-t border-white/15 my-1.5" />

          {/* Bottom Section: Selected Live ADS-B Contact */}
          {spotlightAircraft ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-display text-xs font-extrabold tracking-wider text-[var(--accent)]">
                    {spotlightAircraft.callsign}
                  </span>
                  <span className="label-plate px-1.5 py-0.5 rounded font-mono-tech text-[9px]">
                    {spotlightAircraft.noradTag}
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  HEX {spotlightAircraft.hex.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 font-mono-tech text-[11px]">
                <div>
                  <div className="text-[9px] text-[var(--text-muted)]">TYPE / REG</div>
                  <div className="phosphor-text font-semibold truncate">
                    {spotlightAircraft.type} {spotlightAircraft.registration}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--text-muted)]">ALTITUDE</div>
                  <div className="phosphor-text font-semibold">
                    {formatAltitude(spotlightAircraft.altitudeFt, spotlightAircraft.onGround)}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--text-muted)]">SPEED / HDG</div>
                  <div className="phosphor-text font-semibold">
                    {formatSpeedKt(spotlightAircraft.groundSpeedKt)} /{' '}
                    {spotlightAircraft.trackDeg ?? '--'}°
                  </div>
                </div>
                <div>
                  <div className="text-[9px] text-[var(--text-muted)]">RANGE / SQK</div>
                  <div className="text-[var(--accent)] font-semibold">
                    {spotlightAircraft.distanceNm.toFixed(1)} NM • {spotlightAircraft.squawk ?? '----'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-2 text-center font-mono-tech text-[11px] text-[var(--text-muted)]">
              {flightStatus === 'loading'
                ? 'SWEEPING LOCAL TRANSPONDERS...'
                : 'NO LIVE AIRCRAFT IN SELECTED SECTOR RANGE'}
            </div>
          )}
        </CrtScreen>
      </ConsolePanel>

      {/* Middle Right (Cols 8-12, Rows 6-9): Local Airspace Contacts Table */}
      <ConsolePanel
        title="LOCAL AIRSPACE CONTACTS"
        subtitle="CLICK ROW TO SPOTLIGHT ON RADAR"
        lampColor="green"
        className="col-span-12 lg:col-span-5 row-span-4"
      >
        <CrtScreen className="flex-1 p-2 overflow-hidden">
          <div className="grid grid-cols-12 text-[9px] font-display font-bold tracking-wider uppercase text-[var(--text-muted)] pb-1 border-b border-white/10 px-1">
            <span className="col-span-3">CALLSIGN</span>
            <span className="col-span-2">TYPE</span>
            <span className="col-span-3">ALT</span>
            <span className="col-span-2">SPD</span>
            <span className="col-span-2 text-right">DIST</span>
          </div>
          <div className="divide-y divide-white/5 font-mono-tech text-[11px]">
            {aircraft.slice(0, 4).map((ac) => {
              const active = spotlightAircraft?.hex === ac.hex;
              return (
                <button
                  key={ac.hex}
                  type="button"
                  onClick={() => {
                    setSelectedHex(ac.hex);
                    setManualLock(true);
                  }}
                  className={`w-full grid grid-cols-12 items-center py-1 px-1 text-left transition-colors cursor-pointer ${
                    active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'hover:bg-white/5'
                  }`}
                >
                  <span className="col-span-3 font-bold truncate">{ac.callsign}</span>
                  <span className="col-span-2 text-[var(--text-muted)] truncate">{ac.type}</span>
                  <span className="col-span-3 phosphor-text truncate">
                    {formatAltitude(ac.altitudeFt, ac.onGround)}
                  </span>
                  <span className="col-span-2 truncate">
                    {ac.groundSpeedKt !== null ? `${ac.groundSpeedKt}K` : '--'}
                  </span>
                  <span className="col-span-2 text-right">{ac.distanceNm.toFixed(1)}</span>
                </button>
              );
            })}
            {aircraft.length === 0 && (
              <div className="py-4 text-center text-[var(--text-muted)] text-[11px]">
                NO TRANSPONDER RETURNS IN {settings.radarRangeNm} NM SECTOR
              </div>
            )}
          </div>
        </CrtScreen>
      </ConsolePanel>

      {/* Bottom Right (Cols 8-12, Rows 10-12): CAPCOM Dispatch Log / Logbook */}
      <ConsolePanel
        title={
          settings.theme === 'cozy-north-pole'
            ? 'STATION DISPATCH LOGBOOK'
            : settings.theme === 'modern-mission'
              ? 'TELEMETRY EVENT LOG'
              : 'CAPCOM DISPATCH LOG'
        }
        subtitle="REAL-TIME SECTOR & MISSION TRAFFIC"
        lampColor="blue"
        className="col-span-12 lg:col-span-5 row-span-3"
      >
        <CrtScreen
          className={`flex-1 p-2 overflow-hidden ${
            settings.theme === 'cozy-north-pole' ? 'logbook-paper' : ''
          }`}
        >
          <div className="space-y-0.5 font-mono-tech text-[10px]">
            {events.slice(0, 4).map((ev) => (
              <div key={ev.id} className="flex items-start gap-2 leading-tight">
                <span
                  className={`shrink-0 ${
                    settings.theme === 'cozy-north-pole'
                      ? 'text-stone-600'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {ev.timestampIso.slice(11, 19)}Z
                </span>
                <span
                  className={`font-bold shrink-0 ${
                    ev.severity === 'alert'
                      ? 'text-red-500'
                      : ev.severity === 'notice'
                        ? settings.theme === 'cozy-north-pole'
                          ? 'text-amber-800'
                          : 'text-[var(--accent)]'
                        : settings.theme === 'cozy-north-pole'
                          ? 'text-emerald-900'
                          : 'phosphor-text'
                  }`}
                >
                  [{ev.channel}]
                </span>
                <span
                  className={`truncate ${
                    settings.theme === 'cozy-north-pole'
                      ? 'text-stone-900 font-medium'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {ev.message}
                </span>
              </div>
            ))}
          </div>
        </CrtScreen>
      </ConsolePanel>
    </div>
  );
}
