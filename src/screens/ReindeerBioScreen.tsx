/**
 * Screen 04: NORAD-66 Reindeer Health & Biometric Status Monitor.
 * Displays the clickable 9-reindeer formation matrix, a real-time scrolling Canvas
 * ECG & Thrust oscilloscope, analog beacon/heart-rate meters, fuel/nutrition reserves,
 * and Flight Surgeon log.
 */

import { useEffect, useRef, useState } from 'react';
import { AnalogMeter } from '../components/hardware/AnalogMeter';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { JewelLamp } from '../components/hardware/JewelLamp';
import { REINDEER_FORMATION } from '../data/reindeer';
import type { AppSettings } from '../types/settings';
import type { MissionState } from '../types/telemetry';

interface ReindeerBioScreenProps {
  mission: MissionState;
  settings: AppSettings;
}

/**
 * Generates an idealized P-QRS-T cardiac waveform sample for a phase [0..1) in one beat.
 */
function ecgSample(beatPhase: number): number {
  if (beatPhase > 0.1 && beatPhase < 0.18) {
    return 0.18 * Math.sin(((beatPhase - 0.1) / 0.08) * Math.PI); // P wave
  }
  if (beatPhase >= 0.24 && beatPhase < 0.27) {
    return -0.22 * ((beatPhase - 0.24) / 0.03); // Q dip
  }
  if (beatPhase >= 0.27 && beatPhase < 0.31) {
    return 1.0 - Math.abs(beatPhase - 0.29) * 55; // R spike
  }
  if (beatPhase >= 0.31 && beatPhase < 0.35) {
    return -0.32 * (1 - (beatPhase - 0.31) / 0.04); // S dip
  }
  if (beatPhase >= 0.45 && beatPhase < 0.6) {
    return 0.26 * Math.sin(((beatPhase - 0.45) / 0.15) * Math.PI); // T wave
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
    const thrust = isAirborne ? Math.min(100, r.baseThrustPct + (tick % 3 === i % 3 ? 1 : 0)) : 12;
    const stamina = isAirborne ? Math.max(76, Math.round(99 - mission.routeProgress * 18 - (i % 3))) : 100;
    return { ...r, hr, thrust, stamina };
  });

  const focusedStats = liveStats.find((r) => r.id === focused.id) ?? liveStats[0];
  const avgHr = Math.round(liveStats.reduce((sum, r) => sum + r.hr, 0) / liveStats.length);
  const rudolphLumens = isAirborne ? 94500 : 12400;

  const ecgRef = useRef({ hr: focusedStats.hr, thrust: focusedStats.thrust, airborne: isAirborne });
  ecgRef.current = { hr: focusedStats.hr, thrust: focusedStats.thrust, airborne: isAirborne };

  // Live scrolling Canvas ECG + Thrust Trace oscilloscope.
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
      const bg = styles.getPropertyValue('--crt-bg').trim() || '#0c1714';
      const phosphor = styles.getPropertyValue('--phosphor').trim() || '#4ade80';
      const accent = styles.getPropertyValue('--accent').trim() || '#f59e0b';
      const grid = styles.getPropertyValue('--radar-grid').trim() || 'rgba(74,222,128,0.2)';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Oscilloscope graticule.
      ctx.strokeStyle = grid;
      ctx.lineWidth = 0.8;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const { hr, thrust, airborne } = ecgRef.current;
      const beatsPerSec = hr / 60;
      const secSpan = 3.2;
      const tNow = nowMs / 1000;

      // Primary ECG trace.
      const ecgMid = h * 0.44;
      const ecgAmp = h * 0.28;
      ctx.strokeStyle = phosphor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const sampleTime = tNow - ((w - x) / w) * secSpan;
        const beatPhase = ((sampleTime * beatsPerSec) % 1 + 1) % 1;
        const y = ecgMid - ecgSample(beatPhase) * ecgAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Secondary aerodynamic thrust trace.
      const thrustBase = h * 0.82;
      const thrustAmp = airborne ? 10 : 3;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const sampleTime = tNow - ((w - x) / w) * secSpan;
        const wave =
          Math.sin(sampleTime * 6.5) * 0.6 + Math.sin(sampleTime * 13.2) * 0.4;
        const y = thrustBase - (thrust / 100) * 14 - wave * thrustAmp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animId);
  }, []);

  const reserves = [
    { label: 'CARROT RESERVES', pct: isAirborne ? Math.round(96 - mission.routeProgress * 45) : 100 },
    { label: 'MAGIC OATS FUEL', pct: isAirborne ? Math.round(98 - mission.routeProgress * 38) : 100 },
    { label: 'HOT COCOA THERMOS', pct: isAirborne ? Math.round(92 - mission.routeProgress * 32) : 100 },
    { label: 'STARDUST LIFT RESERVE', pct: isAirborne ? Math.round(99 - mission.routeProgress * 22) : 100 },
  ];

  return (
    <div className="animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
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
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                    : 'bg-black/35'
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

      {/* Top Right (Cols 7-12, Rows 1-6): Live ECG & Thrust Oscilloscope */}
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
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
          <AnalogMeter
            label="FORMATION AVG HR"
            value={avgHr}
            min={40}
            max={175}
            unit="BPM"
            readout={`${avgHr} BPM`}
            redZoneStart={0.82}
            compact
          />
          <AnalogMeter
            label="RUDOLPH BEACON"
            value={rudolphLumens / 1000}
            min={0}
            max={100}
            unit="kLM"
            readout={`${(rudolphLumens / 1000).toFixed(1)} kLM`}
            redZoneStart={0.88}
            compact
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
              <div key={res.label}>
                <div className="flex justify-between font-mono-tech text-[10px] mb-0.5">
                  <span className="text-[var(--text-muted)]">{res.label}</span>
                  <span className="phosphor-text font-semibold">{res.pct}%</span>
                </div>
                <div className="h-2 rounded bg-black/55 border border-white/10 overflow-hidden">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${res.pct}%`,
                      background: 'linear-gradient(90deg, var(--phosphor), var(--accent))',
                    }}
                  />
                </div>
              </div>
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
