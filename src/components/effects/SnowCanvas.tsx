/**
 * Crisp DPR-scaled HTML5 Canvas falling snow effect rendered when the
 * `Silent Night Tech` theme is active (matching Antigravity's tiny white snow dots
 * against a deep charcoal-obsidian night sky).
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
 * Renders delicate pinpoint falling snow particles across the dark night canvas.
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

    const count = 135;
    const flakes: Flake[] = Array.from({ length: count }, (_, i) => {
      const depth = (i % 3) + 1;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: depth === 1 ? 0.75 : depth === 2 ? 1.25 : 1.85,
        speedY: depth === 1 ? 11 : depth === 2 ? 19 : 28,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: depth * 5,
        opacity: depth === 1 ? 0.34 : depth === 2 ? 0.58 : 0.85,
      };
    });

    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.speedY * dt;
        f.driftPhase += dt * 0.55;
        const drawX = f.x + Math.sin(f.driftPhase) * f.driftAmp;

        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }

        ctx.beginPath();
        ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(241, 245, 249, ${f.opacity})`;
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
