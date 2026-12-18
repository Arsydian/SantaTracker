/**
 * Sleek SpaceX-inspired / Silent Night digital audio stream controller rendered in
 * `modern-mission` and `silent-night-tech` themes (no 1960s tape reels or bakelite VU meters).
 * Features a 28-bar animated spectrum equalizer, high-contrast cyan/ice primary action button,
 * and flat hairline stereo level bars.
 */

import { useEffect, useState } from 'react';
import { ConsolePanel } from '../hardware/ConsolePanel';
import { EdgewiseMeter } from '../hardware/EdgewiseMeter';
import type { UseYouTubePlayerReturn } from '../../hooks/useYouTubePlayer';
import type { ThemeId } from '../../types/settings';

interface ModernAudioPlayerProps {
  player: UseYouTubePlayerReturn;
  theme: ThemeId;
  onOpenSettings: () => void;
}

const BAR_COUNT = 28;

/**
 * Renders the modern aerospace / frosted digital audio stream panel.
 */
export function ModernAudioPlayer({
  player,
  theme,
  onOpenSettings,
}: ModernAudioPlayerProps) {
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: BAR_COUNT }, () => 8));
  const [levels, setLevels] = useState({ left: 0, right: 0 });

  const active = player.isPlaying && !player.isMuted && !player.isBuffering;
  const isSpaceX = theme === 'modern-mission';

  useEffect(() => {
    if (!active) {
      setBars(Array.from({ length: BAR_COUNT }, () => 6));
      setLevels({ left: 0, right: 0 });
      return;
    }

    const id = window.setInterval(() => {
      const t = performance.now() / 1000;
      const gain = Math.max(0.35, player.volume / 100);
      const nextBars = Array.from({ length: BAR_COUNT }, (_, i) => {
        const wave =
          45 +
          Math.sin(t * 4.5 + i * 0.45) * 26 +
          Math.cos(t * 8.2 - i * 0.3) * 18 +
          Math.random() * 14;
        return Math.max(8, Math.min(98, Math.round(wave * gain)));
      });
      setBars(nextBars);

      const avgL = nextBars.slice(0, 14).reduce((a, b) => a + b, 0) / 14;
      const avgR = nextBars.slice(14).reduce((a, b) => a + b, 0) / 14;
      setLevels({ left: Math.round(avgL), right: Math.round(avgR) });
    }, 130);

    return () => window.clearInterval(id);
  }, [active, player.volume]);

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Left: Digital Audio Stream & Equalizer Visualizer (Cols 1-8, Rows 1-12) */}
      <ConsolePanel
        title="COMMS AUDIO STREAM"
        subtitle={
          player.playlistId
            ? `YOUTUBE MUSIC STREAM LOCKED: ${player.playlistId}`
            : 'CONFIGURE A YOUTUBE MUSIC PLAYLIST IN SETTINGS TO ACTIVATE STREAM'
        }
        lampColor={active ? 'green' : player.playlistId ? 'blue' : 'amber'}
        lampPulse={active}
        className="col-span-12 lg:col-span-8 row-span-12"
        headerRight={
          <span className="label-plate px-2.5 py-0.5 rounded font-mono-tech text-[10px]">
            {active ? 'STREAMING' : player.playlistId ? 'STANDBY' : 'OFFLINE'}
          </span>
        }
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 p-2">
          {/* Spectrum Analyzer Stage */}
          <div className="flex-1 min-h-0 rounded-xl border border-[var(--panel-border)] bg-black/50 px-5 py-6 flex flex-col justify-between">
            <div className="flex items-center justify-between font-mono-tech text-[11px]">
              <span className="text-[var(--text-muted)] uppercase tracking-widest">
                AUDIO SPECTRUM TELEMETRY
              </span>
              <span className="text-[var(--accent)] font-semibold">
                {player.playlistLength > 0
                  ? `TRACK ${player.playlistIndex + 1} / ${player.playlistLength}`
                  : 'CONTINUOUS ACROSS CYCLES'}
              </span>
            </div>

            {/* 28-bar vertical spectrum visualizer */}
            <div className="flex-1 flex items-end justify-between gap-1.5 my-4 min-h-0">
              {bars.map((pct, idx) => (
                <div
                  key={idx}
                  className="flex-1 h-full flex items-end rounded-sm bg-white/[0.04] overflow-hidden"
                >
                  <div
                    className="w-full rounded-t-sm transition-all duration-150"
                    style={{
                      height: `${pct}%`,
                      background: isSpaceX
                        ? 'linear-gradient(180deg, #1EC8F4 0%, rgba(30,200,244,0.35) 100%)'
                        : 'linear-gradient(180deg, #38d9a9 0%, rgba(56,217,169,0.32) 100%)',
                    }}
                  />
                </div>
              ))}
            </div>

            <div>
              <div className="font-mono-tech text-[10px] text-[var(--text-muted)] uppercase">
                ACTIVE PROGRAM
              </div>
              <div className="font-display text-lg sm:text-xl font-bold tracking-wide text-[var(--text-primary)] truncate">
                {!player.playlistId && player.trackTitle === 'NO TAPE REEL LOADED'
                  ? 'NO PLAYLIST LOADED'
                  : player.trackTitle}
              </div>
              {player.error && (
                <div className="mt-1 font-mono-tech text-[11px] text-red-400">{player.error}</div>
              )}
            </div>
          </div>

          {/* Sleek Transport Bar */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.prev}
                className="tactile-btn px-4 py-2.5 rounded-lg bg-white/[0.04] flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">skip_previous</span>
                PREV
              </button>

              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.togglePlay}
                className={`px-7 py-2.5 rounded-lg flex items-center gap-2 font-display text-xs font-extrabold tracking-widest uppercase disabled:opacity-35 cursor-pointer transition-all ${
                  isSpaceX
                    ? 'bg-[#1EC8F4] text-black hover:brightness-110'
                    : 'bg-[#10b981] text-[#04130d] hover:bg-[#059669]'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {player.isPlaying ? 'pause' : 'play_arrow'}
                </span>
                {player.isPlaying ? 'PAUSE STREAM' : 'PLAY STREAM'}
              </button>

              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.next}
                className="tactile-btn px-4 py-2.5 rounded-lg bg-white/[0.04] flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
              >
                NEXT
                <span className="material-symbols-outlined text-[18px]">skip_next</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!player.playlistId}
                onClick={player.toggleShuffle}
                className={`tactile-btn px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase disabled:opacity-35 cursor-pointer ${
                  player.isShuffled
                    ? 'border-[var(--accent)] text-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'bg-white/[0.04] text-[var(--text-muted)]'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">shuffle</span>
                SHUFFLE
              </button>

              <button
                type="button"
                onClick={player.toggleMute}
                className={`tactile-btn px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 font-display text-xs font-bold tracking-wider uppercase cursor-pointer ${
                  player.isMuted
                    ? 'border-red-400/60 text-red-300 bg-red-950/50'
                    : 'bg-white/[0.04] text-[var(--text-muted)]'
                }`}
              >
                <span className="material-symbols-outlined text-[17px]">
                  {player.isMuted ? 'volume_off' : 'volume_up'}
                </span>
                {player.isMuted ? 'MUTED' : 'MUTE'}
              </button>
            </div>
          </div>
        </div>
      </ConsolePanel>

      {/* Right: Clean Digital Level Meters & Gain (Cols 9-12, Rows 1-12) */}
      <ConsolePanel
        title="OUTPUT TELEMETRY & GAIN"
        subtitle="DIGITAL SIGNAL MONITORING"
        lampColor="blue"
        className="col-span-12 lg:col-span-4 row-span-12"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-4 p-2">
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--panel-border)] bg-black/40 p-3.5 space-y-3">
              <EdgewiseMeter
                label="CH-1 LEFT OUTPUT"
                value={levels.left}
                readout={active ? `${Math.round((levels.left - 75) / 3)} dB` : '-∞ dB'}
                tone="phosphor"
              />
              <EdgewiseMeter
                label="CH-2 RIGHT OUTPUT"
                value={levels.right}
                readout={active ? `${Math.round((levels.right - 75) / 3)} dB` : '-∞ dB'}
                tone="phosphor"
              />
            </div>

            <div className="rounded-xl border border-[var(--panel-border)] bg-black/40 p-3.5 space-y-1.5 font-mono-tech text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">PLAYBACK STATE</span>
                <span className="text-[var(--accent)] font-semibold">
                  {active ? 'LOCKED' : player.playlistId ? 'CUED' : 'IDLE'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">CROSS-CYCLE AUDIO</span>
                <span className="text-emerald-400 font-semibold">ENABLED</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">PLAYLIST ID</span>
                <span className="text-[var(--text-primary)] truncate max-w-36">
                  {player.playlistId ?? 'NONE'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--panel-border)] bg-black/40 p-3.5 space-y-2.5">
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
            <button
              type="button"
              onClick={onOpenSettings}
              className="tactile-btn w-full py-2.5 rounded-lg bg-white/[0.05] font-display text-[11px] font-bold tracking-wider uppercase text-[var(--text-primary)] cursor-pointer"
            >
              CONFIGURE PLAYLIST
            </button>
          </div>
        </div>
      </ConsolePanel>
    </div>
  );
}
