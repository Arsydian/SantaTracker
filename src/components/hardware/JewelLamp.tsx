/**
 * Glowing beveled jewel indicator lamp used across console headers and Go/No-Go banks.
 */

export type LampColor = 'green' | 'amber' | 'red' | 'blue';

interface JewelLampProps {
  color?: LampColor;
  active?: boolean;
  pulse?: boolean;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const LAMP_PALETTE: Record<LampColor, { on: string; glow: string }> = {
  green: { on: '#4ADE80', glow: 'rgba(74, 222, 128, 0.78)' },
  amber: { on: '#F59E0B', glow: 'rgba(245, 158, 11, 0.78)' },
  red: { on: '#EF4444', glow: 'rgba(239, 68, 68, 0.85)' },
  blue: { on: '#38BDF8', glow: 'rgba(56, 189, 248, 0.78)' },
};

const SIZE_MAP: Record<NonNullable<JewelLampProps['size']>, string> = {
  sm: 'w-2.5 h-2.5',
  md: 'w-3.5 h-3.5',
  lg: 'w-4 h-4',
};

/**
 * Renders a chrome-beveled indicator jewel lamp.
 */
export function JewelLamp({
  color = 'green',
  active = true,
  pulse = false,
  size = 'md',
  label,
}: JewelLampProps) {
  const palette = LAMP_PALETTE[color];

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-block rounded-full border border-black/80 ring-1 ring-white/20 shrink-0 ${SIZE_MAP[size]} ${
          active && pulse ? 'animate-lamp-pulse' : ''
        }`}
        style={{
          background: active
            ? `radial-gradient(circle at 35% 30%, #ffffff 0%, ${palette.on} 45%, #111827 100%)`
            : 'radial-gradient(circle at 35% 30%, #4b5563 0%, #1f2937 65%, #090d12 100%)',
          boxShadow: active
            ? `0 0 8px ${palette.glow}, inset 0 1px 1px rgba(255,255,255,0.65)`
            : 'inset 0 1px 2px rgba(0,0,0,0.85)',
        }}
      />
      {label && (
        <span className="font-mono-tech text-[10px] tracking-wider uppercase text-[var(--text-muted)]">
          {label}
        </span>
      )}
    </span>
  );
}
