/**
 * Pure transparent VU needle and red PEAK lamp overlay positioned over the real
 * photographic warm-cream VU meter face on `/textures/norad-station-04-plate.jpg`.
 */

interface VuNeedleOverlayProps {
  /** Signal level normalized [0..100]. */
  value: number;
  muted?: boolean;
}

/**
 * Renders the animated VU meter pointer needle and PEAK overload indicator over the plate VU face.
 */
export function VuNeedleOverlay({ value, muted = false }: VuNeedleOverlayProps) {
  const clamped = muted ? 0 : Math.max(0, Math.min(100, value));
  const deg = -34 + (clamped / 100) * 66;
  const peak = !muted && clamped >= 74;

  return (
    <svg viewBox="0 0 100 60" aria-hidden="true" className="pointer-events-none w-full h-full block">
      <g
        style={{
          transform: `rotate(${deg}deg)`,
          transformOrigin: '50px 80px',
          transition: 'transform 130ms cubic-bezier(0.22, 1, 0.36, 1)',
          filter: 'drop-shadow(0.8px 1px 1px rgba(0,0,0,0.4))',
        }}
      >
        <line x1="50" y1="80" x2="50" y2="11" stroke="#181613" strokeWidth="1.4" strokeLinecap="round" />
      </g>

      {/* Peak overload lamp */}
      <circle
        cx="86"
        cy="27"
        r="3.2"
        fill={peak ? '#ff2a2a' : 'rgba(127, 29, 29, 0.45)'}
        style={peak ? { filter: 'drop-shadow(0 0 4px rgba(255,42,42,0.95))' } : undefined}
      />
    </svg>
  );
}
