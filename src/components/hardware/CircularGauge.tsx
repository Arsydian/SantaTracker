/**
 * Photorealistic 1960s round aviation / NASA telemetry dial gauge.
 * Features a uniform 1:1 SVG viewBox, 270-degree graduated radial ticks,
 * crisp numeric indices, recessed digital window, and counterweighted pointer needle.
 */

interface CircularGaugeProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  readout?: string;
  sublabel?: string;
  /** Optional fraction [0..1] where the red danger arc begins. */
  redZoneStart?: number;
  majorTicks?: number;
  needleColor?: string;
  className?: string;
}

const CX = 90;
const CY = 90;
const START_DEG = -135;
const SWEEP_DEG = 270;

function dialPt(r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return {
    x: CX + r * Math.sin(rad),
    y: CY - r * Math.cos(rad),
  };
}

/**
 * Renders a round 270-degree instrumentation dial with properly proportioned needle and ticks.
 */
export function CircularGauge({
  label,
  value,
  min = 0,
  max = 100,
  unit = '',
  readout,
  sublabel,
  redZoneStart,
  majorTicks = 5,
  needleColor = 'var(--gauge-needle)',
  className = '',
}: CircularGaugeProps) {
  const span = Math.max(0.0001, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));
  const needleDeg = START_DEG + ratio * SWEEP_DEG;

  const totalMinor = majorTicks * 4;
  const ticks = Array.from({ length: totalMinor + 1 }, (_, i) => {
    const t = i / totalMinor;
    const deg = START_DEG + t * SWEEP_DEG;
    const isMajor = i % 4 === 0;
    const inRed = redZoneStart !== undefined && t >= redZoneStart;
    const valAtTick = Math.round(min + t * span);
    return { t, deg, isMajor, inRed, valAtTick };
  });

  const redStartDeg =
    redZoneStart !== undefined ? START_DEG + redZoneStart * SWEEP_DEG : null;
  const redStartPt = redStartDeg !== null ? dialPt(65, redStartDeg) : null;
  const redEndPt = redStartDeg !== null ? dialPt(65, START_DEG + SWEEP_DEG) : null;

  return (
    <div
      className={`gauge-housing rounded-lg p-1.5 flex flex-col items-center justify-center min-h-0 ${className}`}
    >
      <svg
        viewBox="0 0 180 180"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full max-h-full block"
      >
        <defs>
          <radialGradient id="dialFaceGrad" cx="48%" cy="42%" r="62%">
            <stop offset="0%" stopColor="var(--gauge-face-center)" />
            <stop offset="100%" stopColor="var(--gauge-face-edge)" />
          </radialGradient>
        </defs>

        {/* Outer square instrument flange & bezel */}
        <rect
          x="6"
          y="6"
          width="168"
          height="168"
          rx="16"
          fill="var(--gauge-flange)"
          stroke="var(--panel-border)"
          strokeWidth="1.5"
        />
        {/* Machined ring */}
        <circle
          cx={CX}
          cy={CY}
          r="76"
          fill="var(--gauge-bezel)"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.5"
        />
        {/* Recessed dial face */}
        <circle cx={CX} cy={CY} r="70" fill="url(#dialFaceGrad)" stroke="rgba(0,0,0,0.65)" strokeWidth="2" />

        {/* Optional redline arc */}
        {redStartPt && redEndPt && redStartDeg !== null && (
          <path
            d={`M ${redStartPt.x.toFixed(1)} ${redStartPt.y.toFixed(1)} A 65 65 0 ${
              START_DEG + SWEEP_DEG - redStartDeg > 180 ? 1 : 0
            } 1 ${redEndPt.x.toFixed(1)} ${redEndPt.y.toFixed(1)}`}
            fill="none"
            stroke="#ef4444"
            strokeWidth="3.5"
            strokeOpacity="0.88"
          />
        )}

        {/* Radial minor and major ticks */}
        {ticks.map((tk, idx) => {
          const outer = dialPt(67, tk.deg);
          const inner = dialPt(tk.isMajor ? 57 : 62, tk.deg);
          const lbl = dialPt(46, tk.deg);
          return (
            <g key={idx}>
              <line
                x1={inner.x.toFixed(1)}
                y1={inner.y.toFixed(1)}
                x2={outer.x.toFixed(1)}
                y2={outer.y.toFixed(1)}
                stroke={tk.inRed ? '#ef4444' : 'var(--gauge-ink)'}
                strokeWidth={tk.isMajor ? '1.8' : '0.9'}
                strokeOpacity={tk.isMajor ? 0.92 : 0.55}
              />
              {tk.isMajor && (
                <text
                  x={lbl.x.toFixed(1)}
                  y={lbl.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={tk.inRed ? '#ef4444' : 'var(--gauge-ink)'}
                  fontSize="8.5"
                  fontFamily="Source Code Pro, monospace"
                  fontWeight="700"
                >
                  {tk.valAtTick >= 1000 ? `${(tk.valAtTick / 1000).toFixed(1)}k` : tk.valAtTick}
                </text>
              )}
            </g>
          );
        })}

        {/* Top dial title */}
        <text
          x={CX}
          y="63"
          textAnchor="middle"
          fill="var(--gauge-ink)"
          opacity="0.78"
          fontSize="7.5"
          fontFamily="Archivo, sans-serif"
          fontWeight="800"
          letterSpacing="1"
        >
          {label}
        </text>
        {unit && (
          <text
            x={CX}
            y="72"
            textAnchor="middle"
            fill="var(--gauge-ink)"
            opacity="0.55"
            fontSize="6.8"
            fontFamily="Source Code Pro, monospace"
          >
            {unit}
          </text>
        )}

        {/* Recessed digital readout window */}
        <rect
          x="52"
          y="118"
          width="76"
          height="20"
          rx="3"
          fill="rgba(0,0,0,0.72)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.9"
        />
        <text
          x={CX}
          y="131"
          textAnchor="middle"
          fill="var(--phosphor)"
          fontSize="10.5"
          fontFamily="Source Code Pro, monospace"
          fontWeight="700"
        >
          {readout ?? `${Math.round(value)}`}
        </text>
        {sublabel && (
          <text
            x={CX}
            y="148"
            textAnchor="middle"
            fill="var(--gauge-ink)"
            opacity="0.68"
            fontSize="7"
            fontFamily="Source Code Pro, monospace"
          >
            {sublabel}
          </text>
        )}

        {/* Properly proportioned counterweighted pointer needle */}
        <g
          style={{
            transform: `rotate(${needleDeg}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
            transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <polygon
            points={`${CX - 2.2},${CY + 14} ${CX + 2.2},${CY + 14} ${CX + 0.8},${CY - 62} ${CX},${CY - 65} ${CX - 0.8},${CY - 62}`}
            fill={needleColor}
          />
          <circle cx={CX} cy={CY + 13} r="3.4" fill={needleColor} />
        </g>

        {/* Center cap */}
        <circle cx={CX} cy={CY} r="6.5" fill="#18181b" stroke="#71717a" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="2.5" fill="#d4d4d8" />

        {/* Curved glass sheen */}
        <path
          d="M 28 60 A 68 68 0 0 1 152 60 A 84 42 0 0 0 28 60 Z"
          fill="rgba(255,255,255,0.08)"
          pointerEvents="none"
        />
      </svg>
    </div>
  );
}
