/**
 * Flashing "SLEIGH INBOUND" proximity alert strip displayed when SLEIGH-01 enters
 * the user's configured proximity interrupt radius.
 */

import { formatDurationCompact } from '../../lib/mission';
import { JewelLamp } from '../hardware/JewelLamp';

interface ProximityBannerProps {
  distanceNm: number;
  etaSec: number | null;
  isSimulated: boolean;
  onDismiss: () => void;
}

/**
 * Renders a silent high-contrast amber/red hardware warning strip with dismiss control.
 */
export function ProximityBanner({
  distanceNm,
  etaSec,
  isSimulated,
  onDismiss,
}: ProximityBannerProps) {
  return (
    <div
      role="alert"
      className="mx-3 mt-2 px-3 py-1.5 rounded-md border border-red-400/70 bg-gradient-to-r from-red-950/90 via-amber-950/85 to-red-950/90 shadow-[0_0_24px_rgba(239,68,68,0.45)] flex items-center justify-between gap-4 shrink-0"
    >
      <div className="flex items-center gap-3 min-w-0">
        <JewelLamp color="red" active pulse size="lg" />
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-display text-xs font-extrabold tracking-[0.18em] uppercase text-red-200">
            SLEIGH INBOUND ALERT {isSimulated ? '(SIMULATED)' : ''}
          </span>
          <span className="font-mono-tech text-xs font-bold text-amber-200">
            RANGE: {Math.round(distanceNm)} NM • ETA {formatDurationCompact(etaSec)}
          </span>
          <span className="font-mono-tech text-[11px] text-red-100/80 hidden md:inline">
            WALL CYCLE PAUSED — LOCKED TO LOCAL SECTOR RADAR
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        className="tactile-btn px-2.5 py-1 rounded bg-black/55 text-[10px] font-display font-bold tracking-widest uppercase text-amber-200 shrink-0 cursor-pointer"
      >
        DISMISS / RESUME CYCLE
      </button>
    </div>
  );
}
