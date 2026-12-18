/**
 * Toggleable scrolling 1960s Teletype Dispatch Strip running along the bottom bezel.
 */

import type { DispatchEvent } from '../../types/telemetry';

interface TeletypeStripProps {
  events: DispatchEvent[];
  chromeHidden: boolean;
}

/**
 * Renders an endless seamless ticker of station telemetry and NORAD dispatches.
 */
export function TeletypeStrip({ events, chromeHidden }: TeletypeStripProps) {
  const items = events.slice(0, 14);
  if (items.length === 0) return null;

  const renderChunk = (prefix: string) =>
    items.map((ev) => {
      const time = ev.timestampIso.slice(11, 19);
      const badgeColor =
        ev.severity === 'alert'
          ? 'text-red-400'
          : ev.severity === 'notice'
            ? 'text-[var(--accent)]'
            : 'text-[var(--phosphor)]';
      return (
        <span key={`${prefix}-${ev.id}`} className="inline-flex items-center gap-2 mr-8">
          <span className="text-[var(--text-muted)]">[{time}Z]</span>
          <span className={`font-bold ${badgeColor}`}>{ev.channel}:</span>
          <span className="text-[var(--text-primary)]">{ev.message}</span>
          <span className="text-[var(--text-muted)] opacity-50">///</span>
        </span>
      );
    });

  return (
    <footer
      className={`relative z-20 mx-3 mb-2 px-3 py-1 rounded-md border border-[var(--panel-border)] bg-black/55 backdrop-blur-sm overflow-hidden shrink-0 flex items-center gap-3 transition-opacity duration-300 ${
        chromeHidden ? 'opacity-75' : 'opacity-100'
      }`}
    >
      <span className="label-plate px-2 py-0.5 rounded font-display text-[9px] font-extrabold tracking-[0.18em] uppercase shrink-0">
        TELETYPE
      </span>
      <div className="flex-1 overflow-hidden relative">
        <div className="animate-ticker font-mono-tech text-[11px] tracking-wide">
          <div className="flex items-center">{renderChunk('a')}</div>
          <div className="flex items-center" aria-hidden="true">
            {renderChunk('b')}
          </div>
        </div>
      </div>
    </footer>
  );
}
