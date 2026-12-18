/**
 * Pure transparent circular radar sweep & ADS-B target overlay positioned across the
 * full dark circular aperture of `/textures/norad-station-04-plate.jpg` with screen
 * blending so the real printed 360-degree tick ring and chrome inner shadow stay crisp.
 */

import { useEffect, useRef } from 'react';
import type { FeedStatus } from '../../hooks/useFlights';
import type { RadarMinAltFt, RadarSweepRate } from '../../types/settings';
import type { AircraftContact, MissionState } from '../../types/telemetry';

interface PpiRadarOverlayProps {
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
  diameter: number;
}

const SWEEP_PERIOD_MS: Record<RadarSweepRate, number> = {
  slow: 6500,
  med: 3800,
  fast: 2000,
};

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

/**
 * Renders the 60 fps screen-blended green phosphor sweep and live ADS-B targets over the plate glass.
 */
export function PpiRadarOverlay({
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
  diameter,
}: PpiRadarOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
      const cssSize = diameter;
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

      // Clip cleanly to full circular radar aperture
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // Subtle green phosphor luminance wash (screen-blended so plate ticks & shadow show through)
      const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
      bgGrad.addColorStop(0, 'rgba(18, 72, 46, 0.36)');
      bgGrad.addColorStop(0.68, 'rgba(8, 36, 22, 0.22)');
      bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssSize, cssSize);

      // Concentric range rings & NM markers spanning the full radar radius
      const ringCount = 4;
      for (let i = 1; i <= ringCount; i++) {
        const r = (radius * i) / ringCount;
        ctx.strokeStyle = i === ringCount ? 'rgba(134, 239, 172, 0.36)' : 'rgba(74, 222, 128, 0.26)';
        ctx.lineWidth = i === ringCount ? 1.2 : 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        if (i < ringCount) {
          const nm = Math.round((s.radarRangeNm * i) / ringCount);
          ctx.font = '600 10px "Source Code Pro", monospace';
          ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
          ctx.textAlign = 'left';
          ctx.fillText(`${nm}`, cx + 4, cy - r + 11);
        }
      }

      // Crosshairs & 45-degree radial bearings
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.19)';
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

      // Rotating P7 phosphor sweep wedge
      const period = SWEEP_PERIOD_MS[s.sweepRate];
      const sweepDeg = ((ts % period) / period) * 360;
      const trailSteps = 22;
      const arcSpan = 54;
      for (let i = 0; i < trailSteps; i++) {
        const a0 = ((sweepDeg - (i + 1) * (arcSpan / trailSteps) - 90) * Math.PI) / 180;
        const a1 = ((sweepDeg - i * (arcSpan / trailSteps) - 90) * Math.PI) / 180;
        const alpha = (1 - i / trailSteps) * 0.3 * s.radarGain;
        ctx.fillStyle = `rgba(74, 222, 128, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      const leadRad = ((sweepDeg - 90) * Math.PI) / 180;
      ctx.strokeStyle = `rgba(209, 250, 229, ${Math.min(0.98, 0.82 * s.radarGain)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(leadRad) * radius, cy + Math.sin(leadRad) * radius);
      ctx.stroke();

      // Home reticle
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.stroke();

      // Live ADS-B contacts filtered by MIN ALT knob
      const visibleAircraft = s.aircraft.filter(
        (a) => s.minAltFt === 0 || (a.altitudeFt ?? 0) >= s.minAltFt,
      );

      for (const plane of visibleAircraft) {
        if (plane.distanceNm > s.radarRangeNm) continue;
        const pt = polarToScreen(plane.distanceNm, plane.bearingDeg, s.radarRangeNm, cx, cy, radius - 6);
        const isSelected = plane.hex === s.selectedHex;

        const deltaDeg = (sweepDeg - plane.bearingDeg + 360) % 360;
        const persistence = Math.max(0.36, 1 - deltaDeg / 360);
        const glowAlpha = Math.min(1, persistence * s.radarGain);

        if (plane.trackDeg !== null) {
          const vRad = (plane.trackDeg * Math.PI) / 180;
          ctx.strokeStyle = isSelected
            ? 'rgba(255, 196, 92, 0.95)'
            : `rgba(134, 239, 172, ${(0.62 * glowAlpha).toFixed(2)})`;
          ctx.lineWidth = isSelected ? 1.6 : 1.1;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x + Math.sin(vRad) * 14, pt.y - Math.cos(vRad) * 14);
          ctx.stroke();
        }

        ctx.fillStyle = isSelected
          ? 'rgba(255, 176, 66, 0.42)'
          : `rgba(74, 222, 128, ${(0.34 * glowAlpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSelected ? 10 : 6.8 * s.radarGain, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isSelected
          ? '#ffd18a'
          : `rgba(225, 255, 236, ${Math.min(1, 0.96 * glowAlpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSelected ? 4 : 2.9, 0, Math.PI * 2);
        ctx.fill();

        if (isSelected) {
          ctx.strokeStyle = '#ff9c33';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (isSelected || visibleAircraft.length <= 16) {
          ctx.font = '700 9.5px "Source Code Pro", monospace';
          ctx.fillStyle = isSelected
            ? '#ffd9a0'
            : `rgba(187, 247, 208, ${(0.86 * glowAlpha).toFixed(2)})`;
          ctx.textAlign = 'left';
          ctx.fillText(plane.callsign || plane.hex.toUpperCase(), pt.x + 8, pt.y + 3);
        }
      }

      // Pre-Christmas Eve strict rule: ONLY draw SLEIGH-01 when airborne & inside range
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
        const pulse = 0.72 + 0.28 * Math.sin(ts / 240);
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
  }, [diameter]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * diameter;
    const clickY = ((e.clientY - rect.top) / rect.height) * diameter;
    const cx = diameter / 2;
    const cy = diameter / 2;
    const radius = diameter / 2 - 4;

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
      className="crt-screen relative w-full h-full rounded-full overflow-hidden"
      style={{ mixBlendMode: 'screen' }}
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        style={{ width: diameter, height: diameter }}
        className="block cursor-crosshair"
      />

      {flightStatus === 'error' && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-red-950/85 border border-red-400/50 font-mono-tech text-[10px] text-red-200 whitespace-nowrap">
          ADS-B LINK OFFLINE{flightError ? `: ${flightError}` : ''}
        </div>
      )}
    </div>
  );
}
