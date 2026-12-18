/**
 * Grouped digital/Nixie readout component for T-minus clocks and numerical counters.
 * Renders each multi-digit group inside a single flush, theme-adaptive aperture
 * (recessed smoked CRT readout in NORAD-66, flat typography in Modern Mission Control,
 * brass-rimmed split-flap card in Cozy North Pole, frosted dark glass in Silent Night Tech)
 * with no awkward per-digit dome arches or protruding socket frames.
 */

interface NixieDisplayProps {
  /** String or numeric digits to render (e.g., "05" or "0000.0"). */
  value: string;
  /** Optional caption engraved below the readout. */
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  className?: string;
}

const GROUP_CLASSES: Record<NonNullable<NixieDisplayProps['size']>, string> = {
  sm: 'px-2 py-1 text-lg',
  md: 'px-3 py-1.5 text-2xl sm:text-3xl',
  lg: 'px-3.5 py-2 text-4xl sm:text-5xl',
  hero: 'min-w-[clamp(5.6rem,10.2vw,14.5rem)] px-3 py-2 text-[clamp(3.1rem,6.2vw,8.6rem)]',
};

/**
 * Renders twin glowing neon colon dots between Nixie digit groups.
 */
export function NixieColon({ hero = false }: { hero?: boolean }) {
  const dotCls = hero
    ? 'w-[clamp(0.45rem,0.7vw,0.95rem)] h-[clamp(0.45rem,0.7vw,0.95rem)]'
    : 'w-1.5 h-1.5';
  const gapCls = hero ? 'gap-[clamp(0.85rem,1.5vw,2.1rem)] pb-6' : 'gap-2 pb-4';

  return (
    <div aria-hidden="true" className={`flex flex-col items-center justify-center ${gapCls}`}>
      <span
        className={`rounded-full ${dotCls}`}
        style={{
          backgroundColor: 'var(--nixie-core)',
          boxShadow: '0 0 8px var(--nixie-core), 0 0 18px var(--nixie-glow)',
        }}
      />
      <span
        className={`rounded-full ${dotCls}`}
        style={{
          backgroundColor: 'var(--nixie-core)',
          boxShadow: '0 0 8px var(--nixie-core), 0 0 18px var(--nixie-glow)',
        }}
      />
    </div>
  );
}

/**
 * Renders a flush, grouped numeric readout for T-minus clocks and mission counters.
 */
export function NixieDisplay({
  value,
  label,
  size = 'md',
  className = '',
}: NixieDisplayProps) {
  const isHero = size === 'hero';

  return (
    <div className={`inline-flex flex-col items-center ${isHero ? 'gap-2' : 'gap-1'} ${className}`}>
      <div
        className={`nixie-group relative inline-flex items-center justify-center ${GROUP_CLASSES[size]}`}
      >
        {/* Split-flap hinge line (visible in Cozy North Pole theme only) */}
        <span aria-hidden="true" className="nixie-flap-seam" />
        <span className="font-mono-tech font-bold relative z-10 nixie-digit animate-nixie-breathe leading-none tracking-[0.04em]">
          {value}
        </span>
      </div>
      {label && (
        <span
          className={`font-display font-bold tracking-[0.2em] uppercase text-[var(--text-muted)] ${
            isHero ? 'text-[11px] sm:text-xs' : 'text-[9px] sm:text-[10px]'
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );
}
