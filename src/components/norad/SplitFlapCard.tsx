/**
 * Vintage 1960s Solari-style mechanical split-flap status display card for the
 * NORAD Station 04 top header strip (`SYSTEM:`, `MODE:`, `SECTOR:`).
 */

export type SplitFlapTone = 'green' | 'amber' | 'red' | 'white';

interface SplitFlapCardProps {
  value: string;
  tone?: SplitFlapTone;
  minWidth?: number;
}

const TONE_COLORS: Record<SplitFlapTone, string> = {
  green: '#86efac',
  amber: '#ffcb77',
  red: '#fca5a5',
  white: '#f3f6f4',
};

/**
 * Renders an animated split-flap card housing with horizontal hinge seam and pivot notches.
 */
export function SplitFlapCard({ value, tone = 'white', minWidth = 112 }: SplitFlapCardProps) {
  return (
    <span
      style={{
        minWidth,
        background: 'linear-gradient(180deg, #212724 0%, #161a18 49%, #0e1110 50%, #141816 100%)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -2px 3px rgba(0,0,0,0.7), 0 2px 4px rgba(0,0,0,0.48)',
      }}
      className="relative inline-flex items-center justify-center h-[28px] px-3 rounded-[3px] border border-[#3a423e] overflow-hidden select-none"
    >
      {/* Left and right mechanical hinge pivot notches */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-[5px] bg-[#646e68] rounded-r-[1px]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-[5px] bg-[#646e68] rounded-l-[1px]"
      />

      {/* Animated value (re-keys on change to play hinge flip) */}
      <span
        key={value}
        style={{ color: TONE_COLORS[tone] }}
        className="animate-split-flap relative z-10 font-mono-tech text-[13px] font-bold tracking-[0.06em] uppercase whitespace-nowrap leading-none"
      >
        {value}
      </span>

      {/* Crisp 1px horizontal split-flap seam across vertical center */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-[0.5px] h-[1px] bg-black/80 z-20"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 translate-y-[0.5px] h-[1px] bg-white/[0.06] z-20"
      />
    </span>
  );
}
