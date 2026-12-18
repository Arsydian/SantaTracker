/**
 * Reusable recessed 3D hardware chassis panel with machined corner screws,
 * riveted header nameplate, optional status jewel lamp, and flexible header slot.
 */

import type { ReactNode } from 'react';
import { JewelLamp, type LampColor } from './JewelLamp';

interface ConsolePanelProps {
  title: string;
  subtitle?: string;
  lampColor?: LampColor;
  lampActive?: boolean;
  lampPulse?: boolean;
  headerRight?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/**
 * Renders a 3D hardware console bay matching the NORAD-66 chassis aesthetic.
 */
export function ConsolePanel({
  title,
  subtitle,
  lampColor = 'green',
  lampActive = true,
  lampPulse = false,
  headerRight,
  className = '',
  bodyClassName = '',
  children,
}: ConsolePanelProps) {
  return (
    <section
      className={`hardware-panel hardware-screws rounded-lg flex flex-col min-h-0 p-3 ${className}`}
    >
      <header className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10 px-2">
        <div className="flex items-center gap-2 min-w-0">
          <JewelLamp color={lampColor} active={lampActive} pulse={lampPulse} size="sm" />
          <div className="min-w-0">
            <h2 className="font-display text-[11px] sm:text-xs font-extrabold tracking-[0.14em] uppercase truncate text-[var(--text-primary)]">
              {title}
            </h2>
            {subtitle && (
              <p className="font-mono-tech text-[10px] tracking-wider uppercase truncate text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
      </header>
      <div className={`flex-1 min-h-0 flex flex-col ${bodyClassName}`}>{children}</div>
    </section>
  );
}
