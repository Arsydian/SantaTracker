/**
 * 360-degree aviation wind direction & speed compass rose gauge.
 * Replaces generic meters on the Countdown screen's Rooftop & Chimney Check.
 */

interface WindCompassGaugeProps {
  speedKt: number;
  directionDeg: number;
  cardinal: string;
  gustsKt?: number;
  className?: string;
}

const CX = 90;
const CY = 90;

function compassPt(r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return {
    x: CX + r * Math.sin(rad),
    y: CY - r * Math.cos(rad),
  };
}

/**
 * Renders a 360-degree compass rose with rotating wind-vane arrow and center speed readout.
 */
export function WindCompassGauge({
  speedKt,
  directionDeg,
  cardinal,
  gustsKt,
  className = '',
}: WindCompassGaugeProps) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);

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
          <radialGradient id="compassFace" cx="50%" cy="45%" r="60%">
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
        <circle
          cx={CX}
          cy={CY}
          r="76"
          fill="var(--gauge-bezel)"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="1.5"
        />
        <circle cx={CX} cy={CY} r="70" fill="url(#compassFace)" stroke="rgba(0,0,0,0.65)" strokeWidth="2" />

        {/* 10-deg / 30-deg compass ticks */}
        {ticks.map((deg) => {
          const isMajor = deg % 30 === 0;
          const outer = compassPt(67, deg);
          const inner = compassPt(isMajor ? 59 : 63, deg);
          return (
            <line
              key={deg}
              x1={inner.x.toFixed(1)}
              y1={inner.y.toFixed(1)}
              x2={outer.x.toFixed(1)}
              y2={outer.y.toFixed(1)}
              stroke={deg === 0 ? '#ef4444' : 'var(--gauge-ink)'}
              strokeWidth={isMajor ? '1.6' : '0.8'}
              strokeOpacity={isMajor ? 0.9 : 0.45}
            />
          );
        })}

        {/* Cardinal markers */}
        {[
          { txt: 'N', deg: 0, color: '#ef4444' },
          { txt: 'E', deg: 90, color: 'var(--gauge-ink)' },
          { txt: 'S', deg: 180, color: 'var(--gauge-ink)' },
          { txt: 'W', deg: 270, color: 'var(--gauge-ink)' },
        ].map((c) => {
          const pt = compassPt(49, c.deg);
          return (
            <text
              key={c.txt}
              x={pt.x.toFixed(1)}
              y={pt.y.toFixed(1)}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={c.color}
              fontSize="10"
              fontFamily="Archivo, sans-serif"
              fontWeight="800"
            >
              {c.txt}
            </text>
          );
        })}

        {/* Rotating wind-vane arrow */}
        <g
          style={{
            transform: `rotate(${directionDeg}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
            transition: 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <line
            x1={CX}
            y1={CY + 55}
            x2={CX}
            y2={CY - 55}
            stroke="var(--gauge-needle)"
            strokeWidth="2"
            strokeOpacity="0.85"
          />
          <polygon
            points={`${CX},${CY - 62} ${CX - 5.5},${CY - 49} ${CX + 5.5},${CY - 49}`}
            fill="var(--gauge-needle)"
          />
          <polygon
            points={`${CX},${CY + 47} ${CX - 4.5},${CY + 58} ${CX},${CY + 54} ${CX + 4.5},${CY + 58}`}
            fill="var(--gauge-needle)"
            opacity="0.85"
          />
        </g>

        {/* Center telemetry hub */}
        <circle cx={CX} cy={CY} r="28" fill="rgba(0,0,0,0.78)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
        <text
          x={CX}
          y={CY - 9}
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="6.5"
          fontFamily="Archivo, sans-serif"
          fontWeight="800"
          letterSpacing="1"
        >
          WIND
        </text>
        <text
          x={CX}
          y={CY + 4}
          textAnchor="middle"
          fill="var(--phosphor)"
          fontSize="12.5"
          fontFamily="Source Code Pro, monospace"
          fontWeight="700"
        >
          {speedKt} KT
        </text>
        <text
          x={CX}
          y={CY + 16}
          textAnchor="middle"
          fill="var(--accent)"
          fontSize="8"
          fontFamily="Source Code Pro, monospace"
          fontWeight="700"
        >
          {cardinal}{gustsKt ? ` G${gustsKt}` : ''}
        </text>
      </svg>
    </div>
  );
}
