/**
 * Small square curved green P7 CRT oscilloscope for live audio carrier modulation
 * inside the NORAD-66 lower-right telemetry rack.
 */

import { useEffect, useRef } from 'react';

interface WaveformScopeProps {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
}

/**
 * Renders the recessed green phosphor audio waveform oscilloscope.
 */
export function WaveformScope({ isPlaying, isMuted, volume }: WaveformScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ isPlaying, isMuted, volume });
  stateRef.current = { isPlaying, isMuted, volume };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (ts: number) => {
      const s = stateRef.current;
      const w = 156;
      const h = 138;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Emerald CRT phosphor background
      const bg = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w * 0.65);
      bg.addColorStop(0, '#184b36');
      bg.addColorStop(1, '#071c13');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Etched 8x8 graticule lines
      ctx.strokeStyle = 'rgba(4, 18, 12, 0.52)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        const x = (w * i) / 8;
        const y = (h * i) / 8;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Carrier waveform trace
      const t = ts / 1000;
      const active = s.isPlaying && !s.isMuted && s.volume > 0;
      const ampScale = active ? Math.max(0.25, s.volume / 100) : 0.04;

      const drawTrace = (glow: boolean) => {
        ctx.beginPath();
        for (let px = 0; px <= w; px += 2) {
          const u = px / w;
          const env = Math.sin(u * Math.PI);
          const wave =
            Math.sin(u * 26 - t * 9) * 0.48 +
            Math.sin(u * 58 + t * 14) * 0.34 +
            Math.cos(u * 13 - t * 4.5) * 0.25;
          const py = h / 2 + wave * env * 48 * ampScale;
          if (px === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        if (glow) {
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
          ctx.lineWidth = 4.5;
        } else {
          ctx.strokeStyle = '#ecfdf5';
          ctx.lineWidth = 1.6;
        }
        ctx.stroke();
      };

      drawTrace(true);
      drawTrace(false);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className="relative rounded-[14px] p-[9px] border border-[#2a312d] select-none"
      style={{
        width: 180,
        height: 162,
        background: 'linear-gradient(145deg, #4b524e 0%, #242926 55%, #121514 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.28), 0 6px 14px rgba(0,0,0,0.48)',
      }}
    >
      <div
        className="crt-screen relative w-full h-full rounded-[9px] overflow-hidden border-2 border-[#0b0e0c]"
        style={{ boxShadow: 'inset 0 5px 14px rgba(0,0,0,0.9)' }}
      >
        <canvas ref={canvasRef} className="w-[156px] h-[138px] block" />
      </div>
    </div>
  );
}
