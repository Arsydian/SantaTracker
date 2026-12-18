/**
 * Animated TEAC-cream analog needle gauge supporting percentage, dB VU,
 * speed, and wind scales with smooth CSS needle damping.
 */

interface AnalogMeterProps {
  label: string;
  /** Value normalized between min and max. */
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  /** Optional formatted center readout below the scale. */
  readout?: string;
  /** Redline threshold percentage [0..1] for the upper arc. */
  redZoneStart?: number;
  className?: string;
  compact?: boolean;
}

/**
 * Renders a backlit analog dial with graduated ticks and an animated needle.
 */
export function AnalogMeter({
  label,
  value,
  min = 0,
  max = 100,
  unit = '',
  readout,
  redZoneStart = 0.78,
  className = '',
  compact = false,
}: AnalogMeterProps) {
  const span = Math.max(0.0001, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));
  // Sweep from -52 deg to +52 deg.
  const angleDeg = -52 + ratio * 104;
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];

  return (
    <div
      className={`teac-meter-face rounded-md border border-black/50 p-2 flex flex-col justify-between relative overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between text-[9px] font-display font-extrabold tracking-widest uppercase opacity-80">
        <span className="truncate">{label}</span>
        {unit && <span className="font-mono-tech">{unit}</span>}
      </div>

      <div className={`relative w-full ${compact ? 'h-12' : 'h-16'} flex items-end justify-center`}>
        <svg viewBox="0 0 120 66" className="w-full h-full overflow-visible">
          {/* Scale arc */}
          <path
            d="M 16 56 A 48 48 0 0 1 104 56"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.8"
          />
          {/* Redline arc */}
          <path
            d={`M ${60 + 48 * Math.sin((-52 + redZoneStart * 104) * (Math.PI / 180))} ${
              58 - 48 * Math.cos((-52 + redZoneStart * 104) * (Math.PI / 180))
            } A 48 48 0 0 1 104 56`}
            fill="none"
            stroke="#dc2626"
            strokeOpacity="0.82"
            strokeWidth="2.4"
          />

          {/* Graduated ticks */}
          {ticks.map((t) => {
            const rad = (-52 + t * 104) * (Math.PI / 180);
            const x1 = 60 + 42 * Math.sin(rad);
            const y1 = 58 - 42 * Math.cos(rad);
            const x2 = 60 + 49 * Math.sin(rad);
            const y2 = 58 - 49 * Math.cos(rad);
            return (
              <line
                key={t}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={t >= redZoneStart ? '#dc2626' : 'currentColor'}
                strokeWidth="1.5"
                strokeOpacity="0.75"
              />
            );
          })}

          {/* Animated needle */}
          <g
            style={{
              transform: `rotate(${angleDeg}deg)`,
              transformOrigin: '60px 58px',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1="60"
              y1="58"
              x2="60"
              y2="13"
              stroke="var(--meter-needle)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>

          {/* Pivot cap */}
          <circle cx="60" cy="58" r="4.5" fill="#1f2421" />
          <circle cx="60" cy="58" r="2" fill="#9ca3af" />
        </svg>
      </div>

      <div className="text-center font-mono-tech text-[11px] font-bold tracking-wider leading-none mt-0.5">
        {readout ?? `${Math.round(value)}${unit ? ` ${unit}` : ''}`}
      </div>
    </div>
  );
}
