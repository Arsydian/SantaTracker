/**
 * Screen 05: NORAD-66 Secure Comms Magnetic Tape Player (Model RT-66).
 * Features dual counter-rotating 3D aluminum reels, TEAC cream stereo VU meters,
 * analog toggle transport bank, gain slider, and persistent YouTube Music playlist integration.
 */

import { useEffect, useState } from 'react';
import { AnalogMeter } from '../components/hardware/AnalogMeter';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { JewelLamp } from '../components/hardware/JewelLamp';
import type { UseYouTubePlayerReturn } from '../hooks/useYouTubePlayer';

interface TapeDeckScreenProps {
  player: UseYouTubePlayerReturn;
  onOpenSettings: () => void;
}

/**
 * Renders a 3D brushed-aluminum 3-spoke reel-to-reel spool SVG.
 */
function MagneticReel({ spinning, side }: { spinning: boolean; side: 'L' | 'R' }) {
  return (
    <div className="relative w-36 h-36 sm:w-44 sm:h-44 2xl:w-52 2xl:h-52 flex items-center justify-center">
      {/* Recessed dark reel well */}
      <div
        className="absolute inset-0 rounded-full border border-white/15 bg-black/70"
        style={{ boxShadow: 'inset 0 8px 20px rgba(0,0,0,0.92)' }}
      />
      {/* Magnetic tape pack ring */}
      <div
        className={`rounded-full border border-amber-900/50 bg-gradient-to-br from-stone-800 via-stone-900 to-black ${
          side === 'L' ? 'w-[86%] h-[86%]' : 'w-[78%] h-[78%]'
        } flex items-center justify-center`}
      >
        <svg
          viewBox="0 0 120 120"
          className={`w-[88%] h-[88%] ${spinning ? 'animate-reel-spin' : ''}`}
        >
          <defs>
            <radialGradient id={`alu-${side}`} cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#e5e7eb" />
              <stop offset="55%" stopColor="#9ca3af" />
              <stop offset="100%" stopColor="#4b5563" />
            </radialGradient>
          </defs>
          {/* Outer brushed flange */}
          <circle cx="60" cy="60" r="56" fill={`url(#alu-${side})`} stroke="#1f2937" strokeWidth="2" />
          {/* 3 classic NAB reel cutouts */}
          {[0, 120, 240].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 60 60)`}>
              <path
                d="M 48 16 A 44 44 0 0 1 88 26 L 74 46 A 18 18 0 0 0 53 42 Z"
                fill="#111827"
                stroke="#374151"
                strokeWidth="1.2"
              />
            </g>
          ))}
          {/* Center NAB hub & 3 lock screws */}
          <circle cx="60" cy="60" r="17" fill="#1f2937" stroke="#d1d5db" strokeWidth="1.5" />
          <circle cx="60" cy="60" r="6" fill="#d1d5db" />
          {[0, 120, 240].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={`screw-${deg}`}
                cx={60 + Math.cos(rad) * 11}
                cy={60 + Math.sin(rad) * 11}
                r="1.8"
                fill="#9ca3af"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Renders the Secure Comms Magnetic Tape Player (Model RT-66) screen.
 */
export function TapeDeckScreen({ player, onOpenSettings }: TapeDeckScreenProps) {
  const [vuLevel, setVuLevel] = useState<{ left: number; right: number }>({
    left: 0,
    right: 0,
  });

  // Organic stereo VU meter needle animation while playlist audio is playing.
  useEffect(() => {
    if (!player.isPlaying || player.isMuted) {
      setVuLevel({ left: 0, right: 0 });
      return;
    }

    const id = window.setInterval(() => {
      const t = performance.now() / 1000;
      const gain = player.volume / 100;
      const leftRaw = 44 + Math.sin(t * 5.2) * 18 + Math.cos(t * 11.7) * 14 + Math.random() * 14;
      const rightRaw = 42 + Math.cos(t * 4.8) * 18 + Math.sin(t * 9.3) * 14 + Math.random() * 14;
      setVuLevel({
        left: Math.max(8, Math.min(98, leftRaw * Math.max(0.35, gain))),
        right: Math.max(8, Math.min(98, rightRaw * Math.max(0.35, gain))),
      });
    }, 150);

    return () => window.clearInterval(id);
  }, [player.isPlaying, player.isMuted, player.volume]);

  const spinning = player.isPlaying && !player.isBuffering;

  return (
    <div className="animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Main Tape Transport Deck (Cols 1-8, Rows 1-8) */}
      <ConsolePanel
        title="SECURE COMMS MAGNETIC TAPE DECK • MODEL RT-66"
        subtitle={
          player.playlistId
            ? `YOUTUBE MUSIC PLAYLIST LOCKED: ${player.playlistId}`
            : 'CONFIGURE A YOUTUBE MUSIC PLAYLIST IN SETTINGS TO LOAD REEL'
        }
        lampColor={player.isPlaying ? 'green' : player.playlistId ? 'amber' : 'blue'}
        lampPulse={player.isPlaying}
        className="col-span-12 lg:col-span-8 row-span-8"
        headerRight={
          <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px]">
            {player.isPlaying ? 'TAPE RUNNING 7.5 IPS' : player.playlistId ? 'CUED' : 'NO REEL'}
          </span>
        }
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          {/* Dual Reel Deck */}
          <div className="flex-1 min-h-0 rounded-md bg-black/45 border border-white/10 px-4 py-3 flex items-center justify-around relative overflow-hidden">
            <MagneticReel spinning={spinning} side="L" />

            {/* Center Capstan & Magnetic Tape Head Assembly */}
            <div className="flex flex-col items-center gap-2 z-10 px-2">
              <JewelLamp
                color={player.isPlaying ? 'green' : 'amber'}
                active={Boolean(player.playlistId)}
                pulse={player.isBuffering}
                size="lg"
              />
              <div className="w-16 h-20 rounded bg-zinc-900 border border-white/20 p-1.5 flex flex-col items-center justify-between shadow-lg">
                <div className="w-full h-2 rounded-sm bg-zinc-700" />
                <div className="w-8 h-8 rounded-full border-2 border-zinc-400 bg-zinc-800 flex items-center justify-center">
                  <div
                    className={`w-3 h-3 rounded-full bg-amber-500 ${
                      spinning ? 'animate-reel-spin' : ''
                    }`}
                  />
                </div>
                <div className="font-mono-tech text-[8px] tracking-widest text-zinc-400">
                  REC/PLAY HD
                </div>
              </div>
              <span className="font-mono-tech text-[10px] text-[var(--phosphor)]">
                CONTINUOUS AUDIO LOCK
              </span>
            </div>

            <MagneticReel spinning={spinning} side="R" />
          </div>

          {/* CRT Now Playing Bar */}
          <CrtScreen className="p-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-tech text-[10px] text-[var(--text-muted)] uppercase">
                  ACTIVE TAPE PROGRAM {player.playlistLength > 0 ? `• TRACK ${player.playlistIndex + 1} OF ${player.playlistLength}` : ''}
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
        </div>
      </ConsolePanel>

      {/* Top Right (Cols 9-12, Rows 1-8): Stereo VU Meters & Gain */}
      <ConsolePanel
        title="STEREO VU METERS & GAIN"
        subtitle="TEAC-STYLE ANALOG OUTPUT STAGE"
        lampColor="amber"
        className="col-span-12 lg:col-span-4 row-span-8"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          <div className="grid grid-cols-1 gap-2.5 flex-1">
            <AnalogMeter
              label="CH-1 LEFT VU"
              value={vuLevel.left}
              min={0}
              max={100}
              unit="dB"
              readout={player.isPlaying && !player.isMuted ? `${Math.round((vuLevel.left - 75) / 3)} dB` : '-20 dB'}
              redZoneStart={0.74}
            />
            <AnalogMeter
              label="CH-2 RIGHT VU"
              value={vuLevel.right}
              min={0}
              max={100}
              unit="dB"
              readout={player.isPlaying && !player.isMuted ? `${Math.round((vuLevel.right - 75) / 3)} dB` : '-20 dB'}
              redZoneStart={0.74}
            />
          </div>

          <div className="p-2.5 rounded-md bg-black/35 border border-[var(--panel-border)] space-y-1.5">
            <div className="flex justify-between font-mono-tech text-[11px]">
              <span className="text-[var(--text-muted)]">MASTER GAIN</span>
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
          </div>
        </div>
      </ConsolePanel>

      {/* Bottom (Cols 1-12, Rows 9-12): Analog Transport Switch Bank */}
      <ConsolePanel
        title="ANALOG TRANSPORT CONTROL BANK"
        subtitle="PERSISTENT PLAYBACK REMAINS ACTIVE ACROSS WALL MONITOR CYCLES"
        lampColor={player.isPlaying ? 'green' : 'amber'}
        className="col-span-12 row-span-4"
      >
        <div className="flex-1 min-h-0 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!player.playlistId}
              onClick={player.prev}
              className="tactile-btn px-4 py-3 rounded-md bg-black/45 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">skip_previous</span>
              REW / PREV
            </button>

            <button
              type="button"
              disabled={!player.playlistId}
              onClick={player.togglePlay}
              className={`tactile-btn px-6 py-3 rounded-md flex items-center gap-2 font-display text-xs font-extrabold tracking-widest uppercase disabled:opacity-40 cursor-pointer ${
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
              className="tactile-btn px-4 py-3 rounded-md bg-black/45 flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              FF / NEXT
              <span className="material-symbols-outlined text-[18px]">skip_next</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!player.playlistId}
              onClick={player.toggleShuffle}
              className={`tactile-btn px-3.5 py-2.5 rounded-md flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase disabled:opacity-40 cursor-pointer ${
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
              className={`tactile-btn px-3.5 py-2.5 rounded-md flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase cursor-pointer ${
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

            <button
              type="button"
              onClick={onOpenSettings}
              className="tactile-btn px-3.5 py-2.5 rounded-md bg-black/40 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] cursor-pointer"
            >
              CHANGE PLAYLIST
            </button>
          </div>
        </div>
      </ConsolePanel>
    </div>
  );
}
