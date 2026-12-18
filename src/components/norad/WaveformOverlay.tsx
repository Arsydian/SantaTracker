/**
 * Transparent 60 fps P7 green phosphor audio waveform oscilloscope overlay fitted inside
 * the cast-metal square oscilloscope CRT of `/textures/norad-station-04-plate.jpg`.
 */

import { useEffect, useRef } from 'react';

interface WaveformOverlayProps {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number;
  width: number;
  height: number;
  radius?: number;
}

/**
 * Renders the animated graticule and audio modulation trace onto the oscilloscope glass.
 */
export function WaveformOverlay({
  isPlaying,
  isMuted,
  volume,
  width,
  height,
  radius = 8,
}: WaveformOverlayProps) {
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Etched 6x6 graticule grid
      ctx.strokeStyle = 'rgba(4, 20, 12, 0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        const x = (width * i) / 6;
        const y = (height * i) / 6;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const t = ts / 1000;
      const active = s.isPlaying && !s.isMuted && s.volume > 0;
      const ampScale = active ? Math.max(0.28, s.volume / 100) : 0.05;

      const drawTrace = (glow: boolean) => {
        ctx.beginPath();
        for (let px = 0; px <= width; px += 1.5) {
          const u = px / width;
          const env = Math.sin(u * Math.PI);
          const wave =
            Math.sin(u * 26 - t * 9) * 0.48 +
            Math.sin(u * 58 + t * 14) * 0.34 +
            Math.cos(u * 13 - t * 4.5) * 0.24;
          const py = height / 2 + wave * env * (height * 0.42) * ampScale;
          if (px === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        if (glow) {
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.6)';
          ctx.lineWidth = 4;
        } else {
          ctx.strokeStyle = '#ecfdf5';
          ctx.lineWidth = 1.5;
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
  }, [width, height]);

  return (
    <div className="crt-screen relative w-full h-full overflow-hidden" style={{ borderRadius: radius }}>
      <canvas ref={canvasRef} style={{ width, height }} className="block" />
    </div>
  );
}
