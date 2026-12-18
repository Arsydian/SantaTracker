/**
 * Photorealistic 1960s Signal Recording & Comms magnetic tape bay for YouTube Music
 * playlist control: twin 3-window open reels, 4-digit counter, 5 piano transport keys,
 * brushed tape head assembly, VOLUME fluted knob, NOW PLAYING strip, and TEAC VU meter.
 */

import { useEffect, useState } from 'react';
import type { UseYouTubePlayerReturn } from '../../hooks/useYouTubePlayer';
import { VuMeter } from '../hardware/VuMeter';
import { FlutedKnob, type FlutedKnobOption } from './FlutedKnob';
import { RivetedPlaque, SlottedScrew } from './RivetedPlaque';

interface TapeRecorderBayProps {
  player: UseYouTubePlayerReturn;
  onOpenSettings: () => void;
}

const VOLUME_OPTIONS: readonly FlutedKnobOption<number>[] = [
  { value: 0, label: '0' },
  { value: 20, label: '20' },
  { value: 40, label: '40' },
  { value: 60, label: '60' },
  { value: 80, label: '80' },
  { value: 100, label: 'MAX' },
];

function OpenReel({ spinning }: { spinning: boolean }) {
  return (
    <div className="relative w-[176px] h-[176px] shrink-0">
      <svg
        viewBox="0 0 200 200"
        className={`w-full h-full block ${spinning ? 'animate-reel-spin' : ''}`}
        style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.48))' }}
      >
        <defs>
          <radialGradient id="noradTapePack" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1e1714" />
            <stop offset="72%" stopColor="#120e0c" />
            <stop offset="100%" stopColor="#261f1b" />
          </radialGradient>
          <linearGradient id="noradReelAlloy" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor="#eef2ef" />
            <stop offset="45%" stopColor="#b9c0bc" />
            <stop offset="100%" stopColor="#777f7b" />
          </linearGradient>
        </defs>

        {/* Dark magnetic tape pack peeking through the 3 flange windows */}
        <circle cx="100" cy="100" r="88" fill="url(#noradTapePack)" />
        <circle cx="100" cy="100" r="76" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
        <circle cx="100" cy="100" r="64" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.7" />

        {/* Brushed aluminum outer flange with 3 classic trapezoid windows */}
        <path
          fillRule="evenodd"
          fill="url(#noradReelAlloy)"
          stroke="#464d49"
          strokeWidth="1.5"
          d="M 100 6 A 94 94 0 1 0 100.1 6 Z
             M 100 54 L 136 27 A 80 80 0 0 1 168 82 L 130 92 A 34 34 0 0 0 100 54 Z
             M 134 114 L 170 130 A 80 80 0 0 1 92 179 L 94 134 A 34 34 0 0 0 134 114 Z
             M 70 124 L 42 162 A 80 80 0 0 1 32 70 L 70 86 A 34 34 0 0 0 70 124 Z"
        />

        {/* 3 small flange hub screws */}
        {[0, 120, 240].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const sx = 100 + 27 * Math.sin(rad);
          const sy = 100 - 27 * Math.cos(rad);
          return (
            <circle
              key={deg}
              cx={sx.toFixed(1)}
              cy={sy.toFixed(1)}
              r="3"
              fill="#3d4440"
              stroke="#dbe0dd"
              strokeWidth="0.7"
            />
          );
        })}

        {/* NAB center hub & 3-prong spindle */}
        <circle cx="100" cy="100" r="19" fill="#232725" stroke="#aeb6b1" strokeWidth="1.6" />
        <circle cx="100" cy="100" r="12" fill="#9ea6a1" stroke="#3c423f" strokeWidth="1.2" />
        <circle cx="100" cy="100" r="4.8" fill="#181b19" />
      </svg>
    </div>
  );
}

/**
 * Renders the top-right NORAD-66 Signal Recording & Comms open-reel tape deck bay.
 */
export function TapeRecorderBay({ player, onOpenSettings }: TapeRecorderBayProps) {
  const [counter, setCounter] = useState(0);
  const [vuLevel, setVuLevel] = useState(0);

  // Increment 4-digit mechanical footage counter smoothly during active playback.
  useEffect(() => {
    if (!player.isPlaying) return;
    const id = window.setInterval(() => {
      setCounter((c) => (c + 1) % 10000);
    }, 1000);
    return () => window.clearInterval(id);
  }, [player.isPlaying]);

  // Animate analog VU needle organically proportional to playback state and volume.
  useEffect(() => {
    if (!player.isPlaying || player.isMuted || player.volume === 0) {
      setVuLevel(0);
      return;
    }
    let step = 0;
    const id = window.setInterval(() => {
      step += 0.45;
      const base = Math.max(18, player.volume * 0.78);
      const dynamic =
        Math.sin(step * 2.1) * 14 +
        Math.cos(step * 3.7) * 9 +
        Math.sin(step * 5.9) * 5;
      setVuLevel(Math.max(8, Math.min(92, base + dynamic)));
    }, 130);
    return () => window.clearInterval(id);
  }, [player.isPlaying, player.isMuted, player.volume]);

  const closestVolumeStep = VOLUME_OPTIONS.reduce((best, opt) =>
    Math.abs(opt.value - player.volume) < Math.abs(best.value - player.volume) ? opt : best,
  ).value;

  const handleStop = () => {
    if (player.isPlaying) {
      player.togglePlay();
    }
    setCounter(0);
  };

  const formattedCounter = String(counter).padStart(4, '0');
  const vuDbLabel =
    !player.isPlaying || player.isMuted
      ? '-INF'
      : `${Math.round((vuLevel / 100) * 23 - 20)} dB`;

  return (
    <section className="norad-bay relative w-full h-[396px] px-5 pt-3 pb-3 flex flex-col justify-between select-none">
      {/* Corner machine screws */}
      <SlottedScrew angle={18} className="absolute top-2.5 left-2.5" />
      <SlottedScrew angle={-42} className="absolute top-2.5 right-2.5" />
      <SlottedScrew angle={65} className="absolute bottom-2.5 left-2.5" />
      <SlottedScrew angle={-15} className="absolute bottom-2.5 right-2.5" />

      {/* Header engraved plaque */}
      <div className="flex justify-center">
        <RivetedPlaque text="SIGNAL RECORDING & COMMS" />
      </div>

      {/* Main interior: Left Transport + Reels | Right Volume, Strip & VU */}
      <div className="flex-1 min-h-0 flex items-center justify-between gap-4 pt-2">
        {/* Left/Center Reel-to-Reel Transport Deck */}
        <div className="flex-1 h-full flex flex-col justify-between">
          {/* Twin 3-Window Reels with tension roller & tape path SVG */}
          <div className="relative flex items-center justify-center gap-6 px-4 pt-1">
            {/* Magnetic tape ribbon path behind lower reels */}
            <svg
              viewBox="0 0 430 48"
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 w-[410px] h-[48px] z-0"
            >
              <path
                d="M 42 4 Q 65 40 120 38 L 310 38 Q 365 40 388 4"
                fill="none"
                stroke="#16110e"
                strokeWidth="3.2"
              />
              {/* Chrome tension rollers */}
              <circle cx="42" cy="12" r="8" fill="#aeb5b1" stroke="#363c39" strokeWidth="1.5" />
              <circle cx="42" cy="12" r="3" fill="#2c322f" />
              <circle cx="388" cy="12" r="8" fill="#aeb5b1" stroke="#363c39" strokeWidth="1.5" />
              <circle cx="388" cy="12" r="3" fill="#2c322f" />
            </svg>

            <div className="relative z-10">
              <OpenReel spinning={player.isPlaying} />
            </div>
            <div className="relative z-10">
              <OpenReel spinning={player.isPlaying} />
            </div>
          </div>

          {/* Lower Transport Row: Counter + 5 Piano Keys + Head Block */}
          <div className="flex items-end justify-between gap-3 pt-2 px-1">
            {/* Mechanical 4-digit Counter + 5 Piano Keys */}
            <div className="flex flex-col gap-2">
              {/* Mechanical rolling-drum counter */}
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center bg-[#151817] border border-[#3c433f] rounded-[3px] px-1.5 py-0.5 gap-[2px]"
                  style={{ boxShadow: 'inset 0 2px 5px rgba(0,0,0,0.95)' }}
                >
                  {formattedCounter.split('').map((digit, i) => (
                    <span
                      key={i}
                      className="w-[15px] h-[20px] flex items-center justify-center rounded-[1px] bg-[#0a0c0b] border border-white/10 font-mono-tech text-[13px] font-bold text-[#eef2ed]"
                    >
                      {digit}
                    </span>
                  ))}
                </div>
                <span className="font-display text-[9px] font-extrabold tracking-[0.08em] uppercase text-[#1f2622]">
                  TAPE COUNT
                </span>
              </div>

              {/* 5 Chunky 1960s Piano Keys */}
              <div
                className="inline-flex items-center gap-[3px] p-[3px] rounded-[3px] bg-[#1a1f1c] border border-[#4a524d]"
                style={{ boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.85), 0 3px 6px rgba(0,0,0,0.4)' }}
              >
                {[
                  { id: 'prev', label: 'PREV', onClick: player.prev, active: false, red: false },
                  { id: 'next', label: 'NEXT', onClick: player.next, active: false, red: false },
                  {
                    id: 'play',
                    label: player.isPlaying ? 'PAUSE' : 'PLAY',
                    onClick: player.togglePlay,
                    active: player.isPlaying,
                    red: false,
                  },
                  { id: 'stop', label: 'STOP', onClick: handleStop, active: !player.isPlaying, red: false },
                  {
                    id: 'shuf',
                    label: 'SHUF',
                    onClick: player.toggleShuffle,
                    active: player.isShuffled,
                    red: true,
                  },
                ].map((key) => {
                  const disabled = !player.playlistId && key.id !== 'shuf';
                  return (
                    <button
                      key={key.id}
                      type="button"
                      disabled={disabled}
                      onClick={key.onClick}
                      className={`w-[44px] h-[30px] rounded-[2px] flex items-center justify-center font-display text-[9px] font-extrabold tracking-wider uppercase transition-transform cursor-pointer disabled:opacity-45 ${
                        key.active ? 'translate-y-[1.5px]' : 'hover:brightness-105'
                      }`}
                      style={{
                        background: key.red
                          ? key.active
                            ? 'linear-gradient(180deg, #b91c1c 0%, #7f1d1d 100%)'
                            : 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)'
                          : key.active
                            ? 'linear-gradient(180deg, #b6bdb9 0%, #919994 100%)'
                            : 'linear-gradient(180deg, #f3f5f3 0%, #cfd5d1 100%)',
                        color: key.red ? '#fff1f2' : '#161b18',
                        boxShadow: key.active
                          ? 'inset 0 2px 3px rgba(0,0,0,0.45)'
                          : 'inset 0 1px 0 rgba(255,255,255,0.8), 0 2px 2px rgba(0,0,0,0.55)',
                      }}
                    >
                      {key.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Brushed steel Magnetic Tape Head & Capstan Block */}
            <div className="flex flex-col items-center gap-0.5">
              <span className="font-display text-[9px] font-extrabold tracking-[0.08em] uppercase text-[#1c231f]">
                MAGNETIC HEADS
              </span>
              <div
                className="w-[152px] h-[44px] rounded-[4px] border border-[#444b47] px-2 flex items-center justify-between"
                style={{
                  background: 'linear-gradient(180deg, #dce1de 0%, #adb5b0 55%, #848d88 100%)',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,0.75), 0 3px 6px rgba(0,0,0,0.45)',
                }}
              >
                <span className="w-[18px] h-[22px] rounded-[2px] bg-[#2a2f2c] border border-[#5f6762]" />
                <div className="flex flex-col items-center">
                  <span className="w-[54px] h-[16px] rounded-[2px] bg-[#363c38] border border-black/60 flex items-center justify-center font-mono-tech text-[7px] font-bold text-[#dbe1dd] tracking-wider">
                    RT-66
                  </span>
                  <span className="w-[38px] h-[3px] mt-1 bg-[#1e2320] rounded-full" />
                </div>
                <span className="w-[14px] h-[14px] rounded-full bg-[#242926] border-2 border-[#c2c8c4]" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Volume Knob, Track CRT Strip, & Compact TEAC VU Meter */}
        <div className="w-[218px] h-full flex flex-col justify-between items-center py-0.5">
          <div className="w-full flex items-center justify-around">
            <FlutedKnob
              label="VOLUME"
              size={84}
              options={VOLUME_OPTIONS}
              value={closestVolumeStep}
              onChange={(vol) => player.setVolume(vol)}
            />
          </div>

          {/* Dark recessed NOW PLAYING CRT strip */}
          <button
            type="button"
            onClick={onOpenSettings}
            title={player.trackTitle}
            className="w-full px-2.5 py-1.5 rounded-[4px] bg-[#0b130f] border border-[#2f3a34] text-left cursor-pointer hover:border-emerald-400/40"
            style={{ boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.9)' }}
          >
            <div className="flex items-center justify-between text-[8px] font-display font-bold tracking-[0.12em] uppercase text-emerald-400/80">
              <span>{player.playlistId ? 'TAPE PROGRAM' : 'NO PLAYLIST LOADED'}</span>
              {player.playlistLength > 0 && (
                <span>
                  {player.playlistIndex + 1}/{player.playlistLength}
                </span>
              )}
            </div>
            <div className="font-mono-tech text-[10px] font-bold text-[#ffbe6b] truncate mt-0.5">
              {player.error
                ? player.error
                : player.playlistId
                  ? player.trackTitle
                  : 'CLICK SETTINGS TO LOAD YT MUSIC'}
            </div>
          </button>

          {/* Single compact warm-cream TEAC VU Meter */}
          <div className="w-full flex flex-col items-center gap-0.5">
            <div className="w-full h-[96px]">
              <VuMeter
                label="OUTPUT LEVEL"
                value={vuLevel}
                readout={vuDbLabel}
                muted={player.isMuted}
                compact
                className="w-full h-full"
              />
            </div>
            <span className="font-display text-[10px] font-extrabold tracking-[0.09em] uppercase text-[#171d1a]">
              OUTPUT LEVEL (VU)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
