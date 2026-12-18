/**
 * Photorealistic TEAC-style analog VU meter (used exclusively on the Tape Deck screen).
 * Matches classic 1960s/70s matte-black bakelite bezel, warm backlit cream scale,
 * non-linear dB graduations (-20..0..+3), solid red overload band, semicircular
 * zero-adjust pivot cutout, long ultra-thin needle, and glowing red PEAK LED.
 */

interface VuMeterProps {
  label: string;
  /** Signal level normalized [0..100], where >= 74 crosses 0 VU and lights PEAK. */
  value: number;
  readout?: string;
  muted?: boolean;
  compact?: boolean;
  className?: string;
}

interface VuTickSpec {
  deg: number;
  text?: string;
  major: boolean;
  red: boolean;
}

const VU_CENTER_X = 160;
const VU_PIVOT_Y = 222;
const VU_ARC_R = 152;
const MIN_DEG = -34;
const MAX_DEG = 31;

const VU_TICKS: readonly VuTickSpec[] = [
  { deg: -33, text: '20', major: true, red: false },
  { deg: -21, text: '10', major: true, red: false },
  { deg: -13, text: '7', major: true, red: false },
  { deg: -9, major: false, red: false },
  { deg: -5, text: '5', major: true, red: false },
  { deg: -1, major: false, red: false },
  { deg: 3, text: '3', major: true, red: false },
  { deg: 7, major: false, red: false },
  { deg: 11, text: '0', major: true, red: true },
  { deg: 16, major: false, red: true },
  { deg: 21, major: false, red: true },
  { deg: 26, text: '3', major: true, red: true },
];

function polarPt(cx: number, cy: number, r: number, degFromTop: number): { x: number; y: number } {
  const rad = (degFromTop * Math.PI) / 180;
  return {
    x: cx + r * Math.sin(rad),
    y: cy - r * Math.cos(rad),
  };
}

/**
 * Renders a single channel TEAC-style VU meter with accurate proportions and PEAK LED.
 */
export function VuMeter({
  label,
  value,
  readout,
  muted = false,
  compact = false,
  className = '',
}: VuMeterProps) {
  const clamped = muted ? 0 : Math.max(0, Math.min(100, value));
  const needleDeg = MIN_DEG + (clamped / 100) * (MAX_DEG - MIN_DEG);
  const peakActive = !muted && clamped >= 74;

  const arcStart = polarPt(VU_CENTER_X, VU_PIVOT_Y, VU_ARC_R, -34);
  const arcEnd = polarPt(VU_CENTER_X, VU_PIVOT_Y, VU_ARC_R, 28);
  const redStart = polarPt(VU_CENTER_X, VU_PIVOT_Y, VU_ARC_R - 3.5, 11);
  const redEnd = polarPt(VU_CENTER_X, VU_PIVOT_Y, VU_ARC_R - 3.5, 28);

  return (
    <div className={`vu-bezel rounded-lg ${compact ? 'p-1' : 'p-2'} flex flex-col gap-1 min-h-0 ${className}`}>
      {!compact && (
        <div className="flex items-center justify-between px-1">
          <span className="font-display text-[10px] font-extrabold tracking-[0.16em] uppercase text-[var(--text-muted)]">
            {label}
          </span>
          <span className="font-mono-tech text-[10px] font-bold text-[var(--accent)]">
            {muted ? 'MUTED' : readout ?? '-20 dB'}
          </span>
        </div>
      )}

      <div className="vu-face-frame rounded border border-black/80 overflow-hidden flex-1 min-h-0 flex items-center justify-center">
        <svg viewBox="0 0 320 155" preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <defs>
            <radialGradient id="vuWarmPaper" cx="50%" cy="88%" r="75%">
              <stop offset="0%" stopColor="var(--vu-glow-center)" />
              <stop offset="62%" stopColor="var(--vu-glow-mid)" />
              <stop offset="100%" stopColor="var(--vu-glow-edge)" />
            </radialGradient>
            <linearGradient id="vuGlass" x1="0" y1="0" x2="0.3" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
              <stop offset="35%" stopColor="rgba(255,255,255,0.02)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.18)" />
            </linearGradient>
          </defs>

          {/* Outer matte housing */}
          <rect x="0" y="0" width="320" height="155" fill="var(--vu-housing)" />
          {/* Inner beveled frame shadow */}
          <rect
            x="10"
            y="10"
            width="300"
            height="135"
            rx="4"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1.5"
          />

          {/* Illuminated meter paper */}
          <rect x="14" y="13" width="292" height="129" rx="3" fill="url(#vuWarmPaper)" />
          {/* Top bezel cast shadow onto paper */}
          <rect x="14" y="13" width="292" height="8" fill="rgba(0,0,0,0.22)" />

          {/* Main scale arc */}
          <path
            d={`M ${arcStart.x.toFixed(1)} ${arcStart.y.toFixed(1)} A ${VU_ARC_R} ${VU_ARC_R} 0 0 1 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`}
            fill="none"
            stroke="var(--vu-ink)"
            strokeWidth="1.5"
          />

          {/* Thick red overload wedge from 0 to +3 */}
          <path
            d={`M ${redStart.x.toFixed(1)} ${redStart.y.toFixed(1)} A ${VU_ARC_R - 3.5} ${VU_ARC_R - 3.5} 0 0 1 ${redEnd.x.toFixed(1)} ${redEnd.y.toFixed(1)}`}
            fill="none"
            stroke="#dc2626"
            strokeWidth="7"
            strokeLinecap="butt"
          />

          {/* Graduated ticks & labels */}
          {VU_TICKS.map((t, idx) => {
            const inner = polarPt(VU_CENTER_X, VU_PIVOT_Y, VU_ARC_R, t.deg);
            const outer = polarPt(
              VU_CENTER_X,
              VU_PIVOT_Y,
              t.major ? VU_ARC_R + 12 : VU_ARC_R + 8,
              t.deg,
            );
            const lbl = polarPt(VU_CENTER_X, VU_PIVOT_Y, VU_ARC_R + 23, t.deg);
            return (
              <g key={idx}>
                <line
                  x1={inner.x.toFixed(1)}
                  y1={inner.y.toFixed(1)}
                  x2={outer.x.toFixed(1)}
                  y2={outer.y.toFixed(1)}
                  stroke={t.red ? '#dc2626' : 'var(--vu-ink)'}
                  strokeWidth={t.major ? '1.8' : '1.1'}
                />
                {t.text && (
                  <text
                    x={lbl.x.toFixed(1)}
                    y={lbl.y.toFixed(1)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={t.red ? '#dc2626' : 'var(--vu-ink)'}
                    fontSize="12"
                    fontFamily="Archivo, sans-serif"
                    fontWeight="700"
                  >
                    {t.text}
                  </text>
                )}
              </g>
            );
          })}

          {/* Polarity signs */}
          <text
            x="45"
            y="55"
            fill="var(--vu-ink)"
            fontSize="14"
            fontFamily="Archivo, sans-serif"
            fontWeight="700"
          >
            –
          </text>
          <text
            x="274"
            y="55"
            textAnchor="middle"
            fill="#dc2626"
            fontSize="13"
            fontFamily="Archivo, sans-serif"
            fontWeight="800"
          >
            +
          </text>

          {/* Centered VU emblem */}
          <text
            x="160"
            y="108"
            textAnchor="middle"
            fill="var(--vu-ink)"
            fontSize="24"
            fontFamily="Archivo, sans-serif"
            fontWeight="700"
            letterSpacing="2"
          >
            VU
          </text>

          {/* Serial & TEAC stamp */}
          <text
            x="26"
            y="136"
            fill="var(--vu-ink)"
            opacity="0.72"
            fontSize="8"
            fontFamily="Source Code Pro, monospace"
          >
            5206006101
          </text>
          <text
            x="260"
            y="136"
            textAnchor="middle"
            fill="var(--vu-ink)"
            opacity="0.82"
            fontSize="9.5"
            fontFamily="Archivo, sans-serif"
            fontWeight="800"
            letterSpacing="1.5"
          >
            TEAC
          </text>

          {/* Red PEAK LED */}
          <g>
            <circle cx="274" cy="79" r="6" fill="#2a0a0a" stroke="#57534e" strokeWidth="1" />
            <circle
              cx="274"
              cy="79"
              r="4.5"
              fill={peakActive ? '#ff2a2a' : '#7f1d1d'}
              style={
                peakActive
                  ? { filter: 'drop-shadow(0 0 6px rgba(255,42,42,0.95))' }
                  : undefined
              }
            />
            {peakActive && <circle cx="272.5" cy="77.5" r="1.4" fill="#fecaca" />}
            <text
              x="274"
              y="95"
              textAnchor="middle"
              fill="var(--vu-ink)"
              fontSize="7.5"
              fontFamily="Archivo, sans-serif"
              fontWeight="700"
              letterSpacing="0.8"
            >
              PEAK
            </text>
          </g>

          {/* Long ultra-thin needle extending across the arc & tick marks */}
          <g
            style={{
              transform: `rotate(${needleDeg}deg)`,
              transformOrigin: `${VU_CENTER_X}px ${VU_PIVOT_Y}px`,
              transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1={VU_CENTER_X}
              y1={VU_PIVOT_Y}
              x2={VU_CENTER_X}
              y2={VU_PIVOT_Y - 163}
              stroke="var(--vu-needle)"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>

          {/* Bottom semicircular recessed zero-adjust pivot cutout */}
          <path d="M 139 142 A 21 21 0 0 1 181 142 Z" fill="#18181b" />
          <circle cx="160" cy="138" r="3.2" fill="#52525b" stroke="#09090b" strokeWidth="0.8" />
          <line x1="158" y1="138" x2="162" y2="138" stroke="#09090b" strokeWidth="1" />

          {/* Protective glass sheen */}
          <rect x="14" y="13" width="292" height="129" rx="3" fill="url(#vuGlass)" />
        </svg>
      </div>
    </div>
  );
}
