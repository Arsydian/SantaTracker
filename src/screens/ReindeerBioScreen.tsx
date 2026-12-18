/**
 * Screen 04: NORAD-66 Reindeer Health & Biometric Status Monitor.
 * Displays the clickable 9-reindeer formation matrix, a vintage teal-phosphor CRT
 * ECG & Thrust oscilloscope (matching Image 2 with etched minor-hash graticule,
 * deep S-wave exponential recovery, and velocity-modulated phosphor bloom),
 * circular formation/beacon gauges, and edgewise fuel/nutrition reserve meters.
 */

import { useEffect, useRef, useState } from 'react';
import { CircularGauge } from '../components/hardware/CircularGauge';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { EdgewiseMeter } from '../components/hardware/EdgewiseMeter';
import { JewelLamp } from '../components/hardware/JewelLamp';
import { REINDEER_FORMATION } from '../data/reindeer';
import type { AppSettings } from '../types/settings';
import type { MissionState } from '../types/telemetry';

interface ReindeerBioScreenProps {
  mission: MissionState;
  settings: AppSettings;
}

/**
 * Generates an authentic P-QRS-T cardiac waveform with a deep sharp S-trough
 * and smooth exponential recovery into a rounded T-wave (matching Image 2).
 */
function ecgSample(beatPhase: number): number {
  // Smooth rounded P wave
  if (beatPhase >= 0.08 && beatPhase < 0.17) {
    return 0.14 * Math.sin(((beatPhase - 0.08) / 0.09) * Math.PI);
  }
  // Slight Q dip
  if (beatPhase >= 0.21 && beatPhase < 0.24) {
    return -0.1 * Math.sin(((beatPhase - 0.21) / 0.03) * Math.PI);
  }
  // Tall sharp R spike
  if (beatPhase >= 0.24 && beatPhase < 0.265) {
    return ((beatPhase - 0.24) / 0.025) * 1.05;
  }
  if (beatPhase >= 0.265 && beatPhase < 0.295) {
    // Rapid plunge from R peak (+1.05) down to deep S trough (-0.64)
    const t = (beatPhase - 0.265) / 0.03;
    return 1.05 - t * 1.69;
  }
  // Deep S-wave exponential ST recovery back toward baseline
  if (beatPhase >= 0.295 && beatPhase < 0.44) {
    const t = (beatPhase - 0.295) / 0.145;
    return -0.64 * Math.exp(-t * 4.4);
  }
  // Rounded T wave
  if (beatPhase >= 0.44 && beatPhase < 0.6) {
    return 0.26 * Math.sin(((beatPhase - 0.44) / 0.16) * Math.PI);
  }
  return 0;
}

/**
 * Renders the 9-Reindeer Biometrics Monitor screen.
 */
export function ReindeerBioScreen({ mission, settings }: ReindeerBioScreenProps) {
  const [focusedId, setFocusedId] = useState<string>('rudolph');
  const [tick, setTick] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isAirborne = mission.phase === 'airborne';

  // Gentle 1s telemetry jitter & Wall Mode reindeer auto-cycle every 9s.
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!settings.wallMode) return;
    const id = window.setInterval(() => {
      setFocusedId((prev) => {
        const idx = REINDEER_FORMATION.findIndex((r) => r.id === prev);
        return REINDEER_FORMATION[(idx + 1) % REINDEER_FORMATION.length].id;
      });
    }, 9000);
    return () => window.clearInterval(id);
  }, [settings.wallMode]);

  const focused =
    REINDEER_FORMATION.find((r) => r.id === focusedId) ?? REINDEER_FORMATION[0];

  const liveStats = REINDEER_FORMATION.map((r, i) => {
    const baseHr = isAirborne ? r.flightHrBpm : r.restHrBpm;
    const hrDelta = Math.round(Math.sin(tick * 0.7 + i) * 3);
    const hr = baseHr + hrDelta;
    const thrust = isAirborne ? Math.min(100, r.baseThrustPct + (tick % 3 === i % 3 ? 1 : 0)) : 14;
    const stamina = isAirborne
      ? Math.max(76, Math.round(99 - mission.routeProgress * 18 - (i % 3)))
      : 100;
    return { ...r, hr, thrust, stamina };
  });

  const focusedStats = liveStats.find((r) => r.id === focused.id) ?? liveStats[0];
  const avgHr = Math.round(liveStats.reduce((sum, r) => sum + r.hr, 0) / liveStats.length);
  const rudolphLumens = isAirborne ? 94.5 : 12.4;

  const ecgRef = useRef({ hr: focusedStats.hr, thrust: focusedStats.thrust, airborne: isAirborne });
  ecgRef.current = { hr: focusedStats.hr, thrust: focusedStats.thrust, airborne: isAirborne };

  // Live scrolling Canvas vintage CRT ECG + Thrust Trace oscilloscope.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;

    const draw = (nowMs: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(200, Math.floor(rect.width * dpr));
      const targetH = Math.max(120, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = rect.width;
      const h = rect.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const styles = getComputedStyle(document.documentElement);
      const bgCenter = styles.getPropertyValue('--ecg-bg-center').trim() || '#1f6e57';
      const bgEdge = styles.getPropertyValue('--ecg-bg-edge').trim() || '#08241c';
      const gridColor = styles.getPropertyValue('--ecg-grid').trim() || 'rgba(4, 18, 13, 0.65)';
      const coreColor = styles.getPropertyValue('--ecg-core').trim() || '#f8fffc';
      const glowColor = styles.getPropertyValue('--ecg-glow').trim() || '#22f59e';
      const accent = styles.getPropertyValue('--accent').trim() || '#f59e0b';

      // Rich glowing CRT radial phosphor background (Image 2).
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.05, w * 0.5, h * 0.5, w * 0.68);
      bgGrad.addColorStop(0, bgCenter);
      bgGrad.addColorStop(1, bgEdge);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Etched internal oscilloscope graticule (10 cols x 6 rows centered).
      const cols = 10;
      const rows = 6;
      const stepX = w / cols;
      const stepY = h / rows;

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 0.9;
      for (let i = 1; i < cols; i++) {
        const gx = i * stepX;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let j = 1; j < rows; j++) {
        const gy = j * stepY;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Fine minor hash subdivisions along center X and center Y axes (matching Image 2).
      const midX = w / 2;
      const midY = h / 2;
      ctx.lineWidth = 0.85;
      const subX = stepX / 5;
      for (let x = 0; x <= w; x += subX) {
        ctx.beginPath();
        ctx.moveTo(x, midY - 3);
        ctx.lineTo(x, midY + 3);
        ctx.stroke();
      }
      const subY = stepY / 5;
      for (let y = 0; y <= h; y += subY) {
        ctx.beginPath();
        ctx.moveTo(midX - 3, y);
        ctx.lineTo(midX + 3, y);
        ctx.stroke();
      }

      const { hr, thrust, airborne } = ecgRef.current;
      const beatsPerSec = hr / 60;
      const secSpan = 2.6;
      const tNow = nowMs / 1000;

      const ecgMid = h * 0.48;
      const ecgAmp = h * 0.34;
      const pts: Array<{ x: number; y: number }> = [];

      for (let x = 0; x <= w; x += 2) {
        const sampleTime = tNow - ((w - x) / w) * secSpan;
        const beatPhase = ((sampleTime * beatsPerSec) % 1 + 1) % 1;
        const y = ecgMid - ecgSample(beatPhase) * ecgAmp;
        pts.push({ x, y });
      }

      // Pass 1: Lush outer phosphor bloom.
      ctx.save();
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.24;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // Pass 2: Medium mint glow.
      ctx.lineWidth = 3.4;
      ctx.globalAlpha = 0.62;
      ctx.stroke();

      // Pass 3: Velocity-modulated white-hot phosphor core (thinner/dimmer on rapid R/S strokes).
      ctx.lineCap = 'round';
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        const slope = Math.abs(p1.y - p0.y);
        const fastSweep = slope > 5;
        ctx.strokeStyle = fastSweep ? glowColor : coreColor;
        ctx.lineWidth = fastSweep ? 1.15 : 2.1;
        ctx.globalAlpha = fastSweep ? 0.72 : 0.96;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();

      // Subtle secondary thrust harmonic trace along bottom channel.
      const thrustBase = h * 0.89;
      const thrustAmp = airborne ? 6 : 2;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const sampleTime = tNow - ((w - x) / w) * secSpan;
        const wave = Math.sin(sampleTime * 6.5) * 0.6 + Math.sin(sampleTime * 13.2) * 0.4;
        const y = thrustBase - (thrust / 100) * 10 - wave * thrustAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animId);
  }, []);

  const reserves = [
    { label: 'CARROT RESERVES', pct: isAirborne ? Math.round(96 - mission.routeProgress * 45) : 100 },
    { label: 'MAGIC OATS FUEL', pct: isAirborne ? Math.round(98 - mission.routeProgress * 38) : 100 },
    { label: 'HOT COCOA THERMOS', pct: isAirborne ? Math.round(92 - mission.routeProgress * 32) : 100 },
    {
      label: 'STARDUST LIFT RESERVE',
      pct: isAirborne ? Math.round(99 - mission.routeProgress * 22) : 100,
    },
  ];

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Left (Cols 1-6, Rows 1-12): 9-Reindeer Formation Matrix */}
      <ConsolePanel
        title="9-REINDEER FORMATION BIOMETRIC MATRIX"
        subtitle={
          isAirborne
            ? 'ACTIVE AEROBATIC HARNESS TELEMETRY • CLICK CARD TO INSPECT'
            : 'PRE-FLIGHT STABLE RESTING BASELINE • CLICK CARD TO INSPECT'
        }
        lampColor={isAirborne ? 'green' : 'amber'}
        className="col-span-12 lg:col-span-6 row-span-12"
      >
        <div className="grid grid-cols-3 gap-2.5 flex-1 min-h-0">
          {liveStats.map((r) => {
            const active = r.id === focused.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setFocusedId(r.id)}
                className={`tactile-btn rounded-md p-2.5 flex flex-col justify-between text-left cursor-pointer ${
                  active ? 'bg-[var(--accent-soft)] border-[var(--accent)]' : 'bg-black/35'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <div className="font-display text-xs font-extrabold tracking-wider text-[var(--text-primary)] truncate">
                      {r.name}
                    </div>
                    <div className="font-mono-tech text-[9px] text-[var(--text-muted)] truncate">
                      {r.position}
                    </div>
                  </div>
                  <JewelLamp
                    color={r.isBeaconLead ? 'red' : 'green'}
                    active
                    pulse={Boolean(r.isBeaconLead && isAirborne)}
                    size="sm"
                  />
                </div>

                <div className="space-y-1 my-1">
                  <div className="flex justify-between font-mono-tech text-[11px]">
                    <span className="text-[var(--text-muted)]">HR</span>
                    <span className="phosphor-text font-bold">{r.hr} BPM</span>
                  </div>
                  <div className="flex justify-between font-mono-tech text-[11px]">
                    <span className="text-[var(--text-muted)]">TEMP</span>
                    <span className="text-[var(--text-primary)]">{r.coreTempF}°F</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-mono-tech text-[9px] text-[var(--text-muted)] mb-0.5">
                    <span>THRUST</span>
                    <span>{r.thrust}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/60 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${r.thrust}%`,
                        backgroundColor: r.isBeaconLead ? 'var(--alert)' : 'var(--phosphor)',
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </ConsolePanel>

      {/* Top Right (Cols 7-12, Rows 1-6): Vintage Phosphor CRT ECG & Thrust Oscilloscope */}
      <ConsolePanel
        title={`BIOMETRIC ECG & THRUST TRACE • ${focusedStats.name}`}
        subtitle={`${focusedStats.position} • ${isAirborne ? 'FLIGHT CADENCE' : 'RESTING CADENCE'}`}
        lampColor={focusedStats.isBeaconLead ? 'red' : 'green'}
        lampPulse
        className="col-span-12 lg:col-span-6 row-span-6"
        headerRight={
          <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px]">
            {focusedStats.hr} BPM • {focusedStats.stamina}% STAMINA
          </span>
        }
      >
        <CrtScreen className="flex-1">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </CrtScreen>
      </ConsolePanel>

      {/* Bottom Middle (Cols 7-9, Rows 7-12): Formation & Beacon Vitals */}
      <ConsolePanel
        title="FORMATION & BEACON VITALS"
        subtitle="LEAD NOSE & TEAM SYNC"
        lampColor="red"
        lampPulse={isAirborne}
        className="col-span-12 lg:col-span-3 row-span-6"
      >
        <div className="flex-1 min-h-0 grid grid-cols-2 items-center justify-items-center gap-2.5">
          <CircularGauge
            label="FORMATION HR"
            value={avgHr}
            min={40}
            max={180}
            unit="BPM"
            readout={`${avgHr} BPM`}
            redZoneStart={0.82}
            majorTicks={7}
            theme={settings.theme}
            className="w-full max-w-[175px] aspect-square"
          />
          <CircularGauge
            label="NOSE BEACON"
            value={rudolphLumens}
            min={0}
            max={100}
            unit="kLM"
            readout={`${rudolphLumens.toFixed(1)} kLM`}
            redZoneStart={0.88}
            majorTicks={5}
            needleColor="#ef4444"
            theme={settings.theme}
            className="w-full max-w-[175px] aspect-square"
          />
        </div>
      </ConsolePanel>

      {/* Bottom Right (Cols 10-12, Rows 7-12): Fuel & Nutrition Reserves + Surgeon Log */}
      <ConsolePanel
        title="FUEL & NUTRITION RESERVES"
        subtitle="FLIGHT SURGEON TELEMETRY"
        lampColor="amber"
        className="col-span-12 lg:col-span-3 row-span-6"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <div className="space-y-2">
            {reserves.map((res) => (
              <EdgewiseMeter
                key={res.label}
                label={res.label}
                value={res.pct}
                readout={`${res.pct}%`}
                tone={res.pct < 40 ? 'alert' : 'phosphor'}
              />
            ))}
          </div>

          <CrtScreen className="p-2 font-mono-tech text-[10px] leading-snug">
            <div className="text-[var(--accent)] font-bold">SURGEON LOG:</div>
            <div className="phosphor-text">
              {isAirborne
                ? 'ALL 9 REINDEER HARMONICS LOCKED. RUDOLPH BEACON PENETRATING CLOUD DECK.'
                : 'PRE-FLIGHT ELECTROLYTES & CARROTS ADMINISTERED. TEAM RESTING GREEN.'}
            </div>
          </CrtScreen>
        </div>
      </ConsolePanel>
    </div>
  );
}
