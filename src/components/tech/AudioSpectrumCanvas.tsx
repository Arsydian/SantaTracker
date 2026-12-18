/**
 * 60 fps cyan-to-violet audio spectrum visualizer canvas with glowing spline envelope
 * for the Tech Telemetry theme's right-column music analyzer panel.
 */

import { useEffect, useRef } from 'react';

interface AudioSpectrumCanvasProps {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
}

const BAR_COUNT = 36;
const FREQ_LABELS = ['20Hz', '120Hz', '500Hz', '2kHz', '10kHz', '20kHz'];

/**
 * Renders an animated 36-bar frequency equalizer reacting smoothly to playback state.
 */
export function AudioSpectrumCanvas({
  isPlaying,
  isMuted,
  volume,
}: AudioSpectrumCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ isPlaying, isMuted, volume });
  stateRef.current = { isPlaying, isMuted, volume };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const heights = new Float32Array(BAR_COUNT).fill(0.08);
    let rafId = 0;

    const render = (ts: number) => {
      const s = stateRef.current;
      const w = Math.max(200, Math.round(canvas.clientWidth));
      const h = Math.max(100, Math.round(canvas.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const t = ts / 1000;
      const active = s.isPlaying && !s.isMuted && s.volume > 0;
      const amp = active ? Math.max(0.28, s.volume / 100) : 0.14;
      const plotBottom = h - 22;
      const plotTop = 10;
      const plotH = plotBottom - plotTop;

      // Subtle horizontal guide lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        const y = plotTop + (plotH * i) / 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const gap = 3;
      const barW = (w - gap * (BAR_COUNT - 1)) / BAR_COUNT;
      const peaks: Array<{ x: number; y: number }> = [];

      for (let i = 0; i < BAR_COUNT; i++) {
        const u = i / (BAR_COUNT - 1);
        const envelope = Math.sin(u * Math.PI) * 0.65 + 0.35;
        const target = active
          ? Math.max(
              0.08,
              Math.min(
                0.96,
                (Math.abs(Math.sin(t * 4.2 + i * 0.45)) * 0.55 +
                  Math.abs(Math.cos(t * 7.1 - i * 0.72)) * 0.45) *
                  envelope *
                  amp,
              ),
            )
          : (0.09 + 0.08 * Math.sin(t * 1.4 + i * 0.42) * envelope) * (0.85 + amp);

        heights[i] += (target - heights[i]) * 0.18;

        const bh = Math.max(4, heights[i] * plotH);
        const x = i * (barW + gap);
        const y = plotBottom - bh;

        const barGrad = ctx.createLinearGradient(0, y, 0, plotBottom);
        if (u < 0.5) {
          barGrad.addColorStop(0, '#38bdf8');
          barGrad.addColorStop(1, 'rgba(56, 189, 248, 0.18)');
        } else {
          barGrad.addColorStop(0, '#a855f7');
          barGrad.addColorStop(0.55, '#6366f1');
          barGrad.addColorStop(1, 'rgba(99, 102, 241, 0.18)');
        }

        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, bh, [3, 3, 0, 0]);
        ctx.fill();

        peaks.push({ x: x + barW / 2, y: y - 4 });
      }

      // Glowing smooth spline curve hovering above bar peaks
      if (peaks.length > 2) {
        const strokeGrad = ctx.createLinearGradient(0, 0, w, 0);
        strokeGrad.addColorStop(0, '#38bdf8');
        strokeGrad.addColorStop(0.5, '#34d399');
        strokeGrad.addColorStop(1, '#c084fc');

        ctx.beginPath();
        ctx.moveTo(peaks[0].x, peaks[0].y);
        for (let i = 1; i < peaks.length - 1; i++) {
          const mx = (peaks[i].x + peaks[i + 1].x) / 2;
          const my = (peaks[i].y + peaks[i + 1].y) / 2;
          ctx.quadraticCurveTo(peaks[i].x, peaks[i].y, mx, my);
        }
        ctx.lineTo(peaks[peaks.length - 1].x, peaks[peaks.length - 1].y);
        ctx.strokeStyle = strokeGrad;
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(56, 189, 248, 0.65)';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Frequency tick labels
      ctx.font = '600 10px "JetBrains Mono", "Source Code Pro", monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
      FREQ_LABELS.forEach((label, idx) => {
        const u = idx / (FREQ_LABELS.length - 1);
        ctx.textAlign = idx === 0 ? 'left' : idx === FREQ_LABELS.length - 1 ? 'right' : 'center';
        ctx.fillText(label, u * w, h - 5);
      });

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
}
