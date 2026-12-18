/**
 * Vintage 1960s round white-faced matte-black-bezeled analog dial meter
 * for NORAD Station 04 radar azimuth/altitude and local weather telemetry.
 */

import { useId } from 'react';

export interface WhiteDialTick {
  value: number;
  label?: string;
  major?: boolean;
}

interface WhiteFaceDialProps {
  label: string;
  sublabel?: string;
  value: number | null;
  min: number;
  max: number;
  ticks: readonly WhiteDialTick[];
  size?: number;
  arcStyle?: 'full' | 'upper';
  unit?: string;
}

function polarPoint(cx: number, cy: number, r: number, degFromTop: number) {
  const rad = (degFromTop * Math.PI) / 180;
  return {
    x: cx + r * Math.sin(rad),
    y: cy - r * Math.cos(rad),
  };
}

/**
 * Renders a round warm-ivory dial with thick bakelite bezel, graduated ticks,
 * counterweighted needle, and silkscreened bottom caption.
 */
export function WhiteFaceDial({
  label,
  sublabel,
  value,
  min,
  max,
  ticks,
  size = 128,
  arcStyle = 'full',
  unit,
}: WhiteFaceDialProps) {
  const uid = useId();
  const isUpper = arcStyle === 'upper';
  const minDeg = isUpper ? -62 : -128;
  const maxDeg = isUpper ? 62 : 128;
  const cx = 64;
  const cy = isUpper ? 90 : 64;
  const arcR = isUpper ? 54 : 38;

  const span = Math.max(0.0001, max - min);
  const ratio =
    value === null ? 0 : Math.max(0, Math.min(1, (value - min) / span));
  const needleDeg = minDeg + ratio * (maxDeg - minDeg);

  const arcStart = polarPoint(cx, cy, arcR, minDeg);
  const arcEnd = polarPoint(cx, cy, arcR, maxDeg);

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        className="relative rounded-full"
        style={{
          width: size,
          height: size,
          boxShadow:
            '0 5px 12px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.55)',
        }}
      >
        <svg viewBox="0 0 128 128" className="w-full h-full block">
          <defs>
            <linearGradient id={`${uid}-bezel`} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
              <stop offset="0%" stopColor="#464b48" />
              <stop offset="35%" stopColor="#1d211f" />
              <stop offset="100%" stopColor="#0e100f" />
            </linearGradient>
            <radialGradient id={`${uid}-paper`} cx="50%" cy="45%" r="58%">
              <stop offset="0%" stopColor="#fbf8ef" />
              <stop offset="72%" stopColor="#ede8da" />
              <stop offset="100%" stopColor="#cbc4b2" />
            </radialGradient>
            <linearGradient id={`${uid}-glass`} x1="0.1" y1="0" x2="0.6" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="38%" stopColor="rgba(255,255,255,0.03)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.12)" />
            </linearGradient>
            <clipPath id={`${uid}-clip`}>
              <circle cx="64" cy="64" r="49" />
            </clipPath>
          </defs>

          {/* Outer thick black bakelite bezel */}
          <circle
            cx="64"
            cy="64"
            r="62"
            fill={`url(#${uid}-bezel)`}
            stroke="#090b0a"
            strokeWidth="1.5"
          />
          <circle
            cx="64"
            cy="64"
            r="56"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />

          {/* Recessed dial face */}
          <circle cx="64" cy="64" r="49.5" fill="#181a19" />
          <g clipPath={`url(#${uid}-clip)`}>
            <circle cx="64" cy="64" r="49" fill={`url(#${uid}-paper)`} />
            {/* Inner bezel drop shadow onto paper */}
            <circle
              cx="64"
              cy="64"
              r="49"
              fill="none"
              stroke="rgba(0,0,0,0.34)"
              strokeWidth="4.5"
            />

            {/* Scale arc */}
            <path
              d={`M ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${arcR} ${arcR} 0 ${
                maxDeg - minDeg > 180 ? 1 : 0
              } 1 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`}
              fill="none"
              stroke="#24231f"
              strokeWidth="1.15"
            />

            {/* Ticks & numerals */}
            {ticks.map((t, idx) => {
              const tickRatio = Math.max(0, Math.min(1, (t.value - min) / span));
              const deg = minDeg + tickRatio * (maxDeg - minDeg);
              const p1 = polarPoint(cx, cy, t.major ? arcR - 6.5 : arcR - 4, deg);
              const p2 = polarPoint(cx, cy, arcR + 0.5, deg);
              const pLbl = polarPoint(cx, cy, isUpper ? arcR - 14.5 : arcR - 13, deg);
              return (
                <g key={idx}>
                  <line
                    x1={p1.x.toFixed(1)}
                    y1={p1.y.toFixed(1)}
                    x2={p2.x.toFixed(1)}
                    y2={p2.y.toFixed(1)}
                    stroke="#1c1b18"
                    strokeWidth={t.major ? '1.6' : '0.95'}
                  />
                  {t.label && (
                    <text
                      x={pLbl.x.toFixed(1)}
                      y={pLbl.y.toFixed(1)}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#1c1b18"
                      fontSize={isUpper ? '8' : '7.5'}
                      fontFamily="Archivo, sans-serif"
                      fontWeight="700"
                    >
                      {t.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Unit glyph stamped on dial */}
            {unit && (
              <text
                x="64"
                y={isUpper ? '78' : '84'}
                textAnchor="middle"
                fill="#3b3932"
                fontSize="8.5"
                fontFamily="Archivo, sans-serif"
                fontWeight="800"
                letterSpacing="0.7"
              >
                {unit}
              </text>
            )}

            {/* Tapered needle */}
            <g
              style={{
                transform: `rotate(${needleDeg}deg)`,
                transformOrigin: `${cx}px ${cy}px`,
                transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <polygon
                points={`${cx - 1.4},${cy + 8} ${cx + 1.4},${cy + 8} ${cx + 0.4},${cy - arcR + 1.5} ${cx - 0.4},${cy - arcR + 1.5}`}
                fill="#171614"
              />
            </g>

            {/* Center pivot cap */}
            <circle cx={cx} cy={cy} r="5.5" fill="#1e201f" stroke="#5c625f" strokeWidth="1" />
            <circle cx={cx} cy={cy} r="2.2" fill="#8b928d" />

            {/* Protective glass sheen */}
            <circle cx="64" cy="64" r="49" fill={`url(#${uid}-glass)`} />
          </g>
        </svg>
      </div>

      {/* Silkscreened panel caption */}
      <div className="flex flex-col items-center leading-tight">
        <span className="font-display text-[11px] font-extrabold tracking-[0.07em] uppercase text-[#111613]">
          {label}
        </span>
        {sublabel && (
          <span className="font-mono-tech text-[10px] font-bold text-[#19211d]">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
