/**
 * Full-perimeter outdoor C9 Christmas light strand framing all four edges of the
 * 1920x1080 Arsydian Silent Night console with alternating warm-white and red teardrop bulbs.
 */

interface BulbSpec {
  id: string;
  x: number;
  y: number;
  rotation: number;
  isRed: boolean;
  isEven: boolean;
}

const CONSOLE_W = 1920;
const CONSOLE_H = 1080;

// Perimeter spacing kept tight to outer edges so inner 50/58/54px padded cards never collide.
const TOP_COUNT = 26;
const BOTTOM_COUNT = 26;
const SIDE_COUNT = 13;

function buildBulbs(): { bulbs: BulbSpec[]; cords: string[] } {
  const bulbs: BulbSpec[] = [];
  const cords: string[] = [];

  // Top edge (bulbs hang slightly down toward center)
  const topPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < TOP_COUNT; i += 1) {
    const t = (i + 0.5) / TOP_COUNT;
    const x = 44 + t * (CONSOLE_W - 88);
    const y = 14 + Math.sin(i * 1.1) * 3.5;
    topPts.push({ x, y });
    bulbs.push({
      id: `t-${i}`,
      x,
      y,
      rotation: Math.sin(i * 1.7) * 8,
      isRed: i % 2 === 1,
      isEven: i % 2 === 0,
    });
  }
  cords.push(
    `M 10,8 ${topPts.map((p, i) => `Q ${p.x - (i === 0 ? 18 : 34)},${p.y + 8} ${p.x},${p.y}`).join(' ')} Q ${CONSOLE_W - 22},14 ${CONSOLE_W - 10},8`,
  );

  // Bottom edge (bulbs point slightly upward)
  const botPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < BOTTOM_COUNT; i += 1) {
    const t = (i + 0.5) / BOTTOM_COUNT;
    const x = 44 + t * (CONSOLE_W - 88);
    const y = CONSOLE_H - 14 + Math.cos(i * 1.15) * 3;
    botPts.push({ x, y });
    bulbs.push({
      id: `b-${i}`,
      x,
      y,
      rotation: 180 + Math.cos(i * 1.5) * 8,
      isRed: i % 2 === 0,
      isEven: i % 2 === 1,
    });
  }
  cords.push(
    `M 10,${CONSOLE_H - 8} ${botPts.map((p, i) => `Q ${p.x - (i === 0 ? 18 : 34)},${p.y - 8} ${p.x},${p.y}`).join(' ')} Q ${CONSOLE_W - 22},${CONSOLE_H - 14} ${CONSOLE_W - 10},${CONSOLE_H - 8}`,
  );

  // Left edge (bulbs angle slightly inward/right)
  const leftPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < SIDE_COUNT; i += 1) {
    const t = (i + 0.5) / SIDE_COUNT;
    const x = 14 + Math.sin(i * 1.3) * 3.5;
    const y = 62 + t * (CONSOLE_H - 124);
    leftPts.push({ x, y });
    bulbs.push({
      id: `l-${i}`,
      x,
      y,
      rotation: -90 + Math.sin(i * 1.9) * 8,
      isRed: i % 2 === 0,
      isEven: i % 2 === 0,
    });
  }
  cords.push(
    `M 8,16 ${leftPts.map((p, i) => `Q ${p.x + 8},${p.y - (i === 0 ? 22 : 34)} ${p.x},${p.y}`).join(' ')} Q 16,${CONSOLE_H - 36} 8,${CONSOLE_H - 16}`,
  );

  // Right edge (bulbs angle slightly inward/left)
  const rightPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < SIDE_COUNT; i += 1) {
    const t = (i + 0.5) / SIDE_COUNT;
    const x = CONSOLE_W - 14 + Math.cos(i * 1.25) * 3.5;
    const y = 62 + t * (CONSOLE_H - 124);
    rightPts.push({ x, y });
    bulbs.push({
      id: `r-${i}`,
      x,
      y,
      rotation: 90 + Math.cos(i * 1.8) * 8,
      isRed: i % 2 === 1,
      isEven: i % 2 === 1,
    });
  }
  cords.push(
    `M ${CONSOLE_W - 8},16 ${rightPts.map((p, i) => `Q ${p.x - 8},${p.y - (i === 0 ? 22 : 34)} ${p.x},${p.y}`).join(' ')} Q ${CONSOLE_W - 16},${CONSOLE_H - 36} ${CONSOLE_W - 8},${CONSOLE_H - 16}`,
  );

  return { bulbs, cords };
}

const { bulbs: PERIMETER_BULBS, cords: PERIMETER_CORDS } = buildBulbs();

/**
 * Renders the draped perimeter C9 bulb frame around all four edges of the console.
 */
export function PerimeterLightsFrame() {
  return (
    <svg
      width={CONSOLE_W}
      height={CONSOLE_H}
      viewBox={`0 0 ${CONSOLE_W} ${CONSOLE_H}`}
      className="pointer-events-none absolute inset-0 z-30 block select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="snBulbGlowRed" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff453a" stopOpacity="0.68" />
          <stop offset="45%" stopColor="#dc2626" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="snBulbGlowWarm" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff7d6" stopOpacity="0.72" />
          <stop offset="45%" stopColor="#fde68a" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="snBulbGlassRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff948d" />
          <stop offset="38%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id="snBulbGlassWarm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="48%" stopColor="#fff4c4" />
          <stop offset="100%" stopColor="#e5b869" />
        </linearGradient>
      </defs>

      {/* Draped dark evergreen electrical cords */}
      {PERIMETER_CORDS.map((d, idx) => (
        <path
          key={`cord-${idx}`}
          d={d}
          fill="none"
          stroke="#13221c"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      ))}

      {/* Ribbed C9 teardrop bulbs with soft radial glow halos */}
      {PERIMETER_BULBS.map((b) => (
        <g
          key={b.id}
          transform={`translate(${b.x.toFixed(1)}, ${b.y.toFixed(1)}) rotate(${b.rotation.toFixed(1)})`}
        >
          <g className={b.isEven ? 'xmas-bulb-even' : 'xmas-bulb-odd'}>
            <circle
              cx="0"
              cy="17"
              r="24"
              fill={b.isRed ? 'url(#snBulbGlowRed)' : 'url(#snBulbGlowWarm)'}
            />
            {/* Evergreen socket & metallic collar */}
            <rect x="-4.5" y="-2" width="9" height="7" rx="1.4" fill="#182b23" />
            <rect x="-5.5" y="4" width="11" height="3" rx="1" fill="#2a4538" />
            {/* Pointed C9 ribbed teardrop glass */}
            <path
              d="M -5.8,7 C -8.6,12.2 -8.2,20.2 -3.4,26.2 C -1.2,28.8 1.2,28.8 3.4,26.2 C 8.2,20.2 8.6,12.2 5.8,7 Z"
              fill={b.isRed ? 'url(#snBulbGlassRed)' : 'url(#snBulbGlassWarm)'}
            />
            {/* Inner specular highlight */}
            <path
              d="M -3.1,10 C -4.6,13.6 -4.4,18.2 -2,22.2"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeOpacity="0.82"
            />
          </g>
        </g>
      ))}
    </svg>
  );
}
