/**
 * 360-degree aviation wind direction & speed compass rose gauge.
 * Adapts visually between sleek SpaceX hairline telemetry (`modern-mission` / `silent-night-tech`)
 * and photorealistic 1950s/60s brass/gunmetal bezels (`cozy-north-pole` / `norad-66`).
 */

import type { ThemeId } from '../../types/settings';

interface WindCompassGaugeProps {
  speedKt: number;
  directionDeg: number;
  cardinal: string;
  gustsKt?: number;
  theme?: ThemeId;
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
  theme = 'norad-66',
  className = '',
}: WindCompassGaugeProps) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);

  if (theme === 'modern-mission' || theme === 'silent-night-tech') {
    const accent = theme === 'modern-mission' ? '#1EC8F4' : '#e2e8f0';
    return (
      <div
        className={`rounded-xl bg-black/45 border border-[var(--panel-border)] p-1.5 flex flex-col items-center justify-center min-h-0 ${className}`}
      >
        <svg viewBox="0 0 180 180" preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <circle
            cx={CX}
            cy={CY}
            r="68"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.5"
          />
          {ticks.map((deg) => {
            const isMajor = deg % 30 === 0;
            const outer = compassPt(68, deg);
            const inner = compassPt(isMajor ? 61 : 65, deg);
            return (
              <line
                key={deg}
                x1={inner.x.toFixed(1)}
                y1={inner.y.toFixed(1)}
                x2={outer.x.toFixed(1)}
                y2={outer.y.toFixed(1)}
                stroke={deg === 0 ? accent : 'rgba(255,255,255,0.4)'}
                strokeWidth={isMajor ? '1.4' : '0.8'}
              />
            );
          })}
          {[
            { txt: 'N', deg: 0, color: accent },
            { txt: 'E', deg: 90, color: 'var(--text-muted)' },
            { txt: 'S', deg: 180, color: 'var(--text-muted)' },
            { txt: 'W', deg: 270, color: 'var(--text-muted)' },
          ].map((c) => {
            const pt = compassPt(52, c.deg);
            return (
              <text
                key={c.txt}
                x={pt.x.toFixed(1)}
                y={pt.y.toFixed(1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={c.color}
                fontSize="9.5"
                fontFamily="Archivo, sans-serif"
                fontWeight="700"
              >
                {c.txt}
              </text>
            );
          })}
          <g
            style={{
              transform: `rotate(${directionDeg}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
              transition: 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <polygon points={`${CX},${CY - 62} ${CX - 5},${CY - 48} ${CX + 5},${CY - 48}`} fill={accent} />
            <line x1={CX} y1={CY + 48} x2={CX} y2={CY - 48} stroke={accent} strokeWidth="1.5" strokeOpacity="0.55" />
          </g>
          <circle cx={CX} cy={CY} r="31" fill="#040608" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <text
            x={CX}
            y={CY - 12}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="7"
            fontFamily="Archivo, sans-serif"
            fontWeight="700"
            letterSpacing="1.2"
          >
            WIND
          </text>
          <text
            x={CX}
            y={CY + 5}
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="14"
            fontFamily="Source Code Pro, monospace"
            fontWeight="700"
          >
            {speedKt} KT
          </text>
          <text
            x={CX}
            y={CY + 19}
            textAnchor="middle"
            fill={accent}
            fontSize="8.5"
            fontFamily="Source Code Pro, monospace"
            fontWeight="600"
          >
            {cardinal}{gustsKt ? ` G${gustsKt}` : ''}
          </text>
        </svg>
      </div>
    );
  }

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
          r="77"
          fill="var(--gauge-bezel)"
          stroke={isCozy ? '#f5d076' : 'rgba(255,255,255,0.14)'}
          strokeOpacity={isCozy ? 0.5 : 1}
          strokeWidth={isCozy ? '2' : '1.5'}
        />
        <circle
          cx={CX}
          cy={CY}
          r="70"
          fill="url(#compassFace)"
          stroke="rgba(0,0,0,0.65)"
          strokeWidth="2"
        />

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

        <circle
          cx={CX}
          cy={CY}
          r="28"
          fill="rgba(0,0,0,0.8)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
        />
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
          fill={isCozy ? '#fef3c7' : 'var(--phosphor)'}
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
