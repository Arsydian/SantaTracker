/**
 * Reusable 3D console panel supporting distinct theme architectures:
 * - NORAD-66: 1960s riveted gunmetal military panel with 4 slotted corner screws
 * - Modern Mission Control: Pure black SpaceX-style card with 1px hairline border & vertical cyan `|` title bar
 * - Cozy North Pole: Aged oiled walnut bay with antique brass corner rivets
 * - Silent Night Tech: Frosted midnight glass card with pure-CSS snow cap & 4-corner crystalline rime frost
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
 * Renders a theme-adaptive hardware or frosted-glass console bay.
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
    <section className={`hardware-panel flex flex-col min-h-0 p-3 relative ${className}`}>
      {/* NORAD-66 & Cozy North Pole: 4 machined corner screws / antique brass rivets */}
      <div aria-hidden="true" className="theme-corner-screws pointer-events-none">
        <span className="corner-screw screw-tl" />
        <span className="corner-screw screw-tr" />
        <span className="corner-screw screw-bl" />
        <span className="corner-screw screw-br" />
      </div>

      <header className="relative z-10 flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10 px-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Modern Mission Control: SpaceX-style vertical cyan bar `|` */}
          <span aria-hidden="true" className="theme-spacex-bar shrink-0" />
          {/* Classic hardware jewel lamp (hidden in SpaceX UI) */}
          <span className="theme-header-lamp shrink-0">
            <JewelLamp color={lampColor} active={lampActive} pulse={lampPulse} size="sm" />
          </span>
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
      <div className={`relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
}
