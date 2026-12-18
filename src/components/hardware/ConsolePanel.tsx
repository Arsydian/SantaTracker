/**
 * Reusable 3D console panel supporting distinct theme architectures:
 * - NORAD-66: 1960s riveted military rackmount panel with 4 slotted corner screws
 * - Modern Mission Control: Sleek glass panel with glowing cyan HUD L-bracket reticles
 * - Cozy North Pole: Walnut & double-bevel brushed brass molding with domed brass rivets
 * - Silent Night Tech: Charcoal matte-glass card with wavy top snowdrift cap & frosted corner rime ice
 */

import { useId, type ReactNode } from 'react';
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
  const uid = useId().replace(/:/g, '');
  const frostFilterId = `frost-${uid}`;
  const frostMaskId = `frost-mask-${uid}`;

  return (
    <section className={`hardware-panel flex flex-col min-h-0 p-3 relative ${className}`}>
      {/* Silent Night Tech: Wavy organic snowdrift cap resting along the top edge */}
      <div
        aria-hidden="true"
        className="theme-snow-cap pointer-events-none absolute -top-[7px] inset-x-3.5 h-[11px] z-30"
      >
        <svg viewBox="0 0 400 14" preserveAspectRatio="none" className="w-full h-full block">
          <defs>
            <linearGradient id={`snowCap-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#dbeafe" />
              <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d="M 4 11 C 22 4, 38 9, 58 6 C 78 3, 98 10, 124 6 C 150 2, 174 8, 202 5 C 232 2, 256 9, 286 5 C 314 1, 342 8, 368 5 C 382 3, 392 7, 396 11 L 396 13 L 4 13 Z"
            fill={`url(#snowCap-${uid})`}
          />
        </svg>
      </div>

      {/* Silent Night Tech: Crystalline rime frost texture inside bottom & right corners */}
      <div
        aria-hidden="true"
        className="theme-frost-corners pointer-events-none absolute inset-0 overflow-hidden z-20 rounded-[inherit]"
      >
        <svg className="w-full h-full block" preserveAspectRatio="none">
          <defs>
            <filter id={frostFilterId} x="0%" y="0%" width="100%" height="100%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.16"
                numOctaves="4"
                seed="7"
                result="noise"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.92  0 0 0 0 0.96  0 0 0 0 1  0 0 0 0.45 -0.14"
                in="noise"
              />
            </filter>
            <radialGradient id={`fg-bl-${uid}`} cx="0%" cy="100%" r="48%">
              <stop offset="0%" stopColor="white" stopOpacity="0.95" />
              <stop offset="55%" stopColor="white" stopOpacity="0.32" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`fg-br-${uid}`} cx="100%" cy="100%" r="52%">
              <stop offset="0%" stopColor="white" stopOpacity="0.95" />
              <stop offset="55%" stopColor="white" stopOpacity="0.34" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`fg-tr-${uid}`} cx="100%" cy="0%" r="36%">
              <stop offset="0%" stopColor="white" stopOpacity="0.65" />
              <stop offset="60%" stopColor="white" stopOpacity="0.15" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id={frostMaskId}>
              <rect x="0" y="0" width="100%" height="100%" fill="black" />
              <rect x="0" y="0" width="100%" height="100%" fill={`url(#fg-bl-${uid})`} />
              <rect x="0" y="0" width="100%" height="100%" fill={`url(#fg-br-${uid})`} />
              <rect x="0" y="0" width="100%" height="100%" fill={`url(#fg-tr-${uid})`} />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            filter={`url(#${frostFilterId})`}
            mask={`url(#${frostMaskId})`}
          />
        </svg>
      </div>

      {/* Modern Mission Control: Glowing cyan L-bracket corner reticles */}
      <div aria-hidden="true" className="theme-hud-brackets pointer-events-none">
        <span className="hud-corner hud-tl" />
        <span className="hud-corner hud-tr" />
        <span className="hud-corner hud-bl" />
        <span className="hud-corner hud-br" />
      </div>

      {/* NORAD-66 & Cozy North Pole: 4 machined corner screws / brass rivets */}
      <div aria-hidden="true" className="theme-corner-screws pointer-events-none">
        <span className="corner-screw screw-tl" />
        <span className="corner-screw screw-tr" />
        <span className="corner-screw screw-bl" />
        <span className="corner-screw screw-br" />
      </div>

      <header className="relative z-10 flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10 px-2">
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
      <div className={`relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
}
