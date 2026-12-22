/**
 * Root application component for the NORAD-66 Santa & Airspace Telemetry Console.
 * Scales the locked 1920x1080 single-page console with CSS `contain` fitting inside any
 * 16:9 or non-16:9 viewport, mounts the persistent hidden YouTube IFrame Player,
 * polls live ADS-B & Open-Meteo feeds, and wires Wall Monitor mode & Settings.
 */

import { useEffect, useState } from 'react';
import { ProximityBanner } from './components/effects/ProximityBanner';
import {
  hasSeenOnboarding,
  markOnboardingSeen,
  WelcomeTour,
} from './components/onboarding/WelcomeTour';
import { SettingsDrawer } from './components/settings/SettingsDrawer';
import { NoradConsole } from './consoles/NoradConsole';
import { NorthPoleConsole } from './consoles/NorthPoleConsole';
import { SilentNightConsole } from './consoles/SilentNightConsole';
import { TechTelemetryConsole } from './consoles/TechTelemetryConsole';
import { useFlights } from './hooks/useFlights';
import { useLiveClock } from './hooks/useLiveClock';
import { useOverheadSleighBells } from './hooks/useOverheadSleighBells';
import { useSettings } from './hooks/useSettings';
import { useWallMonitor } from './hooks/useWallMonitor';
import { useWeather } from './hooks/useWeather';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';

const CONSOLE_WIDTH = 1920;
const CONSOLE_HEIGHT = 1080;

function computeContainScale(): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.innerWidth / CONSOLE_WIDTH, window.innerHeight / CONSOLE_HEIGHT);
}

/**
 * Main NORAD-66 single-page telemetry console and state coordinator.
 */
export function App() {
  const { settings, updateSettings, resetDefaults, getShareUrl } = useSettings();
  const { now, mission } = useLiveClock(settings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isWallUrl = new URLSearchParams(window.location.search).get('mode') === 'wall';
    return !isWallUrl && !hasSeenOnboarding();
  });
  const [proximityDismissed, setProximityDismissed] = useState(false);
  const [scale, setScale] = useState<number>(() => computeContainScale());

  const flights = useFlights(settings.lat, settings.lon, settings.radarRangeNm);
  const weather = useWeather(settings.lat, settings.lon);
  const player = useYouTubePlayer(settings.youtubePlaylist);
  const sleighBells = useOverheadSleighBells({
    mission,
    settings,
    isMuted: player.isMuted,
  });

  // Recompute `contain` transform scale cleanly on viewport resize.
  useEffect(() => {
    const onResize = () => setScale(computeContainScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Proximity Interrupt: triggers when SLEIGH-01 is airborne inside the configured radius.
  const withinProximity =
    mission.phase === 'airborne' &&
    settings.proximityInterrupt &&
    mission.sleigh.distanceToUserNm <= settings.proximityRadiusNm;

  useEffect(() => {
    if (!withinProximity) {
      setProximityDismissed(false);
    }
  }, [withinProximity]);

  const proximityAlertActive = withinProximity && !proximityDismissed;

  const wall = useWallMonitor({
    wallMode: settings.wallMode,
    paused: settingsOpen || tourOpen || proximityAlertActive,
    autoHideChrome: settings.autoHideChrome,
    wakeLockEnabled: settings.wakeLock,
    burnInShiftEnabled: settings.burnInShift,
  });

  // Global keyboard shortcuts (disabled while onboarding tour or inputs are active).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (tourOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'w' || e.key === 'W') {
        updateSettings({ wallMode: !settings.wallMode });
      } else if (e.key === 'f' || e.key === 'F') {
        wall.toggleFullscreen();
      } else if (e.key === 's' || e.key === 'S') {
        setSettingsOpen((o) => !o);
      } else if (e.key === ' ') {
        if (player.playlistId) {
          e.preventDefault();
          player.togglePlay();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.wallMode, updateSettings, wall, player, tourOpen]);

  return (
    <div
      data-theme={settings.theme}
      data-crt-scanlines={String(settings.crtScanlines)}
      data-crt-bloom={String(settings.crtBloom)}
      data-crt-glare={String(settings.crtGlare)}
      data-crt-vignette={String(settings.crtVignette)}
      className={`h-screen w-screen overflow-hidden flex items-center justify-center relative ${
        settings.theme === 'cozy-north-pole'
          ? 'bg-[#1a0f08]'
          : settings.theme === 'modern-mission'
            ? 'bg-[#050912]'
            : settings.theme === 'silent-night-tech'
              ? 'bg-[#070a10]'
              : 'bg-[#1b221e]'
      } ${wall.chromeHidden ? 'cursor-none' : ''}`}
    >
      {/* Persistent hidden YouTube IFrame container mounted outside console scaling */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-72 h-40 opacity-0 pointer-events-none"
      >
        <div id={player.containerId} />
      </div>

      {/* Floating Inbound Proximity Banner overlay (never shifts 1920x1080 console grid) */}
      {proximityAlertActive && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-40 w-[min(56rem,94vw)]">
          <ProximityBanner
            distanceNm={mission.sleigh.distanceToUserNm}
            etaSec={mission.sleigh.userFlyoverEtaSec}
            isSimulated={mission.isSimulated}
            onDismiss={() => setProximityDismissed(true)}
          />
        </div>
      )}

      {/* Centered 1920x1080 Console Chassis scaled cleanly with `contain` + burn-in shift */}
      <div
        className="origin-center transition-transform duration-1000"
        style={{
          width: CONSOLE_WIDTH,
          height: CONSOLE_HEIGHT,
          transform: `translate(${wall.burnInOffset.x}px, ${wall.burnInOffset.y}px) scale(${scale})`,
        }}
      >
        {settings.theme === 'cozy-north-pole' ? (
          <NorthPoleConsole
            now={now}
            mission={mission}
            settings={settings}
            onUpdateSettings={updateSettings}
            aircraft={flights.aircraft}
            flightStatus={flights.status}
            flightSource={flights.source}
            flightError={flights.error}
            weather={weather.weather}
            weatherStatus={weather.status}
            player={player}
            inboundAlert={proximityAlertActive}
            isFullscreen={wall.isFullscreen}
            onToggleFullscreen={wall.toggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : settings.theme === 'modern-mission' ? (
          <TechTelemetryConsole
            now={now}
            mission={mission}
            settings={settings}
            onUpdateSettings={updateSettings}
            aircraft={flights.aircraft}
            flightStatus={flights.status}
            flightSource={flights.source}
            flightError={flights.error}
            weather={weather.weather}
            weatherStatus={weather.status}
            player={player}
            inboundAlert={proximityAlertActive}
            isFullscreen={wall.isFullscreen}
            onToggleFullscreen={wall.toggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : settings.theme === 'silent-night-tech' ? (
          <SilentNightConsole
            now={now}
            mission={mission}
            settings={settings}
            onUpdateSettings={updateSettings}
            aircraft={flights.aircraft}
            flightStatus={flights.status}
            flightSource={flights.source}
            flightError={flights.error}
            weather={weather.weather}
            weatherStatus={weather.status}
            player={player}
            inboundAlert={proximityAlertActive}
            isFullscreen={wall.isFullscreen}
            onToggleFullscreen={wall.toggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
            onRefreshFlights={flights.refreshNow}
          />
        ) : (
          <NoradConsole
            now={now}
            mission={mission}
            settings={settings}
            onUpdateSettings={updateSettings}
            aircraft={flights.aircraft}
            flightStatus={flights.status}
            flightSource={flights.source}
            flightError={flights.error}
            weather={weather.weather}
            weatherStatus={weather.status}
            player={player}
            inboundAlert={proximityAlertActive}
            isFullscreen={wall.isFullscreen}
            onToggleFullscreen={wall.toggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </div>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSettings}
        onResetDefaults={resetDefaults}
        getShareUrl={getShareUrl}
        onReplayTour={() => {
          setSettingsOpen(false);
          setTourOpen(true);
        }}
        onTestSleighBells={sleighBells.previewBells}
      />

      <WelcomeTour
        open={tourOpen}
        onComplete={() => {
          markOnboardingSeen();
          setTourOpen(false);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
      />
    </div>
  );
}

export default App;
