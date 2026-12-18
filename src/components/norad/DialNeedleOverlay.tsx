/**
 * Pure transparent analog needle overlay rendered directly over the real photographic
 * white-faced dial meters in `/textures/norad-station-04-plate.jpg`.
 */

interface DialNeedleOverlayProps {
  value: number | null;
  min: number;
  max: number;
  arcStyle?: 'full' | 'upper';
}

/**
 * Renders an animated dark tapered instrument pointer + center pivot cap with subtle
 * drop shadow onto the photographic ivory dial face.
 */
export function DialNeedleOverlay({
  value,
  min,
  max,
  arcStyle = 'full',
}: DialNeedleOverlayProps) {
  const isUpper = arcStyle === 'upper';
  const minDeg = isUpper ? -54 : -138;
  const maxDeg = isUpper ? 54 : 138;
  const cx = 50;
  const cy = isUpper ? 71 : 50;
  const tipY = isUpper ? 26 : 12;
  const tailY = isUpper ? 78 : 59;

  const span = Math.max(0.0001, max - min);
  const ratio =
    value === null ? 0 : Math.max(0, Math.min(1, (value - min) / span));
  const deg = minDeg + ratio * (maxDeg - minDeg);

  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="pointer-events-none w-full h-full block overflow-visible"
    >
      <g
        style={{
          transform: `rotate(${deg}deg)`,
          transformOrigin: `${cx}px ${cy}px`,
          transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          filter: 'drop-shadow(1px 2px 1.6px rgba(0,0,0,0.45))',
        }}
      >
        <polygon
          points={`${cx - 1.5},${tailY} ${cx + 1.5},${tailY} ${cx + 0.45},${tipY} ${cx - 0.45},${tipY}`}
          fill="#151412"
        />
      </g>
      <circle cx={cx} cy={cy} r={isUpper ? 4.4 : 5} fill="#1d1f1e" stroke="#646a67" strokeWidth="1" />
      <circle cx={cx} cy={cy} r="1.8" fill="#a2a9a5" />
    </svg>
  );
}
