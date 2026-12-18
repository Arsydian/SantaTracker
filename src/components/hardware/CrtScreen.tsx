/**
 * Recessed CRT phosphor glass bezel wrapper with toggleable scanlines,
 * phosphor bloom, curved glass glare, and corner vignette layers.
 */

import type { ReactNode } from 'react';

interface CrtScreenProps {
  className?: string;
  children: ReactNode;
}

/**
 * Wraps telemetry readouts or Canvas scopes in a 3D recessed CRT bezel.
 * Individual patina overlays respond automatically to `data-crt-*` root attributes.
 */
export function CrtScreen({ className = '', children }: CrtScreenProps) {
  return (
    <div className={`crt-bezel rounded-md relative flex flex-col min-h-0 ${className}`}>
      <div className="relative z-10 flex-1 min-h-0 flex flex-col">{children}</div>
      <div className="crt-overlay-scanlines" aria-hidden="true" />
      <div className="crt-overlay-glare" aria-hidden="true" />
      <div className="crt-overlay-vignette" aria-hidden="true" />
    </div>
  );
}
