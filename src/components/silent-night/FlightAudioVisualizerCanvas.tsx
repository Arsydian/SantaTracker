/**
 * Combined 60 fps Flight Profile spline (left half) and mirrored cyan-to-red Audio Waveform
 * visualizer (right half) for the Arsydian Silent Night console. Sizes strictly from
 * `clientWidth`/`clientHeight` so the outer `contain` CSS scale never distorts axis labels.
 */

import { useEffect, useRef } from 'react';

interface FlightAudioVisualizerCanvasProps {
  now: Date;
  progressPct: number;
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
}

const WAVE_BARS = 32;

function formatHourTick(base: Date, offsetHours: number): string {
  const dt = new Date(base.getTime() + offsetHours * 3_600_000);
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(Math.floor(dt.getUTCMinutes() / 15) * 15).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Renders the dual-mode glowing cyan flight profile spline and cyan-to-red audio waveform.
 */
export function FlightAudioVisualizerCanvas({
  now,
  progressPct,
  isPlaying,
  isMuted,
  volume,
}: FlightAudioVisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ now, progressPct, isPlaying, isMuted, volume });
  stateRef.current = { now, progressPct, isPlaying, isMuted, volume };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bars = new Float32Array(WAVE_BARS).fill(0.18);
    let rafId = 0;

    const render = (ts: number) => {
      const s = stateRef.current;
      const w = Math.max(240, Math.round(canvas.clientWidth));
      const h = Math.max(120, Math.round(canvas.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const padLeft = 10;
      const padRight = 10;
      const padTop = 14;
      const padBottom = 26;
      const plotW = w - padLeft - padRight;
      const plotH = h - padTop - padBottom;
      const midY = padTop + plotH * 0.54;
      const t = ts / 1000;

      // Subtle telemetry grid
      ctx.strokeStyle = 'rgba(148, 178, 210, 0.14)';
      ctx.lineWidth = 1;
      for (let r = 0; r <= 4; r += 1) {
        const y = padTop + (plotH * r) / 4;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(w - padRight, y);
        ctx.stroke();
      }
      for (let c = 0; c <= 6; c += 1) {
        const x = padLeft + (plotW * c) / 6;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, h - padBottom);
        ctx.stroke();
      }

      // ---- LEFT HALF: Smooth glowing cyan flight altitude profile ----
      const splineEndX = padLeft + plotW * 0.5;
      const splineW = splineEndX - padLeft;
      const lift = Math.min(1, 0.55 + s.progressPct / 200);
      const pts = [
        { x: padLeft, y: padTop + plotH * 0.84 },
        { x: padLeft + splineW * 0.25, y: padTop + plotH * 0.68 },
        { x: padLeft + splineW * 0.48, y: padTop + plotH * (0.48 - 0.12 * lift) },
        { x: padLeft + splineW * 0.72, y: padTop + plotH * (0.28 + 0.04 * Math.sin(t * 0.9)) },
        { x: splineEndX, y: padTop + plotH * (0.24 + 0.03 * Math.cos(t * 0.8)) },
      ];

      // Gradient fill under spline
      const fillGrad = ctx.createLinearGradient(0, padTop, 0, h - padBottom);
      fillGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      fillGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.beginPath();
      ctx.moveTo(pts[0].x, h - padBottom);
      ctx.lineTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) {
        const xc = (pts[i - 1].x + pts[i].x) / 2;
        const yc = (pts[i - 1].y + pts[i].y) / 2;
        ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.lineTo(pts[pts.length - 1].x, h - padBottom);
      ctx.closePath();
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Glowing stroke spline
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) {
        const xc = (pts[i - 1].x + pts[i].x) / 2;
        const yc = (pts[i - 1].y + pts[i].y) / 2;
        ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, xc, yc);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Glowing circular nodes on spline
      for (const node of [pts[1], pts[3], pts[4]]) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#e0f2fe';
        ctx.shadowColor = 'rgba(103, 232, 249, 0.95)';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // ---- RIGHT HALF: Mirrored cyan-to-red audio waveform ----
      const waveStartX = padLeft + plotW * 0.53;
      const waveW = w - padRight - waveStartX;
      const gap = 3;
      const barW = Math.max(2, (waveW - gap * (WAVE_BARS - 1)) / WAVE_BARS);
      const active = s.isPlaying && !s.isMuted && s.volume > 0;
      const amp = active ? Math.max(0.32, s.volume / 100) : 0.22;

      // Center axis rule
      ctx.strokeStyle = 'rgba(186, 220, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(waveStartX, midY);
      ctx.lineTo(waveStartX + waveW, midY);
      ctx.stroke();

      for (let i = 0; i < WAVE_BARS; i += 1) {
        const u = i / (WAVE_BARS - 1);
        const env = Math.sin(u * Math.PI) * 0.72 + 0.28;
        const target = active
          ? Math.max(
              0.08,
              Math.min(
                0.96,
                (Math.abs(Math.sin(t * 4.8 + i * 0.55)) * 0.55 +
                  Math.abs(Math.cos(t * 8.2 - i * 0.8)) * 0.45) *
                  env *
                  amp,
              ),
            )
          : (0.14 + 0.28 * Math.abs(Math.sin(t * 1.6 + i * 0.65))) * env * (0.85 + amp * 0.5);

        bars[i] += (target - bars[i]) * 0.2;
        const halfH = Math.max(3, bars[i] * (plotH * 0.42));
        const x = waveStartX + i * (barW + gap);

        // Interpolate smoothly from cyan (#38bdf8) -> soft slate/violet -> crimson (#ef4444)
        const r = Math.round(56 + (239 - 56) * u);
        const g = Math.round(189 + (68 - 189) * u);
        const b = Math.round(248 + (68 - 248) * u);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.5)`;
        ctx.shadowBlur = active ? 8 : 4;
        ctx.beginPath();
        ctx.roundRect(x, midY - halfH, barW, halfH * 2, 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // 6 evenly spaced bottom time axis labels
      ctx.font = '600 10.5px "JetBrains Mono", "Source Code Pro", monospace';
      ctx.fillStyle = 'rgba(186, 206, 228, 0.78)';
      for (let i = 0; i < 6; i += 1) {
        const u = i / 5;
        const label = formatHourTick(s.now, i - 3);
        ctx.textAlign = i === 0 ? 'left' : i === 5 ? 'right' : 'center';
        ctx.fillText(label, padLeft + u * plotW, h - 8);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
