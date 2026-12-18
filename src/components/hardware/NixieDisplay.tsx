/**
 * Multi-digit glowing Nixie tube display component with smoked glass dome,
 * fine wire anode mesh, ceramic socket base, dim ghost cathode `8`, and glowing filament digits.
 * Adapts visually across themes (Nixie glass dome in NORAD-66, split-flap in Cozy North Pole,
 * frameless LED/frosted tiles in Modern Mission & Silent Night Tech).
 */

interface NixieDisplayProps {
  /** String or numeric digits to render (e.g., "05" or "1234.5"). */
  value: string;
  /** Optional caption engraved below the tube bank. */
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<NixieDisplayProps['size']>, string> = {
  sm: 'w-6 h-9 text-lg',
  md: 'w-9 h-13 text-2xl',
  lg: 'w-12 h-18 text-4xl',
  hero: 'w-[clamp(2.8rem,5.2vw,7.4rem)] h-[clamp(5.1rem,9.6vw,13.6rem)] text-[clamp(2.7rem,5.6vw,8rem)]',
};

/**
 * Renders twin glowing neon colon dots between Nixie digit groups.
 */
export function NixieColon({ hero = false }: { hero?: boolean }) {
  const dotCls = hero
    ? 'w-[clamp(0.45rem,0.7vw,0.95rem)] h-[clamp(0.45rem,0.7vw,0.95rem)]'
    : 'w-1.5 h-1.5';
  const gapCls = hero ? 'gap-[clamp(0.75rem,1.4vw,2rem)] pb-6' : 'gap-2 pb-4';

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
 * Renders a bank of glowing Nixie tubes for T-minus clocks and numerical counters.
 */
export function NixieDisplay({
  value,
  label,
  size = 'md',
  className = '',
}: NixieDisplayProps) {
  const chars = value.split('');
  const isHero = size === 'hero';

  return (
    <div className={`inline-flex flex-col items-center ${isHero ? 'gap-2' : 'gap-1'} ${className}`}>
      <div className={`flex items-end ${isHero ? 'gap-1.5 sm:gap-2' : 'gap-1'}`}>
        {chars.map((ch, idx) => {
          if (ch === ':' || ch === '.' || ch === '-' || ch === ' ') {
            return (
              <span
                key={`sep-${idx}`}
                className="font-mono-tech font-bold text-xl sm:text-3xl px-0.5 nixie-digit opacity-85 self-center"
              >
                {ch}
              </span>
            );
          }
          return (
            <div key={`tube-${idx}`} className="flex flex-col items-center">
              <div
                className={`nixie-tube flex items-center justify-center relative ${SIZE_CLASSES[size]}`}
              >
                {/* Unlit background cathode ghost digit */}
                <span
                  aria-hidden="true"
                  className="font-mono-tech font-bold absolute inset-0 flex items-center justify-center text-white/[0.045] select-none"
                >
                  8
                </span>
                {/* Split-flap hinge line (visible in Cozy North Pole theme) */}
                <span aria-hidden="true" className="nixie-flap-seam" />
                {/* Active glowing filament */}
                <span className="font-mono-tech font-bold relative z-10 nixie-digit animate-nixie-breathe leading-none">
                  {ch}
                </span>
              </div>
              {/* Ceramic/steel tube base socket (visible in NORAD-66) */}
              <div
                aria-hidden="true"
                className={`nixie-socket ${isHero ? 'w-[92%] h-2.5' : 'w-[88%] h-1.5'}`}
              />
            </div>
          );
        })}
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
