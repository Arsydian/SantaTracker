/**
 * Top hardware console bezel bar with station identifier, 5 tactile screen buttons,
 * wall-mode cycle progress indicator, UTC/Local clock, persistent YouTube mini-pill,
 * Wall Mode toggle, Fullscreen toggle, and Settings trigger.
 */

import { ALL_SCREENS, SCREEN_META, type ScreenId, type ThemeId } from '../../types/settings';
import type { MissionPhase } from '../../types/telemetry';
import { ChristmasLightsBar } from '../effects/ChristmasLightsBar';
import { SantaSleighFlyby } from '../effects/SantaSleighFlyby';
import { JewelLamp } from '../hardware/JewelLamp';

interface TopConsoleBarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  theme: ThemeId;
  phase: MissionPhase;
  isSimulated: boolean;
  now: Date;
  locationLabel: string;
  wallMode: boolean;
  onToggleWallMode: () => void;
  cycleRemainingSec: number;
  cycleIntervalSec: number;
  rotation: ScreenId[];
  chromeHidden: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  musicPlaying: boolean;
  musicTitle: string;
  hasPlaylist: boolean;
}

/**
 * Renders the top navigation and telemetry status bezel bar.
 */
export function TopConsoleBar({
  activeScreen,
  onSelectScreen,
  theme,
  phase,
  isSimulated,
  now,
  locationLabel,
  wallMode,
  onToggleWallMode,
  cycleRemainingSec,
  cycleIntervalSec,
  rotation,
  chromeHidden,
  isFullscreen,
  onToggleFullscreen,
  onOpenSettings,
  musicPlaying,
  musicTitle,
  hasPlaylist,
}: TopConsoleBarProps) {
  const utcStr = now.toISOString().slice(11, 19);
  const localStr = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const cycleProgressPct =
    wallMode && cycleIntervalSec > 0
      ? Math.max(0, Math.min(100, ((cycleIntervalSec - cycleRemainingSec) / cycleIntervalSec) * 100))
      : 0;

  const stationBrand =
    theme === 'modern-mission'
      ? { primary: 'MISSION CONTROL', secondary: 'SLEIGH-01 FLIGHT OPS' }
      : theme === 'cozy-north-pole'
        ? { primary: 'NORTH POLE', secondary: 'WORKSHOP DISPATCH' }
        : theme === 'silent-night-tech'
          ? { primary: 'SILENT NIGHT', secondary: 'TELEMETRY CONSOLE' }
          : { primary: 'NORAD-66', secondary: 'SANTA & AIRSPACE' };

  const audioTabLabel =
    theme === 'cozy-north-pole'
      ? 'TURNTABLE'
      : theme === 'modern-mission'
        ? 'COMMS AUDIO'
        : theme === 'silent-night-tech'
          ? 'AUDIO STREAM'
          : 'TAPE DECK';

  const isSilentNight = theme === 'silent-night-tech';

  return (
    <header
      className={`hardware-panel relative z-30 mx-3 mt-2.5 px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 shrink-0 transition-all duration-300 ${
        isSilentNight ? 'silent-night-header' : ''
      } ${
        chromeHidden ? 'opacity-0 -translate-y-3 pointer-events-none h-0 mt-0 py-0 overflow-hidden border-0' : 'opacity-100'
      }`}
    >
      {isSilentNight && !chromeHidden && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] z-0">
          <SantaSleighFlyby />
        </div>
      )}

      {/* Left: Station Brand & Mission Phase */}
      <div className="relative z-10 flex items-center gap-2 min-w-0 shrink overflow-hidden">
        <div className="flex items-center gap-2 min-w-0">
          <JewelLamp
            color={phase === 'airborne' ? 'red' : 'green'}
            active
            pulse={phase === 'airborne'}
            size="md"
          />
          <div className="min-w-0">
            <div className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--text-primary)] leading-none whitespace-nowrap">
              {stationBrand.primary}{' '}
              <span className="text-[var(--accent)] hidden 2xl:inline">
                {stationBrand.secondary}
              </span>
            </div>
            <div className="font-mono-tech text-[10px] tracking-wider uppercase text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5">
              <span className="truncate max-w-44">{locationLabel}</span>
              <span className="opacity-40">•</span>
              <span
                className={`whitespace-nowrap ${
                  phase === 'airborne' ? 'text-red-400 font-semibold' : 'text-[var(--phosphor)]'
                }`}
              >
                {phase === 'airborne'
                  ? isSimulated
                    ? 'TEST FLIGHT'
                    : 'AIRBORNE'
                  : phase === 'complete'
                    ? 'COMPLETE'
                    : 'PRE-LAUNCH'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Center: 4 Hardware Screen Selector Buttons */}
      <nav aria-label="Console Screens" className="relative z-10 flex items-center gap-1.5 shrink-0">
        {ALL_SCREENS.map((id) => {
          const meta = SCREEN_META[id];
          const isActive = activeScreen === id;
          const inRotation = rotation.includes(id);

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectScreen(id)}
              title={`${meta.title} (Key ${meta.code.replace('0', '')})`}
              className={`tactile-btn relative overflow-hidden px-2.5 py-1.5 rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                  : 'bg-black/35 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="material-symbols-outlined text-[15px] leading-none shrink-0">
                {meta.icon}
              </span>
              <span className="font-display text-[10px] font-extrabold tracking-[0.11em] uppercase hidden md:inline">
                {id === 'tapedeck' ? audioTabLabel : meta.shortLabel}
              </span>
              {wallMode && inRotation && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? 'bg-[var(--accent)]' : 'bg-[var(--phosphor)]/60'
                  }`}
                />
              )}
              {wallMode && isActive && rotation.length > 1 && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 h-0.5 bg-[var(--accent)] transition-all duration-700"
                  style={{ width: `${cycleProgressPct}%` }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Clocks, Audio Pill, Wall Mode, Fullscreen, Settings */}
      <div className="relative z-10 flex items-center gap-2 shrink-0">
        {hasPlaylist && (
          <button
            type="button"
            onClick={() => onSelectScreen('tapedeck')}
            title={musicTitle}
            className="tactile-btn hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/40 max-w-44 cursor-pointer"
          >
            <JewelLamp color="green" active={musicPlaying} pulse={musicPlaying} size="sm" />
            <span className="font-mono-tech text-[10px] truncate text-[var(--phosphor)]">
              {musicPlaying ? musicTitle : 'TAPE CUED'}
            </span>
          </button>
        )}

        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded bg-black/45 border border-[var(--panel-border)] font-mono-tech text-[11px]">
          <span className="text-[var(--text-muted)]">UTC</span>
          <span className="text-[var(--phosphor)] font-semibold">{utcStr}</span>
          <span className="text-white/20">|</span>
          <span className="text-[var(--text-muted)]">LOC</span>
          <span className="text-[var(--text-primary)] font-semibold">{localStr}</span>
        </div>

        <button
          type="button"
          onClick={onToggleWallMode}
          title="Toggle Wall Monitor Auto-Cycle Mode (Key W)"
          className={`tactile-btn px-2.5 py-1.5 rounded flex items-center gap-1.5 cursor-pointer ${
            wallMode
              ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300'
              : 'bg-black/40 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="material-symbols-outlined text-[15px]">tv</span>
          <span className="font-display text-[10px] font-bold tracking-wider uppercase hidden sm:inline">
            {wallMode ? `WALL ${cycleRemainingSec}S` : 'WALL'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title="Toggle Fullscreen (Key F)"
          className="tactile-btn p-1.5 rounded bg-black/40 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">
            {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Open Calibration & Patch Settings (Key S)"
          className="tactile-btn px-2.5 py-1.5 rounded bg-black/45 text-[var(--accent)] hover:brightness-110 flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">tune</span>
          <span className="font-display text-[10px] font-bold tracking-wider uppercase hidden sm:inline">
            SETTINGS
          </span>
        </button>
      </div>

      {isSilentNight && !chromeHidden && <ChristmasLightsBar />}
    </header>
  );
}
