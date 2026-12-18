/**
 * Photorealistic 1960s fluted black bakelite rotary selector knob with radial
 * silkscreened graduations and stepped interactive detent rotation.
 */

import { useId } from 'react';

export interface FlutedKnobOption<T> {
  value: T;
  label: string;
}

interface FlutedKnobProps<T> {
  label: string;
  options: readonly FlutedKnobOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: number;
}

function buildFlutedPolygon(cx: number, cy: number, rOuter: number, rInner: number, flutes: number) {
  const pts: string[] = [];
  const steps = flutes * 2;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${(cx + r * Math.sin(angle)).toFixed(2)},${(cy - r * Math.cos(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const KNOB_PATH_PTS = buildFlutedPolygon(50, 50, 27, 23.8, 12);

/**
 * Renders a tactile stepped rotary switch knob matching the NORAD-66 lower bay controls.
 */
export function FlutedKnob<T>({
  label,
  options,
  value,
  onChange,
  size = 94,
}: FlutedKnobProps<T>) {
  const uid = useId();
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const count = options.length;
  const minDeg = -125;
  const maxDeg = 125;

  const angleForIdx = (idx: number) => {
    if (count <= 1) return 0;
    return minDeg + (idx / (count - 1)) * (maxDeg - minDeg);
  };

  const activeDeg = angleForIdx(activeIdx);

  const stepIndex = (delta: number) => {
    if (count <= 1) return;
    const nextIdx = (activeIdx + delta + count) % count;
    onChange(options[nextIdx].value);
  };

  return (
    <div className="flex flex-col items-center gap-0.5 select-none">
      <span className="font-display text-[11px] font-extrabold tracking-[0.08em] uppercase text-[#161c19] leading-none">
        {label}
      </span>

      <button
        type="button"
        onClick={(e) => stepIndex(e.shiftKey ? -1 : 1)}
        onContextMenu={(e) => {
          e.preventDefault();
          stepIndex(-1);
        }}
        onWheel={(e) => {
          e.preventDefault();
          stepIndex(e.deltaY > 0 ? -1 : 1);
        }}
        aria-label={`${label}: ${options[activeIdx]?.label ?? ''}`}
        title={`Click to cycle ${label} (Shift+Click / Right-Click reverses)`}
        className="relative cursor-pointer focus:outline-none group"
        style={{ width: size, height: size }}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full block overflow-visible">
          <defs>
            <radialGradient id={`${uid}-skirt`} cx="35%" cy="30%" r="72%">
              <stop offset="0%" stopColor="#484e4b" />
              <stop offset="60%" stopColor="#1b1e1c" />
              <stop offset="100%" stopColor="#090b0a" />
            </radialGradient>
            <radialGradient id={`${uid}-cap`} cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#6c736f" />
              <stop offset="55%" stopColor="#2f3532" />
              <stop offset="100%" stopColor="#171b19" />
            </radialGradient>
          </defs>

          {/* Silkscreened radial option labels and tick marks */}
          {options.map((opt, idx) => {
            const deg = angleForIdx(idx);
            const rad = (deg * Math.PI) / 180;
            const t1 = { x: 50 + 30.5 * Math.sin(rad), y: 50 - 30.5 * Math.cos(rad) };
            const t2 = { x: 50 + 35.5 * Math.sin(rad), y: 50 - 35.5 * Math.cos(rad) };
            const lbl = { x: 50 + 44.5 * Math.sin(rad), y: 50 - 44.5 * Math.cos(rad) };
            const isActive = idx === activeIdx;
            return (
              <g key={opt.label}>
                <line
                  x1={t1.x.toFixed(1)}
                  y1={t1.y.toFixed(1)}
                  x2={t2.x.toFixed(1)}
                  y2={t2.y.toFixed(1)}
                  stroke={isActive ? '#0a0f0d' : '#1e2622'}
                  strokeWidth={isActive ? '2.2' : '1.4'}
                />
                <text
                  x={lbl.x.toFixed(1)}
                  y={lbl.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={isActive ? '#0a0f0d' : '#1b221e'}
                  fontSize="8.5"
                  fontFamily="Archivo, sans-serif"
                  fontWeight="800"
                >
                  {opt.label}
                </text>
              </g>
            );
          })}

          {/* Rotating fluted bakelite body & pointer */}
          <g
            style={{
              transform: `rotate(${activeDeg}deg)`,
              transformOrigin: '50px 50px',
              transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
              filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.55))',
            }}
          >
            {/* Outer beveled flange */}
            <circle cx="50" cy="50" r="27.5" fill="#0d0f0e" />
            <polygon
              points={KNOB_PATH_PTS}
              fill={`url(#${uid}-skirt)`}
              stroke="#0a0c0b"
              strokeWidth="1"
            />
            <circle
              cx="50"
              cy="50"
              r="18"
              fill={`url(#${uid}-cap)`}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="0.9"
            />
            {/* Crisp white pointer index bar */}
            <rect
              x="48.5"
              y="24.5"
              width="3"
              height="16"
              rx="1"
              fill="#f1f5f3"
            />
          </g>
        </svg>
      </button>
    </div>
  );
}
