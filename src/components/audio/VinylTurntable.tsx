/**
 * 1940s/50s Walnut & Brass Phonograph / Turntable (Model NP-48) rendered in the
 * Cozy North Pole theme instead of a 1960s tape reel machine.
 * Features a spinning 12-inch microgroove vinyl LP, animated S-shaped brass tonearm,
 * warm glowing glass vacuum tubes, woven vintage speaker grille, and brass transport controls.
 */

import { ConsolePanel } from '../hardware/ConsolePanel';
import { JewelLamp } from '../hardware/JewelLamp';
import type { UseYouTubePlayerReturn } from '../../hooks/useYouTubePlayer';

interface VinylTurntableProps {
  player: UseYouTubePlayerReturn;
  onOpenSettings: () => void;
}

/**
 * Renders the Cozy North Pole vintage vinyl turntable and tube amplifier cabinet.
 */
export function VinylTurntable({ player, onOpenSettings }: VinylTurntableProps) {
  const spinning = player.isPlaying && !player.isBuffering;

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Left: Walnut & Brass Turntable Platter (Cols 1-8, Rows 1-12) */}
      <ConsolePanel
        title="NORTH POLE PHONOGRAPH • MODEL NP-48"
        subtitle={
          player.playlistId
            ? `VINYL LP PROGRAM LOCKED: ${player.playlistId}`
            : 'SELECT A YOUTUBE MUSIC PLAYLIST IN SETTINGS TO DROP THE NEEDLE'
        }
        lampColor={spinning ? 'green' : player.playlistId ? 'amber' : 'red'}
        lampPulse={spinning}
        className="col-span-12 lg:col-span-8 row-span-12"
        headerRight={
          <span className="brass-plaque px-2.5 py-0.5 rounded font-mono-tech text-[10px] font-bold">
            {spinning ? '33⅓ RPM • PLAYING' : player.playlistId ? 'ARM PARKED' : 'NO RECORD'}
          </span>
        }
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
          {/* Turntable Plinth Surface */}
          <div className="flex-[1.7] min-h-0 rounded-lg border border-amber-500/35 bg-black/35 px-4 py-2 flex items-center justify-center relative overflow-hidden">
            {/* Turntable 12" Vinyl Platter */}
            <div className="relative w-[clamp(13.5rem,25vw,27rem)] aspect-square flex items-center justify-center">
              {/* Brass strobe-dot platter rim */}
              <div
                className="absolute inset-0 rounded-full border-4 border-amber-600/70"
                style={{
                  background:
                    'radial-gradient(circle, #181410 68%, #9a7432 88%, #593e16 100%)',
                  boxShadow:
                    '0 12px 30px rgba(0,0,0,0.85), inset 0 2px 6px rgba(255,235,180,0.35)',
                }}
              />

              {/* Spinning 12-inch Black Microgroove Vinyl LP */}
              <svg
                viewBox="0 0 240 240"
                className={`relative z-10 w-[93%] h-[93%] drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)] ${
                  spinning ? 'animate-reel-spin' : ''
                }`}
              >
                <defs>
                  <radialGradient id="vinylGrooves" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#141414" />
                    <stop offset="45%" stopColor="#09090b" />
                    <stop offset="75%" stopColor="#1c1c20" />
                    <stop offset="100%" stopColor="#050507" />
                  </radialGradient>
                </defs>

                {/* Outer LP vinyl disc */}
                <circle cx="120" cy="120" r="116" fill="url(#vinylGrooves)" stroke="#27272a" strokeWidth="1.2" />

                {/* Microgroove concentric rings */}
                {[106, 98, 90, 82, 74, 66, 58, 50].map((r) => (
                  <circle
                    key={r}
                    cx="120"
                    cy="120"
                    r={r}
                    fill="none"
                    stroke="rgba(255,255,255,0.065)"
                    strokeWidth="0.7"
                  />
                ))}

                {/* Diagonal specular vinyl sheen wedges */}
                <path
                  d="M 120 120 L 36 36 A 116 116 0 0 1 92 8 Z"
                  fill="rgba(255,255,255,0.07)"
                />
                <path
                  d="M 120 120 L 204 204 A 116 116 0 0 1 148 232 Z"
                  fill="rgba(255,255,255,0.06)"
                />

                {/* Vintage Crimson & Gold Center Record Label */}
                <circle cx="120" cy="120" r="38" fill="#881337" stroke="#d4a24c" strokeWidth="2" />
                <circle cx="120" cy="120" r="33" fill="none" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="0.8" />
                <text
                  x="120"
                  y="102"
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="6.5"
                  fontFamily="Archivo, sans-serif"
                  fontWeight="800"
                  letterSpacing="1.2"
                >
                  NORTH POLE
                </text>
                <text
                  x="120"
                  y="110"
                  textAnchor="middle"
                  fill="#fef3c7"
                  fontSize="4.8"
                  fontFamily="Source Code Pro, monospace"
                >
                  HI-FI 33⅓ RPM
                </text>
                <text
                  x="120"
                  y="138"
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="5.5"
                  fontFamily="Archivo, sans-serif"
                  fontWeight="700"
                >
                  HOLIDAY CLASSICS
                </text>
                {/* Brass center spindle */}
                <circle cx="120" cy="120" r="4.8" fill="#e5c158" stroke="#451a03" strokeWidth="1" />
              </svg>
            </div>

            {/* Animated S-Shaped Brass Tonearm (pivots onto vinyl groove when playing) */}
            <div
              className="absolute top-3 right-6 sm:right-12 w-36 h-56 pointer-events-none z-20"
              style={{
                transformOrigin: '104px 36px',
                transform: spinning ? 'rotate(24deg)' : 'rotate(2deg)',
                transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <svg viewBox="0 0 140 220" className="w-full h-full drop-shadow-[0_6px_8px_rgba(0,0,0,0.85)]">
                {/* Gimbal base ring */}
                <circle cx="104" cy="36" r="22" fill="#29170e" stroke="#c89b3c" strokeWidth="2.5" />
                <circle cx="104" cy="36" r="13" fill="#b4862e" stroke="#451a03" strokeWidth="1.5" />
                {/* Counterweight cylinder */}
                <rect x="94" y="6" width="20" height="16" rx="3" fill="#d4a24c" stroke="#451a03" strokeWidth="1" />
                {/* S-shaped brass tonearm tube */}
                <path
                  d="M 104 36 C 104 82, 82 108, 76 138 C 72 158, 66 172, 54 184"
                  fill="none"
                  stroke="#e5c158"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 104 36 C 104 82, 82 108, 76 138 C 72 158, 66 172, 54 184"
                  fill="none"
                  stroke="#fef3c7"
                  strokeWidth="1.4"
                  strokeOpacity="0.65"
                />
                {/* Angled headshell & cartridge */}
                <g transform="translate(51, 184) rotate(24)">
                  <rect x="-7" y="-2" width="14" height="22" rx="2" fill="#1c1917" stroke="#d4a24c" strokeWidth="1.2" />
                  <circle cx="0" cy="18" r="2" fill="#fde68a" />
                </g>
              </svg>
            </div>

            {/* Bottom-left brass speed badge */}
            <div className="absolute bottom-2.5 left-3 flex items-center gap-2">
              <JewelLamp color="amber" active={Boolean(player.playlistId)} pulse={spinning} size="md" />
              <span className="brass-plaque px-2 py-0.5 rounded font-mono-tech text-[9px] font-bold">
                33 / 45 RPM
              </span>
            </div>
          </div>

          {/* Warm Aged-Cream Program Placard & Mechanical Brass Transport Controls */}
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
            <div className="logbook-paper rounded-md p-2.5 border border-amber-700/50 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-tech text-[10px] uppercase opacity-75">
                  NOW SPINNING{' '}
                  {player.playlistLength > 0
                    ? `• TRACK ${player.playlistIndex + 1} OF ${player.playlistLength}`
                    : ''}
                </div>
                <div className="font-display text-sm font-extrabold tracking-wide truncate">
                  {!player.playlistId && player.trackTitle === 'NO TAPE REEL LOADED'
                    ? 'NO RECORD LOADED'
                    : player.trackTitle}
                </div>
                {player.error && (
                  <div className="font-mono-tech text-[10px] text-red-700">{player.error}</div>
                )}
              </div>
              {!player.playlistId && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="tactile-btn px-3 py-1.5 rounded bg-amber-900/90 border-amber-500/70 font-display text-[10px] font-bold tracking-wider uppercase text-amber-100 shrink-0 cursor-pointer"
                >
                  LOAD PLAYLIST
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!player.playlistId}
                  onClick={player.prev}
                  className="tactile-btn px-3.5 py-2.5 rounded-md bg-black/45 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">skip_previous</span>
                  PREV TRACK
                </button>

                <button
                  type="button"
                  disabled={!player.playlistId}
                  onClick={player.togglePlay}
                  className={`tactile-btn px-5 py-2.5 rounded-md flex items-center gap-2 font-display text-xs font-extrabold tracking-widest uppercase disabled:opacity-40 cursor-pointer ${
                    player.isPlaying
                      ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-300'
                      : 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {player.isPlaying ? 'pause' : 'play_arrow'}
                  </span>
                  {player.isPlaying ? 'LIFT ARM' : 'DROP NEEDLE'}
                </button>

                <button
                  type="button"
                  disabled={!player.playlistId}
                  onClick={player.next}
                  className="tactile-btn px-3.5 py-2.5 rounded-md bg-black/45 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                >
                  NEXT TRACK
                  <span className="material-symbols-outlined text-[18px]">skip_next</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!player.playlistId}
                  onClick={player.toggleShuffle}
                  className={`tactile-btn px-3 py-2.5 rounded-md flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase disabled:opacity-40 cursor-pointer ${
                    player.isShuffled
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                      : 'bg-black/40 text-[var(--text-muted)]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px]">shuffle</span>
                  SHUFFLE
                </button>

                <button
                  type="button"
                  onClick={player.toggleMute}
                  className={`tactile-btn px-3 py-2.5 rounded-md flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase cursor-pointer ${
                    player.isMuted
                      ? 'bg-red-950/80 border-red-400/60 text-red-300'
                      : 'bg-black/40 text-[var(--text-muted)]'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px]">
                    {player.isMuted ? 'volume_off' : 'volume_up'}
                  </span>
                  {player.isMuted ? 'MUTED' : 'SPEAKER ON'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </ConsolePanel>

      {/* Right: Warm Tube Amplifier & Woven Brass Speaker Cabinet (Cols 9-12, Rows 1-12) */}
      <ConsolePanel
        title="VALVE AMPLIFIER & SPEAKER"
        subtitle="WARM VACUUM TUBE ACOUSTIC STAGE"
        lampColor="amber"
        lampPulse={spinning}
        className="col-span-12 lg:col-span-4 row-span-12"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          {/* Woven vintage speaker grille cloth with antique brass slats */}
          <div
            className="flex-[1.3] min-h-0 rounded-lg border-2 border-amber-600/55 relative overflow-hidden flex flex-col justify-between p-4"
            style={{
              backgroundColor: '#2a1c12',
              backgroundImage:
                'repeating-linear-gradient(45deg, rgba(212,162,76,0.14) 0px, rgba(212,162,76,0.14) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.28) 0px, rgba(0,0,0,0.28) 2px, transparent 2px, transparent 6px)',
              boxShadow: 'inset 0 6px 20px rgba(0,0,0,0.85)',
            }}
          >
            {[0, 1, 2, 3].map((slat) => (
              <div
                key={slat}
                className="w-full h-1.5 rounded-full bg-gradient-to-r from-amber-800 via-amber-400/75 to-amber-800 opacity-75 shadow"
              />
            ))}
          </div>

          {/* Glowing Glass Vacuum Tubes */}
          <div className="rounded-lg bg-black/45 border border-amber-500/35 p-3 flex items-center justify-around">
            {['V1 PREAMP', 'V2 POWER'].map((tubeLabel) => (
              <div key={tubeLabel} className="flex flex-col items-center gap-1">
                <div className="w-9 h-14 rounded-t-full rounded-b-sm border border-white/25 bg-gradient-to-b from-white/10 to-black/80 flex items-center justify-center relative overflow-hidden">
                  <div
                    className={`w-3.5 h-7 rounded-full transition-all duration-500 ${
                      spinning ? 'opacity-100 animate-nixie-breathe' : 'opacity-35'
                    }`}
                    style={{
                      background: 'radial-gradient(circle, #fef08a 0%, #f97316 55%, transparent 100%)',
                      boxShadow: spinning ? '0 0 14px #f97316' : 'none',
                    }}
                  />
                </div>
                <span className="font-mono-tech text-[9px] text-[var(--text-muted)]">
                  {tubeLabel}
                </span>
              </div>
            ))}
          </div>

          {/* Volume Knob / Slider & Playlist Switch */}
          <div className="p-3 rounded-md bg-black/35 border border-[var(--panel-border)] space-y-2 shrink-0">
            <div className="flex justify-between font-mono-tech text-[11px]">
              <span className="text-[var(--text-muted)]">CABINET VOLUME</span>
              <span className="text-[var(--accent)] font-bold">
                {player.isMuted ? 'MUTED' : `${player.volume}%`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={player.volume}
              onChange={(e) => player.setVolume(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            <button
              type="button"
              onClick={onOpenSettings}
              className="tactile-btn w-full py-2 rounded bg-black/45 font-display text-[11px] font-bold tracking-wider uppercase text-[var(--text-primary)] cursor-pointer"
            >
              CHANGE YOUTUBE MUSIC PLAYLIST
            </button>
          </div>
        </div>
      </ConsolePanel>
    </div>
  );
}
