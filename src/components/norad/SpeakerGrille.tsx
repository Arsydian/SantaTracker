/**
 * Chrome-beveled perforated Audio Monitor speaker grille with physical MUTE switch
 * and jewel status lamp for the lower-right NORAD Station 04 bay.
 */

import { JewelLamp } from '../hardware/JewelLamp';

interface SpeakerGrilleProps {
  isMuted: boolean;
  isPlaying: boolean;
  onToggleMute: () => void;
}

/**
 * Renders the circular brushed-chrome perforated speaker grille paired with MUTE toggle.
 */
export function SpeakerGrille({ isMuted, isPlaying, onToggleMute }: SpeakerGrilleProps) {
  return (
    <div className="w-full h-full px-4 py-2 flex items-center justify-between gap-4 select-none">
      {/* Perforated Chrome Speaker */}
      <div className="flex flex-col items-center gap-1.5">
        <span className="font-display text-[11px] font-extrabold tracking-[0.1em] uppercase text-[#171d1a]">
          AUDIO MONITOR
        </span>

        <div
          className="relative rounded-full p-[9px] flex items-center justify-center"
          style={{
            width: 174,
            height: 174,
            background: 'linear-gradient(145deg, #e0e5e2 0%, #8e9692 50%, #525955 100%)',
            boxShadow:
              'inset 0 2px 3px rgba(255,255,255,0.68), inset 0 -3px 6px rgba(0,0,0,0.45), 0 8px 18px rgba(0,0,0,0.48)',
          }}
        >
          <div
            className="relative w-full h-full rounded-full overflow-hidden border-[3px] border-[#1f2421]"
            style={{
              backgroundColor: '#2a302d',
              backgroundImage:
                'radial-gradient(#0b0e0c 2.2px, transparent 2.4px), radial-gradient(#0b0e0c 2.2px, #353c38 2.4px)',
              backgroundSize: '10px 10px',
              backgroundPosition: '0 0, 5px 5px',
              boxShadow: 'inset 0 8px 18px rgba(0,0,0,0.85)',
            }}
          >
            {/* Subtle speaker cone silhouette behind mesh */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.1) 52%, rgba(0,0,0,0.55) 100%)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Physical Mute Switch + Status Lamp */}
      <div className="flex flex-col items-center justify-center gap-3 pr-2">
        <span className="font-display text-[10px] font-extrabold tracking-[0.09em] uppercase text-[#171d1a] text-center leading-tight">
          SPKR
          <br />
          MONITOR
        </span>

        <button
          type="button"
          onClick={onToggleMute}
          role="switch"
          aria-checked={!isMuted}
          aria-label={isMuted ? 'Unmute Audio Monitor' : 'Mute Audio Monitor'}
          className="relative w-[38px] h-[64px] rounded-[4px] border border-[#323935] p-1 flex flex-col items-center justify-between cursor-pointer"
          style={{
            background: 'linear-gradient(180deg, #4b524e 0%, #242926 100%)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 8px rgba(0,0,0,0.5)',
          }}
        >
          <span className="font-display text-[7.5px] font-bold text-emerald-200 tracking-wider">
            ON
          </span>
          <span
            className={`w-[22px] h-[22px] rounded-full border border-white/40 transition-transform duration-150 ${
              !isMuted ? '-translate-y-1.5' : 'translate-y-1.5'
            }`}
            style={{
              background: 'radial-gradient(circle at 35% 30%, #f1f5f3 0%, #98a09b 65%, #4a514d 100%)',
              boxShadow: '0 3px 6px rgba(0,0,0,0.75)',
            }}
          />
          <span className="font-display text-[7.5px] font-bold text-red-200 tracking-wider">
            MUTE
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <JewelLamp
            color={isMuted ? 'red' : isPlaying ? 'green' : 'amber'}
            active
            size="sm"
          />
          <span className="font-mono-tech text-[10px] font-bold uppercase text-[#1c231f]">
            {isMuted ? 'MUTED' : isPlaying ? 'LIVE' : 'IDLE'}
          </span>
        </div>
      </div>
    </div>
  );
}
