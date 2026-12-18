/**
 * Oversized round NORAD-66 P7 phosphor PPI radar scope centered on the user's location.
 * Renders real live ADS-B traffic, animated radar sweep, azimuth chrome ring,
 * click-to-select contact reticle, and pre-Christmas Eve Sleigh isolation.
 */

import { useEffect, useRef } from 'react';
import type { FeedStatus } from '../../hooks/useFlights';
import type { RadarMinAltFt, RadarSweepRate } from '../../types/settings';
import type { AircraftContact, MissionState } from '../../types/telemetry';

function polarToScreen(
  distanceNm: number,
  bearingDeg: number,
  rangeNm: number,
  cx: number,
  cy: number,
  radius: number,
): { x: number; y: number } {
  const ratio = rangeNm > 0 ? distanceNm / rangeNm : 0;
  const rad = (bearingDeg * Math.PI) / 180;
  return {
    x: cx + Math.sin(rad) * ratio * radius,
    y: cy - Math.cos(rad) * ratio * radius,
  };
}

interface PpiRadarScopeProps {
  aircraft: AircraftContact[];
  selectedHex: string | null;
  onSelectHex: (hex: string | null) => void;
  radarRangeNm: number;
  radarGain: number;
  sweepRate: RadarSweepRate;
  minAltFt: RadarMinAltFt;
  mission: MissionState;
  flightStatus: FeedStatus;
  flightError: string | null;
  size?: number;
}

const SWEEP_PERIOD_MS: Record<RadarSweepRate, number> = {
  slow: 6500,
  med: 3800,
  fast: 2000,
};

const DEGREE_LABELS = Array.from({ length: 36 }, (_, i) => i * 10);

/**
 * Renders the giant left-bay brushed-chrome PPI radar CRT with real-time ADS-B targets.
 */
export function PpiRadarScope({
  aircraft,
  selectedHex,
  onSelectHex,
  radarRangeNm,
  radarGain,
  sweepRate,
  minAltFt,
  mission,
  flightStatus,
  flightError,
  size = 508,
}: PpiRadarScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const crtDiameter = size - 56;

  // Keep latest props in a ref so the 60 fps canvas loop never tears down on data updates.
  const stateRef = useRef({
    aircraft,
    selectedHex,
    radarRangeNm,
    radarGain,
    sweepRate,
    minAltFt,
    mission,
  });
  stateRef.current = {
    aircraft,
    selectedHex,
    radarRangeNm,
    radarGain,
    sweepRate,
    minAltFt,
    mission,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (ts: number) => {
      const s = stateRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssSize = crtDiameter;
      const targetPx = Math.round(cssSize * dpr);

      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const cx = cssSize / 2;
      const cy = cssSize / 2;
      const radius = cssSize / 2 - 4;

      ctx.clearRect(0, 0, cssSize, cssSize);

      // Deep P7 emerald phosphor tube background
      const bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius);
      bgGrad.addColorStop(0, '#0f2f21');
      bgGrad.addColorStop(0.55, '#071b13');
      bgGrad.addColorStop(1, '#030d09');
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Concentric range rings + subtle NM markers
      const ringCount = 4;
      for (let i = 1; i <= ringCount; i++) {
        const r = (radius * i) / ringCount;
        ctx.strokeStyle = i === ringCount ? 'rgba(134, 239, 172, 0.42)' : 'rgba(74, 222, 128, 0.24)';
        ctx.lineWidth = i === ringCount ? 1.4 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        if (i < ringCount) {
          const nm = Math.round((s.radarRangeNm * i) / ringCount);
          ctx.font = '600 10px "Source Code Pro", monospace';
          ctx.fillStyle = 'rgba(134, 239, 172, 0.52)';
          ctx.textAlign = 'left';
          ctx.fillText(`${nm}`, cx + 4, cy - r + 11);
        }
      }

      // Crosshairs & 45-degree radial sectors
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.16)';
      ctx.lineWidth = 1;
      for (let deg = 0; deg < 180; deg += 45) {
        const rad = (deg * Math.PI) / 180;
        const dx = Math.sin(rad) * radius;
        const dy = -Math.cos(rad) * radius;
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
      }

      // Rotating sweep wedge
      const period = SWEEP_PERIOD_MS[s.sweepRate];
      const sweepDeg = ((ts % period) / period) * 360;
      const trailSteps = 22;
      const arcSpan = 52;
      for (let i = 0; i < trailSteps; i++) {
        const a0 = ((sweepDeg - (i + 1) * (arcSpan / trailSteps) - 90) * Math.PI) / 180;
        const a1 = ((sweepDeg - i * (arcSpan / trailSteps) - 90) * Math.PI) / 180;
        const alpha = (1 - i / trailSteps) * 0.24 * s.radarGain;
        ctx.fillStyle = `rgba(74, 222, 128, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      const leadRad = ((sweepDeg - 90) * Math.PI) / 180;
      ctx.strokeStyle = `rgba(187, 247, 208, ${Math.min(0.95, 0.72 * s.radarGain)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(leadRad) * radius, cy + Math.sin(leadRad) * radius);
      ctx.stroke();

      // Home center reticle
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.stroke();

      // Live ADS-B targets (filtered by altitude selector)
      const visibleAircraft = s.aircraft.filter(
        (a) => s.minAltFt === 0 || (a.altitudeFt ?? 0) >= s.minAltFt,
      );

      for (const plane of visibleAircraft) {
        if (plane.distanceNm > s.radarRangeNm) continue;
        const pt = polarToScreen(plane.distanceNm, plane.bearingDeg, s.radarRangeNm, cx, cy, radius - 6);
        const isSelected = plane.hex === s.selectedHex;

        // Modulate persistence by angular distance behind the radar sweep
        const deltaDeg = (sweepDeg - plane.bearingDeg + 360) % 360;
        const persistence = Math.max(0.32, 1 - deltaDeg / 360);
        const glowAlpha = Math.min(1, persistence * s.radarGain);

        if (plane.trackDeg !== null) {
          const vRad = (plane.trackDeg * Math.PI) / 180;
          ctx.strokeStyle = isSelected
            ? 'rgba(255, 196, 92, 0.9)'
            : `rgba(134, 239, 172, ${(0.55 * glowAlpha).toFixed(2)})`;
          ctx.lineWidth = isSelected ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x + Math.sin(vRad) * 14, pt.y - Math.cos(vRad) * 14);
          ctx.stroke();
        }

        // Glow halo
        ctx.fillStyle = isSelected
          ? 'rgba(255, 176, 66, 0.35)'
          : `rgba(74, 222, 128, ${(0.28 * glowAlpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSelected ? 10 : 6.5 * s.radarGain, 0, Math.PI * 2);
        ctx.fill();

        // Blip dot
        ctx.fillStyle = isSelected
          ? '#ffd18a'
          : `rgba(215, 255, 228, ${Math.min(1, 0.92 * glowAlpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSelected ? 4 : 2.8, 0, Math.PI * 2);
        ctx.fill();

        if (isSelected) {
          ctx.strokeStyle = '#ff9c33';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Callsign micro-label for selected contact and close/high-contrast contacts
        if (isSelected || visibleAircraft.length <= 16) {
          ctx.font = '700 9.5px "Source Code Pro", monospace';
          ctx.fillStyle = isSelected
            ? '#ffd9a0'
            : `rgba(187, 247, 208, ${(0.76 * glowAlpha).toFixed(2)})`;
          ctx.textAlign = 'left';
          ctx.fillText(plane.callsign || plane.hex.toUpperCase(), pt.x + 8, pt.y + 3);
        }
      }

      // Pre-Christmas Eve rule: ONLY draw SLEIGH-01 on the PPI radar when airborne & in range
      if (
        s.mission.phase === 'airborne' &&
        s.mission.sleigh.distanceToUserNm <= s.radarRangeNm
      ) {
        const sp = polarToScreen(
          s.mission.sleigh.distanceToUserNm,
          s.mission.sleigh.bearingFromUserDeg,
          s.radarRangeNm,
          cx,
          cy,
          radius - 6,
        );
        const pulse = 0.7 + 0.3 * Math.sin(ts / 240);
        ctx.strokeStyle = `rgba(248, 113, 113, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 13, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - 6);
        ctx.lineTo(sp.x + 6, sp.y);
        ctx.lineTo(sp.x, sp.y + 6);
        ctx.lineTo(sp.x - 6, sp.y);
        ctx.closePath();
        ctx.fill();

        ctx.font = '800 10px "Archivo", sans-serif';
        ctx.fillStyle = '#fecaca';
        ctx.textAlign = 'left';
        ctx.fillText('SLEIGH-01', sp.x + 11, sp.y + 3);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [crtDiameter]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * crtDiameter;
    const clickY = ((e.clientY - rect.top) / rect.height) * crtDiameter;
    const cx = crtDiameter / 2;
    const cy = crtDiameter / 2;
    const radius = crtDiameter / 2 - 4;

    const visibleAircraft = aircraft.filter(
      (a) => minAltFt === 0 || (a.altitudeFt ?? 0) >= minAltFt,
    );

    let closestHex: string | null = null;
    let closestDist = 24;
    for (const plane of visibleAircraft) {
      if (plane.distanceNm > radarRangeNm) continue;
      const pt = polarToScreen(plane.distanceNm, plane.bearingDeg, radarRangeNm, cx, cy, radius - 6);
      const d = Math.hypot(pt.x - clickX, pt.y - clickY);
      if (d < closestDist) {
        closestDist = d;
        closestHex = plane.hex;
      }
    }

    onSelectHex(closestHex);
  };

  return (
    <div
      className="relative rounded-full flex items-center justify-center select-none"
      style={{
        width: size,
        height: size,
        background: 'linear-gradient(145deg, #d7dcd9 0%, #8a928e 46%, #59605c 100%)',
        boxShadow:
          'inset 0 2px 3px rgba(255,255,255,0.65), inset 0 -4px 8px rgba(0,0,0,0.5), 0 12px 28px rgba(0,0,0,0.52)',
      }}
    >
      {/* Inner matte dark bezel ring with engraved 0..350 degree markings */}
      <svg
        viewBox="0 0 500 500"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <circle cx="250" cy="250" r="241" fill="#171f1b" stroke="#0b0f0d" strokeWidth="2" />
        <circle cx="250" cy="250" r="222" fill="none" stroke="rgba(134, 239, 172, 0.25)" strokeWidth="1" />
        {DEGREE_LABELS.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const isCardinal = deg % 30 === 0;
          const p1 = { x: 250 + 221 * Math.sin(rad), y: 250 - 221 * Math.cos(rad) };
          const p2 = {
            x: 250 + (isCardinal ? 228 : 225) * Math.sin(rad),
            y: 250 - (isCardinal ? 228 : 225) * Math.cos(rad),
          };
          const pTxt = { x: 250 + 234 * Math.sin(rad), y: 250 - 234 * Math.cos(rad) };
          return (
            <g key={deg}>
              <line
                x1={p1.x.toFixed(1)}
                y1={p1.y.toFixed(1)}
                x2={p2.x.toFixed(1)}
                y2={p2.y.toFixed(1)}
                stroke="rgba(187, 247, 208, 0.65)"
                strokeWidth={isCardinal ? '1.3' : '0.8'}
              />
              <text
                x={pTxt.x.toFixed(1)}
                y={pTxt.y.toFixed(1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="rgba(209, 250, 229, 0.8)"
                fontSize="8.2"
                fontFamily="Source Code Pro, monospace"
                fontWeight="700"
                transform={`rotate(${deg} ${pTxt.x.toFixed(1)} ${pTxt.y.toFixed(1)})`}
              >
                {deg}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Live interactive CRT canvas + scanline/glare patina */}
      <div
        className="crt-screen relative rounded-full overflow-hidden border border-[#2c3b33]"
        style={{
          width: crtDiameter,
          height: crtDiameter,
          boxShadow: 'inset 0 8px 24px rgba(0,0,0,0.9)',
        }}
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          style={{ width: crtDiameter, height: crtDiameter }}
          className="block cursor-crosshair"
        />

        {flightStatus === 'error' && (
          <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-red-950/85 border border-red-400/50 font-mono-tech text-[10px] text-red-200 whitespace-nowrap">
            ADS-B LINK OFFLINE{flightError ? `: ${flightError}` : ''}
          </div>
        )}
      </div>
    </div>
  );
}
