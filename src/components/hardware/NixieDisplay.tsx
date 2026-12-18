/**
 * Multi-digit glowing Nixie tube display component with smoked glass dome,
 * fine wire anode mesh, dim ghost cathode `8`, and glowing orange/themed filament digits.
 */

interface NixieDisplayProps {
  /** String or numeric digits to render (e.g., "05" or "12:45"). */
  value: string;
  /** Optional caption engraved below the tube bank. */
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<NixieDisplayProps['size']>, string> = {
  sm: 'w-6 h-9 text-lg rounded',
  md: 'w-8 h-12 text-2xl rounded-md',
  lg: 'w-11 h-16 text-4xl rounded-md',
  xl: 'w-14 h-22 text-5xl 2xl:w-16 2xl:h-24 2xl:text-6xl rounded-lg',
};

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

  return (
    <div className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <div className="flex items-center gap-1">
        {chars.map((ch, idx) => {
          if (ch === ':' || ch === '.' || ch === '-' || ch === ' ') {
            return (
              <span
                key={`sep-${idx}`}
                className="font-mono-tech font-bold text-xl sm:text-2xl px-0.5 nixie-digit opacity-85"
              >
                {ch}
              </span>
            );
          }
          return (
            <div
              key={`tube-${idx}`}
              className={`nixie-tube flex items-center justify-center relative ${SIZE_CLASSES[size]}`}
            >
              {/* Unlit background cathode ghost digit */}
              <span
                aria-hidden="true"
                className="font-mono-tech font-bold absolute inset-0 flex items-center justify-center text-white/[0.045] select-none"
              >
                8
              </span>
              {/* Active glowing filament */}
              <span className="font-mono-tech font-bold relative z-10 nixie-digit animate-nixie-breathe leading-none">
                {ch}
              </span>
            </div>
          );
        })}
      </div>
      {label && (
        <span className="font-display text-[9px] sm:text-[10px] font-bold tracking-[0.18em] uppercase text-[var(--text-muted)]">
          {label}
        </span>
      )}
    </div>
  );
}
