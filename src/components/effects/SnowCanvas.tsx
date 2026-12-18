/**
 * Smooth DPR-scaled HTML5 Canvas falling snow effect rendered when the
 * `Silent Night Tech` theme is active.
 */

import { useEffect, useRef } from 'react';

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  opacity: number;
}

/**
 * Renders a full-bleed transparent falling snow layer with three parallax depths.
 */
export function SnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count = 95;
    const flakes: Flake[] = Array.from({ length: count }, (_, i) => {
      const depth = (i % 3) + 1;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: depth === 1 ? 1.1 : depth === 2 ? 1.9 : 2.8,
        speedY: depth === 1 ? 14 : depth === 2 ? 24 : 36,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: depth * 8,
        opacity: depth === 1 ? 0.28 : depth === 2 ? 0.48 : 0.72,
      };
    });

    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speedY * dt;
        f.driftPhase += dt * 0.7;
        const drawX = f.x + Math.sin(f.driftPhase) * f.driftAmp;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }

        ctx.beginPath();
        ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(224, 242, 254, ${f.opacity})`;
        ctx.fill();
      }

      animId = window.requestAnimationFrame(frame);
    };

    animId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}
