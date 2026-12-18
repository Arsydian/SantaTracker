/**
 * Stepped analog rotary selector switch (used for radar range 25/50/100/250 NM).
 */

interface RotaryOption<T extends string | number> {
  value: T;
  label: string;
}

interface RotarySwitchProps<T extends string | number> {
  label: string;
  options: readonly RotaryOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Renders a tactile rotary dial with clickable stepped positions and rotating pointer.
 */
export function RotarySwitch<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: RotarySwitchProps<T>) {
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  // Spread positions from -54 deg to +54 deg.
  const stepSpan = options.length > 1 ? 108 / (options.length - 1) : 0;
  const pointerDeg = -54 + activeIdx * stepSpan;

  const cycleNext = () => {
    const nextIdx = (activeIdx + 1) % options.length;
    onChange(options[nextIdx].value);
  };

  return (
    <div className="flex flex-col items-center gap-1.5 p-2 rounded-md bg-black/25 border border-[var(--panel-border)]">
      <span className="font-display text-[9px] font-bold tracking-[0.16em] uppercase text-[var(--text-muted)]">
        {label}
      </span>

      <div className="flex items-center gap-2.5">
        {/* Clickable knurled knob */}
        <button
          type="button"
          onClick={cycleNext}
          title={`Cycle ${label}`}
          className="relative w-11 h-11 rounded-full border border-white/20 flex items-center justify-center cursor-pointer"
          style={{
            background:
              'radial-gradient(circle at 35% 30%, #4b5563 0%, #1f2937 60%, #090d12 100%)',
            boxShadow:
              '0 4px 10px rgba(0,0,0,0.75), inset 0 1px 1px rgba(255,255,255,0.35)',
          }}
        >
          <span
            className="absolute inset-0 flex justify-center pt-1.5 transition-transform duration-150"
            style={{ transform: `rotate(${pointerDeg}deg)` }}
          >
            <span className="w-1 h-3 rounded-full bg-[var(--accent)] shadow-[0_0_6px_var(--accent)]" />
          </span>
        </button>

        {/* Detent buttons */}
        <div className="grid grid-cols-2 gap-1">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`tactile-btn px-1.5 py-0.5 rounded font-mono-tech text-[10px] font-semibold cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                    : 'bg-black/40 text-[var(--text-muted)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
