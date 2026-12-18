/**
 * Root application component for NORAD-66 Santa & Airspace Telemetry Console.
 * Wires persistent YouTube playback, live ADS-B & Open-Meteo polling, Wall Monitor auto-cycling,
 * Proximity Interrupt alerts, 4 visual themes, and all 5 animated 16:9 screens.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ProximityBanner } from './components/effects/ProximityBanner';
import { SnowCanvas } from './components/effects/SnowCanvas';
import { TeletypeStrip } from './components/layout/TeletypeStrip';
import { TopConsoleBar } from './components/layout/TopConsoleBar';
import { SettingsDrawer } from './components/settings/SettingsDrawer';
import { useDispatchLog } from './hooks/useDispatchLog';
import { useFlights } from './hooks/useFlights';
import { useLiveClock } from './hooks/useLiveClock';
import { useSettings } from './hooks/useSettings';
import { useWallMonitor } from './hooks/useWallMonitor';
import { useWeather } from './hooks/useWeather';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';
import { getEffectiveRotation } from './lib/mission';
import { CountdownScreen } from './screens/CountdownScreen';
import { GlobalPathScreen } from './screens/GlobalPathScreen';
import { LocalRadarScreen } from './screens/LocalRadarScreen';
import { ReindeerBioScreen } from './screens/ReindeerBioScreen';
import { TapeDeckScreen } from './screens/TapeDeckScreen';
import { ALL_SCREENS, type ScreenId } from './types/settings';

/**
 * Main NORAD-66 console layout and state coordinator.
 */
export function App() {
  const { settings, updateSettings, resetDefaults, getShareUrl } = useSettings();
  const { now, mission } = useLiveClock(settings);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('countdown');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [proximityDismissed, setProximityDismissed] = useState(false);

  const { events, logSectorDelta } = useDispatchLog(mission, settings.locationLabel);
  const flights = useFlights(
    settings.lat,
    settings.lon,
    settings.radarRangeNm,
    logSectorDelta,
  );
  const weather = useWeather(settings.lat, settings.lon);
  const player = useYouTubePlayer(settings.youtubePlaylist);

  const effectiveRotation = useMemo(
    () => getEffectiveRotation(settings, mission.phase),
    [settings, mission.phase],
  );

  // Proximity Interrupt: triggers when SLEIGH-01 is airborne inside the configured radius.
  const withinProximity =
    mission.phase === 'airborne' &&
    settings.proximityInterrupt &&
    mission.sleigh.distanceToUserNm <= settings.proximityRadiusNm;

  // Reset dismiss latch once Santa leaves the proximity zone.
  useEffect(() => {
    if (!withinProximity) {
      setProximityDismissed(false);
    }
  }, [withinProximity]);

  const proximityAlertActive = withinProximity && !proximityDismissed;

  // Automatically jump to Local Radar when proximity alert activates.
  const prevAlertRef = useRef(false);
  useEffect(() => {
    if (proximityAlertActive && !prevAlertRef.current) {
      setActiveScreen('radar');
    }
    prevAlertRef.current = proximityAlertActive;
  }, [proximityAlertActive]);

  const wall = useWallMonitor({
    wallMode: settings.wallMode,
    cycleIntervalSec: settings.cycleIntervalSec,
    rotation: effectiveRotation,
    activeScreen,
    onChangeScreen: setActiveScreen,
    paused: settingsOpen || proximityAlertActive,
    autoHideChrome: settings.autoHideChrome,
    wakeLockEnabled: settings.wakeLock,
    burnInShiftEnabled: settings.burnInShift,
  });

  // Global keyboard shortcuts (disabled when typing in inputs/textareas/selects).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key >= '1' && e.key <= '5') {
        const idx = Number(e.key) - 1;
        if (ALL_SCREENS[idx]) {
          setActiveScreen(ALL_SCREENS[idx]);
        }
      } else if (e.key === 'w' || e.key === 'W') {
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
  }, [settings.wallMode, updateSettings, wall, player]);

  return (
    <div
      data-theme={settings.theme}
      data-crt-scanlines={String(settings.crtScanlines)}
      data-crt-bloom={String(settings.crtBloom)}
      data-crt-glare={String(settings.crtGlare)}
      data-crt-vignette={String(settings.crtVignette)}
      className={`chassis-bg h-screen w-screen overflow-hidden flex flex-col relative ${
        wall.chromeHidden ? 'cursor-none' : ''
      }`}
    >
      {/* Falling snow effect strictly in Silent Night Tech theme */}
      {settings.theme === 'silent-night-tech' && <SnowCanvas />}

      {/* Persistent hidden YouTube IFrame container — never unmounts on screen cycle */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-72 h-40 opacity-0 pointer-events-none"
      >
        <div id={player.containerId} />
      </div>

      {/* Burn-in protection micro-shift wrapper */}
      <div
        className="relative z-10 flex-1 min-h-0 flex flex-col transition-transform duration-1000"
        style={{
          transform: `translate(${wall.burnInOffset.x}px, ${wall.burnInOffset.y}px)`,
        }}
      >
        <TopConsoleBar
          activeScreen={activeScreen}
          onSelectScreen={setActiveScreen}
          theme={settings.theme}
          phase={mission.phase}
          isSimulated={mission.isSimulated}
          now={now}
          locationLabel={settings.locationLabel}
          wallMode={settings.wallMode}
          onToggleWallMode={() => updateSettings({ wallMode: !settings.wallMode })}
          cycleRemainingSec={wall.cycleRemainingSec}
          cycleIntervalSec={settings.cycleIntervalSec}
          rotation={effectiveRotation}
          chromeHidden={wall.chromeHidden}
          isFullscreen={wall.isFullscreen}
          onToggleFullscreen={wall.toggleFullscreen}
          onOpenSettings={() => setSettingsOpen(true)}
          musicPlaying={player.isPlaying}
          musicTitle={player.trackTitle}
          hasPlaylist={Boolean(player.playlistId)}
        />

        {proximityAlertActive && (
          <ProximityBanner
            distanceNm={mission.sleigh.distanceToUserNm}
            etaSec={mission.sleigh.userFlyoverEtaSec}
            isSimulated={mission.isSimulated}
            onDismiss={() => setProximityDismissed(true)}
          />
        )}

        {/* Active Dashboard Screen Viewport (16:9 no-scroll) */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeScreen === 'countdown' && (
            <CountdownScreen
              now={now}
              mission={mission}
              settings={settings}
              weather={weather.weather}
              weatherStatus={weather.status}
              flightStatus={flights.status}
              flightCount={flights.aircraft.length}
              musicPlaying={player.isPlaying}
              hasPlaylist={Boolean(player.playlistId)}
              wakeLockActive={wall.wakeLockActive}
            />
          )}

          {activeScreen === 'radar' && (
            <LocalRadarScreen
              settings={settings}
              onChangeRange={(r) => updateSettings({ radarRangeNm: r })}
              mission={mission}
              aircraft={flights.aircraft}
              flightStatus={flights.status}
              flightSource={flights.source}
              flightError={flights.error}
              weather={weather.weather}
              events={events}
            />
          )}

          {activeScreen === 'global' && (
            <GlobalPathScreen
              now={now}
              mission={mission}
              settings={settings}
              theme={settings.theme}
            />
          )}

          {activeScreen === 'reindeer' && (
            <ReindeerBioScreen mission={mission} settings={settings} />
          )}

          {activeScreen === 'tapedeck' && (
            <TapeDeckScreen
              player={player}
              theme={settings.theme}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </main>

        {settings.showTeletype && settings.theme !== 'cozy-north-pole' && (
          <TeletypeStrip events={events} chromeHidden={wall.chromeHidden} />
        )}
      </div>

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        phase={mission.phase}
        onUpdate={updateSettings}
        onResetDefaults={resetDefaults}
        getShareUrl={getShareUrl}
      />
    </div>
  );
}
export default App;
