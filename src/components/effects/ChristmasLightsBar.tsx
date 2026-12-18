/**
 * Seamless full-width outdoor C9 Christmas lightbulb string hung beneath the header bar
 * with alternating twinkle parity when `Silent Night Tech` is active (ported from PhnxLabsDash).
 */

const BULB_PALETTE = [
  { fill: '#ff3b30' },
  { fill: '#ffb703' },
  { fill: '#10b981' },
  { fill: '#38bdf8' },
  { fill: '#fef3c7' },
] as const;

const BULB_SPACING = 52;
const BULB_COUNT = 60;
const STRAND_WIDTH = BULB_COUNT * BULB_SPACING;

const STRAND_BULBS = Array.from({ length: BULB_COUNT }, (_, idx) => {
  const palette = BULB_PALETTE[idx % BULB_PALETTE.length];
  const tilt = idx % 2 === 0 ? -5 + (idx % 3) : 4 - (idx % 2);
  return {
    idx,
    x: 26 + idx * BULB_SPACING,
    tilt,
    isEven: idx % 2 === 0,
    fill: palette.fill,
  };
});

const CORD_PATH = `${STRAND_BULBS.map((b, idx) =>
  idx === 0 ? `M 0,4 Q 13,9 ${b.x},4` : `Q ${b.x - BULB_SPACING / 2},10 ${b.x},4`,
).join(' ')} Q ${STRAND_WIDTH - 13},9 ${STRAND_WIDTH},4`;

/**
 * Renders an alternating twinkling strand of C9 teardrop bulbs along the bottom of the top bar.
 */
export function ChristmasLightsBar() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-full z-20 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        width={STRAND_WIDTH}
        height="34"
        viewBox={`0 0 ${STRAND_WIDTH} 34`}
        className="block h-[34px] w-[3120px] shrink-0"
        aria-hidden="true"
      >
        <title>Outdoor Christmas string lights</title>
        {/* Draped dark evergreen string cord */}
        <path d={CORD_PATH} fill="none" stroke="#1f2d27" strokeWidth="2" strokeLinecap="round" />
        {STRAND_BULBS.map((b) => (
          <g key={b.idx} transform={`translate(${b.x}, 4) rotate(${b.tilt})`}>
            {/* Evergreen socket cap & collar */}
            <rect x="-3" y="-1" width="6" height="5" rx="1" fill="#182a22" />
            <rect x="-3.5" y="3.5" width="7" height="2" rx="0.8" fill="#2a4035" />
            {/* Classic pointed C9 outdoor teardrop bulb (halo-free) */}
            <path
              d="M -4,5.5 C -5.8,9 -5.5,14.5 -2.6,18.2 C -1,20.2 1,20.2 2.6,18.2 C 5.5,14.5 5.8,9 4,5.5 Z"
              fill={b.fill}
              className={b.isEven ? 'xmas-bulb-even' : 'xmas-bulb-odd'}
            />
            {/* Crisp white glass specular reflection */}
            <path
              d="M -2.4,7.5 C -3.2,10.2 -3.1,13.3 -1.6,15.6"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.15"
              strokeLinecap="round"
              strokeOpacity="0.78"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
