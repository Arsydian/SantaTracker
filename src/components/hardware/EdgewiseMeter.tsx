/**
 * 1960s Apollo/NASA illuminated edgewise horizontal bar meter with graduated ticks.
 */

interface EdgewiseMeterProps {
  label: string;
  value: number;
  max?: number;
  readout: string;
  tone?: 'phosphor' | 'accent' | 'alert';
}

const TONE_FILL: Record<NonNullable<EdgewiseMeterProps['tone']>, string> = {
  phosphor: 'var(--phosphor)',
  accent: 'var(--accent)',
  alert: 'var(--alert)',
};

/**
 * Renders a recessed edgewise telemetry bar gauge with graduated scale divisions.
 */
export function EdgewiseMeter({
  label,
  value,
  max = 100,
  readout,
  tone = 'phosphor',
}: EdgewiseMeterProps) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(0.001, max)) * 100));
  const fill = TONE_FILL[tone];

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between font-mono-tech text-[10px]">
        <span className="text-[var(--text-muted)] tracking-wider">{label}</span>
        <span className="font-bold" style={{ color: fill }}>
          {readout}
        </span>
      </div>
      <div className="relative h-3 rounded-sm bg-black/75 border border-white/15 overflow-hidden shadow-inner">
        <div
          className="h-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${fill}, var(--accent))`,
            boxShadow: `0 0 10px ${fill}`,
          }}
        />
        {/* Graduated scale ticks */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none flex justify-between px-2"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="w-px h-full bg-black/45" />
          ))}
        </div>
      </div>
    </div>
  );
}
