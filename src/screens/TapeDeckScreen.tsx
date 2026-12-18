/**
 * Screen 05: NORAD-66 Secure Comms Open-Reel Magnetic Tape Deck (Model RT-66).
 * Features giant 1960s 10.5-inch NAB metal reels on a brushed-aluminum deck faceplate,
 * visible tape threading through guide rollers, capstan, pinch roller, and 3-head bridge,
 * photorealistic TEAC stereo VU meters on the right, and mechanical transport controls.
 */

import { useEffect, useState } from 'react';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { JewelLamp } from '../components/hardware/JewelLamp';
import { VuMeter } from '../components/hardware/VuMeter';
import type { UseYouTubePlayerReturn } from '../hooks/useYouTubePlayer';

interface TapeDeckScreenProps {
  player: UseYouTubePlayerReturn;
  onOpenSettings: () => void;
}

/**
 * Renders a photorealistic 1960s 10.5-inch 3-window brushed-aluminum NAB open reel
 * with dark oxide tape pack and 3-ear machined hub clamp.
 */
function OpenReel10Inch({
  spinning,
  side,
  packPct,
}: {
  spinning: boolean;
  side: 'L' | 'R';
  packPct: number;
}) {
  return (
    <div className="relative w-[clamp(10rem,18vw,22rem)] h-[clamp(10rem,18vw,22rem)] flex items-center justify-center shrink-0">
      {/* Recessed reel platter dish */}
      <div
        className="absolute inset-0 rounded-full border border-white/15 bg-black/75"
        style={{ boxShadow: 'inset 0 10px 24px rgba(0,0,0,0.92), 0 2px 6px rgba(255,255,255,0.08)' }}
      />

      {/* Dark brown/black magnetic tape pack behind flange */}
      <div
        className="absolute rounded-full border border-amber-950/60"
        style={{
          width: `${packPct}%`,
          height: `${packPct}%`,
          background:
            'radial-gradient(circle, #18110c 0%, #2b1d14 48%, #160f0a 85%, #0c0806 100%)',
          boxShadow: 'inset 0 0 14px rgba(0,0,0,0.85)',
        }}
      />

      {/* Rotating 10.5" precision brushed-aluminum NAB flange */}
      <svg
        viewBox="0 0 200 200"
        className={`relative z-10 w-[94%] h-[94%] drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] ${
          spinning ? 'animate-reel-spin' : ''
        }`}
      >
        <defs>
          <linearGradient id={`nabMetal-${side}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f3f4f6" />
            <stop offset="32%" stopColor="#d1d5db" />
            <stop offset="65%" stopColor="#9ca3af" />
            <stop offset="100%" stopColor="#6b7280" />
          </linearGradient>
          <mask id={`nabCutouts-${side}`}>
            <rect x="0" y="0" width="200" height="200" fill="white" />
            {[0, 120, 240].map((deg) => (
              <g key={deg} transform={`rotate(${deg + (side === 'R' ? 28 : 0)} 100 100)`}>
                <path
                  d="M 78 24 A 78 78 0 0 1 154 44 L 128 74 A 36 36 0 0 0 88 66 Z"
                  fill="black"
                />
              </g>
            ))}
            <circle cx="100" cy="100" r="14" fill="black" />
          </mask>
        </defs>

        {/* Outer metallic flange with 3 classic NAB windows */}
        <circle
          cx="100"
          cy="100"
          r="96"
          fill={`url(#nabMetal-${side})`}
          mask={`url(#nabCutouts-${side})`}
        />
        {/* Rim & inner flange bevels */}
        <circle cx="100" cy="100" r="95.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <circle cx="100" cy="100" r="93" fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth="1" />

        {/* Concentric brushed aluminum sheen rings */}
        <circle cx="100" cy="100" r="56" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" />

        {/* 6 flange assembly rivets */}
        {[30, 90, 150, 210, 270, 330].map((deg) => {
          const rad = ((deg + (side === 'R' ? 28 : 0)) * Math.PI) / 180;
          return (
            <circle
              key={`rivet-${deg}`}
              cx={100 + Math.cos(rad) * 44}
              cy={100 + Math.sin(rad) * 44}
              r="2.4"
              fill="#374151"
              stroke="#e5e7eb"
              strokeWidth="0.7"
            />
          );
        })}

        {/* Machined 3-ear NAB locking hub adapter */}
        <circle cx="100" cy="100" r="32" fill="#18181b" stroke="#9ca3af" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="26" fill="#27272a" stroke="#52525b" strokeWidth="1" />
        {[0, 120, 240].map((deg) => (
          <g key={`ear-${deg}`} transform={`rotate(${deg} 100 100)`}>
            <rect
              x="95"
              y="72"
              width="10"
              height="12"
              rx="2"
              fill="#d4d4d8"
              stroke="#18181b"
              strokeWidth="0.8"
            />
          </g>
        ))}
        {/* Center steel spindle */}
        <circle cx="100" cy="100" r="10" fill="#e4e4e7" stroke="#18181b" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="4" fill="#52525b" />
      </svg>

      <span className="absolute -bottom-1 left-2 font-mono-tech text-[9px] text-[var(--text-muted)] tracking-widest">
        {side === 'L' ? 'SUPPLY 10.5"' : 'TAKE-UP 10.5"'}
      </span>
    </div>
  );
}

/**
 * Renders the Model RT-66 Open-Reel Magnetic Tape Deck screen.
 */
export function TapeDeckScreen({ player, onOpenSettings }: TapeDeckScreenProps) {
  const [vuLevel, setVuLevel] = useState<{ left: number; right: number }>({
    left: 0,
    right: 0,
  });

  // Lively organic stereo VU meter needle movement with realistic occasional peak flashes (>74).
  useEffect(() => {
    if (!player.isPlaying || player.isMuted) {
      setVuLevel({ left: 0, right: 0 });
      return;
    }

    const id = window.setInterval(() => {
      const t = performance.now() / 1000;
      const gain = Math.max(0.38, player.volume / 100);
      const pulse = Math.sin(t * 3.4) > 0.78 ? 16 : 0;
      const leftRaw =
        46 + Math.sin(t * 5.2) * 16 + Math.cos(t * 11.7) * 13 + Math.random() * 14 + pulse;
      const rightRaw =
        44 + Math.cos(t * 4.8) * 16 + Math.sin(t * 9.3) * 13 + Math.random() * 14 + pulse * 0.8;
      setVuLevel({
        left: Math.max(10, Math.min(96, leftRaw * gain)),
        right: Math.max(10, Math.min(96, rightRaw * gain)),
      });
    }, 140);

    return () => window.clearInterval(id);
  }, [player.isPlaying, player.isMuted, player.volume]);

  const spinning = player.isPlaying && !player.isBuffering;

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Left: Full-Height Model RT-66 10.5" Open-Reel Transport Machine (Cols 1-8, Rows 1-12) */}
      <ConsolePanel
        title="SECURE COMMS MAGNETIC TAPE DECK • MODEL RT-66"
        subtitle={
          player.playlistId
            ? `YOUTUBE MUSIC REEL LOCKED: ${player.playlistId}`
            : 'CONFIGURE A YOUTUBE MUSIC PLAYLIST IN SETTINGS TO LOAD TAPE REEL'
        }
        lampColor={player.isPlaying ? 'green' : player.playlistId ? 'amber' : 'blue'}
        lampPulse={player.isPlaying}
        className="col-span-12 lg:col-span-8 row-span-12"
        headerRight={
          <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px]">
            {player.isPlaying ? '7.5 IPS • RUNNING' : player.playlistId ? 'CUED' : 'NO REEL'}
          </span>
        }
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
          {/* Upper Open-Reel Faceplate with 2 huge 10.5" NAB reels + tape path + 3-head block */}
          <div className="reel-deck-faceplate flex-[1.65] min-h-0 rounded-md border border-white/15 px-5 py-3 flex flex-col justify-between relative overflow-hidden">
            {/* Twin Giant 10.5" Reels */}
            <div className="flex items-center justify-around gap-4 my-auto z-10">
              <OpenReel10Inch spinning={spinning} side="L" packPct={88} />

              {/* Center Speed / Tension Status Badge */}
              <div className="hidden sm:flex flex-col items-center gap-1.5 px-2">
                <JewelLamp
                  color={player.isPlaying ? 'green' : 'amber'}
                  active={Boolean(player.playlistId)}
                  pulse={player.isBuffering}
                  size="lg"
                />
                <span className="font-display text-[10px] font-extrabold tracking-[0.2em] uppercase text-[var(--text-primary)]">
                  RT-66
                </span>
                <span className="font-mono-tech text-[9px] text-[var(--phosphor)] tracking-wider">
                  STEREO 2-TRK
                </span>
              </div>

              <OpenReel10Inch spinning={spinning} side="R" packPct={72} />
            </div>

            {/* Visible Magnetic Tape Path + Guide Rollers + 3-Head Bridge + Capstan & Pinch Roller */}
            <div className="h-16 sm:h-20 w-full shrink-0 relative">
              <svg
                viewBox="0 0 640 78"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full block"
              >
                {/* Continuous 1/4-inch dark brown-black oxide tape ribbon */}
                <path
                  d="M 105 4 L 132 52 L 220 52 L 420 52 L 508 52 L 535 4"
                  fill="none"
                  stroke="#3b2618"
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 105 4 L 132 52 L 220 52 L 420 52 L 508 52 L 535 4"
                  fill="none"
                  stroke="#784f34"
                  strokeWidth="1"
                  strokeOpacity="0.55"
                />

                {/* Left Tension Arm & Grooved Steel Guide Roller */}
                <circle cx="132" cy="52" r="11" fill="#9ca3af" stroke="#1f2937" strokeWidth="2" />
                <circle cx="132" cy="52" r="4" fill="#374151" />
                <circle cx="185" cy="56" r="8" fill="#d1d5db" stroke="#1f2937" strokeWidth="1.5" />
                <circle cx="185" cy="56" r="3" fill="#18181b" />

                {/* Central Brushed-Steel 3-Head Bridge Housing */}
                <rect
                  x="222"
                  y="24"
                  width="196"
                  height="44"
                  rx="4"
                  fill="#27272a"
                  stroke="#a1a1aa"
                  strokeWidth="1.5"
                />
                <rect x="230" y="30" width="180" height="30" rx="2" fill="#18181b" />
                {/* 3 Magnetic Tape Heads visible in lower window */}
                <rect x="255" y="45" width="22" height="14" rx="2" fill="#d4d4d8" />
                <rect x="309" y="45" width="22" height="14" rx="2" fill="#d4d4d8" />
                <rect x="363" y="45" width="22" height="14" rx="2" fill="#d4d4d8" />
                <text
                  x="320"
                  y="40"
                  textAnchor="middle"
                  fill="#d4d4d8"
                  fontSize="8.5"
                  fontFamily="Archivo, sans-serif"
                  fontWeight="800"
                  letterSpacing="2"
                >
                  ERASE • RECORD • PLAY
                </text>

                {/* Capstan Shaft & Black Rubber Pinch Roller */}
                <circle cx="445" cy="46" r="5" fill="#e5e7eb" stroke="#18181b" strokeWidth="1.2" />
                <circle cx="445" cy="60" r="12" fill="#111827" stroke="#52525b" strokeWidth="1.8" />
                <circle cx="445" cy="60" r="4" fill="#9ca3af" />

                {/* Right Steel Guide Roller */}
                <circle cx="508" cy="52" r="11" fill="#9ca3af" stroke="#1f2937" strokeWidth="2" />
                <circle cx="508" cy="52" r="4" fill="#374151" />
              </svg>
            </div>
          </div>

          {/* Lower Recessed CRT Readout & Mechanical Transport Control Bank */}
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
            <CrtScreen className="p-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[10px] text-[var(--text-muted)] uppercase">
                    ACTIVE TAPE PROGRAM{' '}
                    {player.playlistLength > 0
                      ? `• TRACK ${player.playlistIndex + 1} OF ${player.playlistLength}`
                      : ''}
                  </div>
                  <div className="font-display text-sm font-extrabold tracking-wide phosphor-text truncate">
                    {player.trackTitle}
                  </div>
                </div>
                {!player.playlistId && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="tactile-btn px-3 py-1.5 rounded bg-[var(--accent-soft)] border-[var(--accent)] font-display text-[10px] font-bold tracking-wider uppercase text-[var(--accent)] shrink-0 cursor-pointer"
                  >
                    LOAD PLAYLIST
                  </button>
                )}
              </div>
              {player.error && (
                <div className="mt-1 font-mono-tech text-[10px] text-red-400">{player.error}</div>
              )}
            </CrtScreen>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!player.playlistId}
                  onClick={player.prev}
                  className="tactile-btn px-3.5 py-2.5 rounded-md bg-black/45 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">skip_previous</span>
                  REW / PREV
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
                  {player.isPlaying ? 'PAUSE TAPE' : 'PLAY TAPE'}
                </button>

                <button
                  type="button"
                  disabled={!player.playlistId}
                  onClick={player.next}
                  className="tactile-btn px-3.5 py-2.5 rounded-md bg-black/45 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                >
                  FF / NEXT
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
                  {player.isMuted ? 'MUTED' : 'MONITOR ON'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </ConsolePanel>

      {/* Right Column (Cols 9-12, Rows 1-12): Authentic Stereo TEAC VU Meters & Gain */}
      <ConsolePanel
        title="STEREO VU METERS & GAIN"
        subtitle="TEAC PRECISION AUDIO STAGE"
        lampColor="amber"
        className="col-span-12 lg:col-span-4 row-span-12"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          <div className="flex-1 min-h-0 grid grid-rows-2 gap-3">
            <VuMeter
              label="CH-1 LEFT VU"
              value={vuLevel.left}
              muted={!player.isPlaying || player.isMuted}
              readout={
                player.isPlaying && !player.isMuted
                  ? `${Math.round((vuLevel.left - 74) / 3) >= 0 ? '+' : ''}${Math.round((vuLevel.left - 74) / 3)} dB`
                  : '-20 dB'
              }
            />
            <VuMeter
              label="CH-2 RIGHT VU"
              value={vuLevel.right}
              muted={!player.isPlaying || player.isMuted}
              readout={
                player.isPlaying && !player.isMuted
                  ? `${Math.round((vuLevel.right - 74) / 3) >= 0 ? '+' : ''}${Math.round((vuLevel.right - 74) / 3)} dB`
                  : '-20 dB'
              }
            />
          </div>

          <div className="p-3 rounded-md bg-black/35 border border-[var(--panel-border)] space-y-2 shrink-0">
            <div className="flex justify-between font-mono-tech text-[11px]">
              <span className="text-[var(--text-muted)]">MASTER OUTPUT GAIN</span>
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
