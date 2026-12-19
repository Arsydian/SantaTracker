/**
 * Winter obsidian backdrop for Arsydian Silent Night featuring falling snowfall layers,
 * subtle distant bokeh lights, periodic Santa sleigh silhouette flybys, and a full-width
 * sculpted moonlit snowbank anchored along the bottom edge.
 */

import { SantaSleighFlyby } from '../effects/SantaSleighFlyby';

/**
 * Renders the atmospheric snowy backdrop behind the frosted glass console cards.
 */
export function SilentNightBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Deep midnight charcoal-blue winter sky */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(44, 66, 98, 0.28) 0%, transparent 56%),' +
            'radial-gradient(ellipse at 14% 72%, rgba(56, 189, 248, 0.08) 0%, transparent 45%),' +
            'radial-gradient(ellipse at 86% 24%, rgba(239, 68, 68, 0.06) 0%, transparent 42%),' +
            'linear-gradient(180deg, #06090f 0%, #0a1019 62%, #131c28 100%)',
        }}
      />

      {/* Soft distant snowfall bokeh layer */}
      <div
        className="sn-snow-layer-slow absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(4px 4px at 80px 90px, rgba(226,240,255,0.45), transparent),' +
            'radial-gradient(3px 3px at 260px 210px, rgba(203,228,255,0.38), transparent),' +
            'radial-gradient(2.5px 2.5px at 420px 60px, rgba(255,255,255,0.42), transparent)',
          backgroundSize: '520px 420px, 460px 380px, 390px 320px',
        }}
      />

      {/* Foreground crisp falling snowflakes */}
      <div
        className="sn-snow-layer absolute inset-0 opacity-75"
        style={{
          backgroundImage:
            'radial-gradient(2px 2px at 40px 60px, rgba(255,255,255,0.92), transparent),' +
            'radial-gradient(1.5px 1.5px at 140px 150px, rgba(219,234,254,0.8), transparent),' +
            'radial-gradient(1.2px 1.2px at 210px 40px, rgba(255,255,255,0.65), transparent)',
          backgroundSize: '260px 260px, 210px 210px, 180px 180px',
        }}
      />

      {/* Subtle moonlit sleigh silhouette gliding across the upper sky */}
      <SantaSleighFlyby />

      {/* Full-width sculpted moonlit snowbanks hugging the bottom frame */}
      <svg
        width="1920"
        height="118"
        viewBox="0 0 1920 118"
        className="absolute inset-x-0 bottom-0 block w-[1920px] h-[118px]"
      >
        <defs>
          <linearGradient id="snDriftBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c9def4" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#5d7ea1" stopOpacity="0.22" />
          </linearGradient>
          <linearGradient id="snDriftFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5faff" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#d7e6f7" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#99b6d6" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <path
          d="M 0,24 Q 160,10 340,48 Q 520,84 740,70 Q 960,54 1180,74 Q 1400,90 1600,44 Q 1780,6 1920,26 L 1920,118 L 0,118 Z"
          fill="url(#snDriftBack)"
        />
        <path
          d="M 0,48 Q 140,36 300,66 Q 480,98 700,82 Q 940,66 1220,84 Q 1450,98 1640,60 Q 1790,34 1920,48 L 1920,118 L 0,118 Z"
          fill="url(#snDriftFront)"
        />
        <path
          d="M 0,48 Q 140,36 300,66 Q 480,98 700,82 Q 940,66 1220,84 Q 1450,98 1640,60 Q 1790,34 1920,48"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          strokeOpacity="0.75"
        />
      </svg>
    </div>
  );
}
