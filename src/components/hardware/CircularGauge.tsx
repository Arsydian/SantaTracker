/**
 * Theme-adaptive circular telemetry instrument:
 * - `norad-66` / `cozy-north-pole`: 1950s/60s round aviation/naval dial with radial ticks,
 *   recessed digital readout, and counterweighted needle (with thick antique-brass bezel in Cozy North Pole)
 * - `modern-mission` / `silent-night-tech`: Sleek SpaceX-style hollow arc/donut ring gauge
 *   with crisp center numeric readout and clean micro-label (zero bezels, screws, or needles)
 */

import type { ThemeId } from '../../types/settings';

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
  theme?: ThemeId;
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
 * Renders either a sleek hollow donut arc gauge (modern/silent-night) or a 1960s mechanical dial.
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
  theme = 'norad-66',
  className = '',
}: CircularGaugeProps) {
  const span = Math.max(0.0001, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));

  // SpaceX / Silent Night Tech flat hollow ring gauge (matching SpaceX UI reference).
  if (theme === 'modern-mission' || theme === 'silent-night-tech') {
    const r = 64;
    const circumference = 2 * Math.PI * r;
    const dashOffset = circumference * (1 - ratio);
    const activeStroke =
      redZoneStart !== undefined && ratio >= redZoneStart
        ? 'var(--alert)'
        : theme === 'modern-mission'
          ? '#1EC8F4'
          : '#e2e8f0';

    return (
      <div
        className={`rounded-xl bg-black/45 border border-[var(--panel-border)] p-1.5 flex flex-col items-center justify-center min-h-0 ${className}`}
      >
        <svg viewBox="0 0 180 180" preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          {/* Background track ring */}
          <circle
            cx={CX}
            cy={CY}
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="12"
          />
          {/* Active telemetry arc */}
          <circle
            cx={CX}
            cy={CY}
            r={r}
            fill="none"
            stroke={activeStroke}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${CX} ${CY})`}
            style={{ transition: 'stroke-dashoffset 280ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          <text
            x={CX}
            y={CY - 16}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="8.5"
            fontFamily="Archivo, sans-serif"
            fontWeight="700"
            letterSpacing="1.4"
          >
            {label}
          </text>
          <text
            x={CX}
            y={CY + 7}
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="20"
            fontFamily="Source Code Pro, monospace"
            fontWeight="700"
          >
            {readout ?? `${Math.round(value)}`}
          </text>
          <text
            x={CX}
            y={CY + 25}
            textAnchor="middle"
            fill={activeStroke}
            fontSize="8"
            fontFamily="Source Code Pro, monospace"
            fontWeight="600"
          >
            {sublabel ?? unit}
          </text>
        </svg>
      </div>
    );
  }

  // NORAD-66 & Cozy North Pole photorealistic round mechanical dial.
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

  const redStartDeg = redZoneStart !== undefined ? START_DEG + redZoneStart * SWEEP_DEG : null;
  const redStartPt = redStartDeg !== null ? dialPt(65, redStartDeg) : null;
  const redEndPt = redStartDeg !== null ? dialPt(65, START_DEG + SWEEP_DEG) : null;
  const isCozy = theme === 'cozy-north-pole';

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

        {/* Thick machined bezel (warm brass in Cozy North Pole) */}
        <circle
          cx={CX}
          cy={CY}
          r="77"
          fill="var(--gauge-bezel)"
          stroke={isCozy ? '#f5d076' : 'rgba(255,255,255,0.14)'}
          strokeOpacity={isCozy ? 0.5 : 1}
          strokeWidth={isCozy ? '2' : '1.5'}
        />
        {/* 4 bezel mounting rivets in Cozy North Pole */}
        {isCozy &&
          [45, 135, 225, 315].map((deg) => {
            const p = dialPt(73.5, deg);
            return (
              <circle
                key={deg}
                cx={p.x}
                cy={p.y}
                r="2.2"
                fill="#78350f"
                stroke="#fde68a"
                strokeWidth="0.6"
              />
            );
          })}

        <circle
          cx={CX}
          cy={CY}
          r="70"
          fill="url(#dialFaceGrad)"
          stroke="rgba(0,0,0,0.65)"
          strokeWidth="2"
        />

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

        <rect
          x="52"
          y="118"
          width="76"
          height="20"
          rx="3"
          fill="rgba(0,0,0,0.74)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.9"
        />
        <text
          x={CX}
          y="131"
          textAnchor="middle"
          fill={isCozy ? '#fef3c7' : 'var(--phosphor)'}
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

        <circle cx={CX} cy={CY} r="6.5" fill="#18181b" stroke="#71717a" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="2.5" fill="#d4d4d8" />

        <path
          d="M 28 60 A 68 68 0 0 1 152 60 A 84 42 0 0 0 28 60 Z"
          fill="rgba(255,255,255,0.08)"
          pointerEvents="none"
        />
      </svg>
    </div>
  );
}
