/**
 * Engraved brushed-aluminum riveted nameplates and realistic slotted pan-head screws
 * for the 1960s NORAD-66 console panel bays.
 */

interface RivetedPlaqueProps {
  text: string;
  size?: 'lg' | 'sm';
  className?: string;
}

/**
 * Renders a beveled brushed-silver engraved station plaque with side metallic rivets.
 */
export function RivetedPlaque({ text, size = 'sm', className = '' }: RivetedPlaqueProps) {
  const isLg = size === 'lg';
  return (
    <div
      className={`inline-flex items-center justify-center gap-3 select-none border border-[#56605a] ${
        isLg ? 'px-5 py-1.5 rounded-[3px]' : 'px-3.5 py-1 rounded-[2px]'
      } ${className}`}
      style={{
        background: 'linear-gradient(180deg, #e1e5e2 0%, #c4cbc7 52%, #aeb6b1 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -1px 0 rgba(0,0,0,0.22), 0 2px 4px rgba(0,0,0,0.42)',
      }}
    >
      <RivetDot />
      <span
        className={`font-display font-extrabold uppercase text-[#141a17] whitespace-nowrap ${
          isLg ? 'text-[22px] tracking-[0.06em] leading-none' : 'text-[13px] tracking-[0.09em] leading-none'
        }`}
      >
        {text}
      </span>
      <RivetDot />
    </div>
  );
}

function RivetDot() {
  return (
    <span
      aria-hidden="true"
      className="w-[7px] h-[7px] rounded-full shrink-0 border border-[#5b635f]"
      style={{
        background: 'radial-gradient(circle at 32% 30%, #f1f5f3 0%, #99a19c 65%, #5b635f 100%)',
        boxShadow: '0 1px 1px rgba(0,0,0,0.45)',
      }}
    />
  );
}

interface SlottedScrewProps {
  angle?: number;
  size?: number;
  className?: string;
}

/**
 * Renders a small slotted chrome pan-head machine screw for instrument panel corners.
 */
export function SlottedScrew({ angle = 32, size = 14, className = '' }: SlottedScrewProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`pointer-events-none select-none shrink-0 ${className}`}
      style={{ filter: 'drop-shadow(0 1px 1.5px rgba(0,0,0,0.55))' }}
    >
      <defs>
        <radialGradient id="noradScrewHead" cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#eff3f0" />
          <stop offset="55%" stopColor="#a7b0ab" />
          <stop offset="100%" stopColor="#5b635f" />
        </radialGradient>
      </defs>
      <circle cx="8" cy="8" r="6.8" fill="url(#noradScrewHead)" stroke="#3f4642" strokeWidth="1" />
      <g transform={`rotate(${angle} 8 8)`}>
        <line x1="2.8" y1="8" x2="13.2" y2="8" stroke="#222825" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="2.8" y1="8.7" x2="13.2" y2="8.7" stroke="rgba(255,255,255,0.35)" strokeWidth="0.6" />
      </g>
    </svg>
  );
}
