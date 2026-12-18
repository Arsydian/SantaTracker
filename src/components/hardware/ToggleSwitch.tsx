/**
 * Tactile 1960s metallic toggle switch for CRT patina, tape transport, and settings controls.
 */

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

/**
 * Renders a hardware-styled rocker/toggle switch with accessible ARIA semantics.
 */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 py-1.5 px-2.5 rounded-md bg-black/25 border border-[var(--panel-border)] hover:border-[var(--border-strong)] transition-colors text-left disabled:opacity-45 cursor-pointer"
    >
      <div className="min-w-0">
        <div className="font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] truncate">
          {label}
        </div>
        {description && (
          <div className="text-[11px] text-[var(--text-muted)] leading-snug">{description}</div>
        )}
      </div>

      {/* Physical metallic toggle housing */}
      <div
        className={`relative w-11 h-6 rounded-full border shrink-0 transition-colors ${
          checked
            ? 'bg-emerald-950/80 border-emerald-400/50'
            : 'bg-zinc-900/90 border-white/15'
        }`}
        style={{
          boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.85)',
        }}
      >
        <span
          className={`absolute top-0.5 w-4.5 h-4.5 rounded-full transition-transform duration-150 border border-white/30 ${
            checked ? 'translate-x-5.5 bg-[var(--phosphor)]' : 'translate-x-0.5 bg-zinc-400'
          }`}
          style={{
            boxShadow: checked
              ? '0 0 8px var(--phosphor-glow), inset 0 1px 1px rgba(255,255,255,0.6)'
              : '0 2px 4px rgba(0,0,0,0.7), inset 0 1px 1px rgba(255,255,255,0.5)',
          }}
        />
      </div>
    </button>
  );
}
