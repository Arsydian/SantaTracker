/**
 * Themed slide-over "Calibration & Patch Panel" Settings Drawer.
 * Provides controls for location (Lat/Lon + Geolocation), radar range, YouTube Music playlist,
 * 4 themes, Wall Monitor mode, CRT patina & burn-in shift, proximity interrupt, teletype strip,
 * Diagnostics Test Flight preview, and Shareable URL export.
 */

import { useEffect, useState } from 'react';
import { isValidLatLon } from '../../lib/geo';
import { extractPlaylistId } from '../../lib/youtube';
import {
  ALL_SCREENS,
  SCREEN_META,
  THEME_META,
  type AppSettings,
  type ProximityRadiusNm,
  type RadarRangeNm,
  type ScreenId,
  type ThemeId,
} from '../../types/settings';
import type { MissionPhase } from '../../types/telemetry';
import { ToggleSwitch } from '../hardware/ToggleSwitch';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  phase: MissionPhase;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
  getShareUrl: () => string;
}

const RADAR_RANGES: readonly RadarRangeNm[] = [25, 50, 100, 250];
const PROX_RADII: readonly ProximityRadiusNm[] = [100, 250, 500];
const CYCLE_INTERVALS = [15, 20, 30, 45, 60, 90, 120];

/**
 * Renders the slide-over Settings drawer styled with the active theme's hardware palette.
 */
export function SettingsDrawer({
  open,
  onClose,
  settings,
  phase,
  onUpdate,
  onResetDefaults,
  getShareUrl,
}: SettingsDrawerProps) {
  const [latInput, setLatInput] = useState(String(settings.lat));
  const [lonInput, setLonInput] = useState(String(settings.lon));
  const [labelInput, setLabelInput] = useState(settings.locationLabel);
  const [playlistInput, setPlaylistInput] = useState(settings.youtubePlaylist);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Sync local form buffers whenever drawer opens or settings reset.
  useEffect(() => {
    if (open) {
      setLatInput(String(settings.lat));
      setLonInput(String(settings.lon));
      setLabelInput(settings.locationLabel);
      setPlaylistInput(settings.youtubePlaylist);
      setGeoStatus(null);
      setCopiedUrl(false);
    }
  }, [open, settings.lat, settings.lon, settings.locationLabel, settings.youtubePlaylist]);

  // Close drawer on Escape key.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parsedLat = Number(latInput);
  const parsedLon = Number(lonInput);
  const coordsValid =
    latInput.trim() !== '' && lonInput.trim() !== '' && isValidLatLon(parsedLat, parsedLon);

  const commitLocation = (nextLat: number, nextLon: number, nextLabel: string) => {
    if (isValidLatLon(nextLat, nextLon)) {
      onUpdate({
        lat: Number(nextLat.toFixed(4)),
        lon: Number(nextLon.toFixed(4)),
        locationLabel: nextLabel.trim() || 'HOME SECTOR',
      });
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation unavailable.');
      return;
    }
    setGeoStatus('Acquiring GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(4));
        const nextLon = Number(pos.coords.longitude.toFixed(4));
        setLatInput(String(nextLat));
        setLonInput(String(nextLon));
        setLabelInput('LOCAL GPS SECTOR');
        commitLocation(nextLat, nextLon, 'LOCAL GPS SECTOR');
        setGeoStatus(`Locked (${nextLat}, ${nextLon})`);
      },
      (err) => {
        setGeoStatus(`Location error: ${err.message}`);
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const parsedPlaylistId = extractPlaylistId(playlistInput);
  const playlistDirtyValid = playlistInput.trim() === '' || parsedPlaylistId !== null;

  const handlePlaylistChange = (val: string) => {
    setPlaylistInput(val);
    if (val.trim() === '') {
      onUpdate({ youtubePlaylist: '' });
    } else {
      const id = extractPlaylistId(val);
      if (id) {
        onUpdate({ youtubePlaylist: val.trim() });
      }
    }
  };

  const effectiveRotation =
    settings.rotationScreens ??
    (phase === 'airborne' ? [...ALL_SCREENS] : (['countdown', 'radar'] as ScreenId[]));

  const toggleRotationScreen = (screen: ScreenId) => {
    const exists = effectiveRotation.includes(screen);
    let next = exists
      ? effectiveRotation.filter((s) => s !== screen)
      : [...effectiveRotation, screen];
    if (next.length === 0) {
      next = [screen];
    }
    onUpdate({ rotationScreens: next });
  };

  const handleCopyShareUrl = async () => {
    const url = getShareUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2600);
    } catch {
      window.prompt('Copy shareable NORAD-66 configuration URL:', url);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over drawer */}
      <aside
        aria-label="Station Calibration Settings"
        className="animate-drawer-in relative z-10 w-[min(27rem,95vw)] h-full border-l border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
        style={{ background: 'var(--drawer-bg)', backdropFilter: 'blur(20px)' }}
      >
        <header className="px-4 py-3 border-b border-[var(--panel-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-extrabold tracking-[0.14em] uppercase text-[var(--text-primary)] truncate">
              CALIBRATION &amp; PATCH PANEL
            </h2>
            <p className="font-mono-tech text-[10px] text-[var(--text-muted)] uppercase truncate">
              SAVED AUTOMATICALLY TO THIS BROWSER
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-btn px-2.5 py-1 rounded bg-black/40 font-display text-[11px] font-bold tracking-wider uppercase text-[var(--text-primary)] shrink-0 cursor-pointer"
          >
            CLOSE
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overflow-x-hidden drawer-scroll p-4 pr-5 space-y-5">
          {/* 1. Home Sector Location */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
                1. HOME SECTOR LOCATION
              </h3>
              <button
                type="button"
                onClick={handleUseMyLocation}
                className="tactile-btn px-2 py-1 rounded bg-black/45 font-display text-[10px] font-bold tracking-wider uppercase text-[var(--phosphor)] flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]">my_location</span>
                USE MY LOCATION
              </button>
            </div>

            <div>
              <label className="block font-mono-tech text-[10px] uppercase text-[var(--text-muted)] mb-1">
                SECTOR CALLSIGN / LABEL
              </label>
              <input
                type="text"
                value={labelInput}
                onChange={(e) => {
                  setLabelInput(e.target.value);
                  if (coordsValid) {
                    commitLocation(parsedLat, parsedLon, e.target.value);
                  }
                }}
                maxLength={32}
                placeholder="HOME SECTOR"
                className="w-full px-2.5 py-1.5 rounded bg-black/45 border border-[var(--panel-border)] font-mono-tech text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0">
                <label className="block font-mono-tech text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  LATITUDE (-90 TO 90)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min={-90}
                  max={90}
                  value={latInput}
                  onChange={(e) => {
                    setLatInput(e.target.value);
                    const nLat = Number(e.target.value);
                    if (isValidLatLon(nLat, parsedLon)) {
                      commitLocation(nLat, parsedLon, labelInput);
                    }
                  }}
                  className="w-full min-w-0 px-2.5 py-1.5 rounded bg-black/45 border border-[var(--panel-border)] font-mono-tech text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div className="min-w-0">
                <label className="block font-mono-tech text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  LONGITUDE (-180 TO 180)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min={-180}
                  max={180}
                  value={lonInput}
                  onChange={(e) => {
                    setLonInput(e.target.value);
                    const nLon = Number(e.target.value);
                    if (isValidLatLon(parsedLat, nLon)) {
                      commitLocation(parsedLat, nLon, labelInput);
                    }
                  }}
                  className="w-full min-w-0 px-2.5 py-1.5 rounded bg-black/45 border border-[var(--panel-border)] font-mono-tech text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            {!coordsValid && (
              <p className="font-mono-tech text-[10px] text-red-400">
                Enter valid finite coordinates (Lat -90..90, Lon -180..180).
              </p>
            )}
            {geoStatus && (
              <p className="font-mono-tech text-[10px] text-[var(--phosphor)]">{geoStatus}</p>
            )}
          </section>

          {/* 2. Radar & Units */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              2. RADAR &amp; WEATHER TELEMETRY
            </h3>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] text-[var(--text-primary)]">
                RADAR RANGE (NM)
              </span>
              <div className="flex gap-1">
                {RADAR_RANGES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onUpdate({ radarRangeNm: r })}
                    className={`tactile-btn px-2 py-1 rounded font-mono-tech text-[11px] cursor-pointer ${
                      settings.radarRangeNm === r
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                        : 'bg-black/40 text-[var(--text-muted)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] text-[var(--text-primary)]">
                TEMPERATURE UNITS
              </span>
              <div className="flex gap-1">
                {(['F', 'C'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => onUpdate({ tempUnit: unit })}
                    className={`tactile-btn px-3 py-1 rounded font-mono-tech text-[11px] cursor-pointer ${
                      settings.tempUnit === unit
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                        : 'bg-black/40 text-[var(--text-muted)]'
                    }`}
                  >
                    °{unit}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 3. YouTube Music Playlist */}
          <section className="space-y-2 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              3. YOUTUBE MUSIC TAPE REEL
            </h3>
            <input
              type="text"
              value={playlistInput}
              onChange={(e) => handlePlaylistChange(e.target.value)}
              placeholder="Paste YouTube Music playlist URL or PL... ID"
              className="w-full px-2.5 py-1.5 rounded bg-black/45 border border-[var(--panel-border)] font-mono-tech text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <div className="flex items-center justify-between text-[10px] font-mono-tech">
              {playlistInput.trim() === '' ? (
                <span className="text-[var(--text-muted)]">
                  Optional: public or unlisted YouTube / YT Music playlist.
                </span>
              ) : playlistDirtyValid ? (
                <span className="text-[var(--phosphor)]">
                  PLAYLIST LOCKED: {parsedPlaylistId}
                </span>
              ) : (
                <span className="text-red-400">
                  Unrecognized playlist URL or ID (expected ?list=... or PL...).
                </span>
              )}
            </div>
          </section>

          {/* 4. Theme Selector */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              4. CONSOLE THEME
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(THEME_META) as ThemeId[]).map((id) => {
                const meta = THEME_META[id];
                const active = settings.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdate({ theme: id })}
                    className={`tactile-btn p-2.5 rounded-md flex items-center justify-between gap-3 text-left cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                        : 'bg-black/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-xs font-extrabold tracking-wider uppercase text-[var(--text-primary)]">
                        {meta.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {meta.subtitle}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {meta.swatchColors.map((hex) => (
                        <span
                          key={hex}
                          className="w-3.5 h-3.5 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Wall Monitor Mode */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              5. WALL MONITOR MODE
            </h3>
            <ToggleSwitch
              checked={settings.wallMode}
              onChange={(val) => onUpdate({ wallMode: val })}
              label="Auto-Cycle Pages (Wall Mode)"
              description="Rotates selected screens continuously for 1080p/4K wall TVs."
            />

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] text-[var(--text-primary)]">
                CYCLE INTERVAL
              </span>
              <select
                value={settings.cycleIntervalSec}
                onChange={(e) => onUpdate({ cycleIntervalSec: Number(e.target.value) })}
                className="px-2.5 py-1 rounded bg-black/55 border border-[var(--panel-border)] font-mono-tech text-xs text-[var(--text-primary)]"
              >
                {CYCLE_INTERVALS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} SECONDS
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                  SCREENS IN ROTATION
                </span>
                <button
                  type="button"
                  onClick={() => onUpdate({ rotationScreens: null })}
                  className="font-mono-tech text-[10px] text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {settings.rotationScreens === null ? 'AUTO (BY PHASE)' : 'RESET TO AUTO'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_SCREENS.map((id) => {
                  const checked = effectiveRotation.includes(id);
                  return (
                    <label
                      key={id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded bg-black/30 border border-[var(--panel-border)] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRotationScreen(id)}
                        className="accent-[var(--accent)]"
                      />
                      <span className="font-mono-tech text-[10px] uppercase text-[var(--text-primary)]">
                        {SCREEN_META[id].shortLabel}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <ToggleSwitch
              checked={settings.autoHideChrome}
              onChange={(val) => onUpdate({ autoHideChrome: val })}
              label="Auto-Hide Chrome & Cursor"
              description="Fades top bar and pointer after 5s idle in Wall Mode."
            />
            <ToggleSwitch
              checked={settings.wakeLock}
              onChange={(val) => onUpdate({ wakeLock: val })}
              label="Screen Wake Lock"
              description="Keeps display awake while Wall Mode is active."
            />
          </section>

          {/* 6. CRT Patina & Burn-In Protection */}
          <section className="space-y-2 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              6. CRT PATINA &amp; DISPLAY
            </h3>
            <div className="grid grid-cols-1 gap-1.5">
              <ToggleSwitch
                checked={settings.crtScanlines}
                onChange={(val) => onUpdate({ crtScanlines: val })}
                label="CRT Phosphor Scanlines"
              />
              <ToggleSwitch
                checked={settings.crtBloom}
                onChange={(val) => onUpdate({ crtBloom: val })}
                label="Phosphor Text Bloom"
              />
              <ToggleSwitch
                checked={settings.crtGlare}
                onChange={(val) => onUpdate({ crtGlare: val })}
                label="Curved Tube Glass Glare"
              />
              <ToggleSwitch
                checked={settings.crtVignette}
                onChange={(val) => onUpdate({ crtVignette: val })}
                label="CRT Edge Vignette"
              />
              <ToggleSwitch
                checked={settings.burnInShift}
                onChange={(val) => onUpdate({ burnInShift: val })}
                label="OLED Burn-In Pixel Shift"
                description="Subtle 2-3px shift every 60s during Wall Mode."
              />
            </div>
          </section>

          {/* 7. Alerts & Teletype */}
          <section className="space-y-2 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              7. MISSION ALERTS &amp; TELETYPE
            </h3>
            <ToggleSwitch
              checked={settings.proximityInterrupt}
              onChange={(val) => onUpdate({ proximityInterrupt: val })}
              label="Santa Inbound Proximity Interrupt"
              description="Pauses rotation and locks Local Radar when SLEIGH-01 approaches."
            />
            {settings.proximityInterrupt && (
              <div className="flex items-center justify-between gap-2 pl-2">
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  ALERT RADIUS (NM)
                </span>
                <div className="flex gap-1">
                  {PROX_RADII.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onUpdate({ proximityRadiusNm: r })}
                      className={`tactile-btn px-2 py-0.5 rounded font-mono-tech text-[10px] cursor-pointer ${
                        settings.proximityRadiusNm === r
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                          : 'bg-black/40 text-[var(--text-muted)]'
                      }`}
                    >
                      {r} NM
                    </button>
                  ))}
                </div>
              </div>
            )}
            <ToggleSwitch
              checked={settings.showTeletype}
              disabled={settings.theme === 'cozy-north-pole'}
              onChange={(val) => onUpdate({ showTeletype: val })}
              label="1960s Teletype Dispatch Strip"
              description={
                settings.theme === 'cozy-north-pole'
                  ? 'Hidden in Cozy North Pole theme for period authenticity.'
                  : 'Scrolling bottom ticker for live radar & sleigh dispatches.'
              }
            />
          </section>

          {/* 8. Diagnostics Test Flight */}
          <section className="space-y-2 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              8. DIAGNOSTICS (OFF-SEASON PREVIEW)
            </h3>
            <ToggleSwitch
              checked={settings.testFlightEnabled}
              onChange={(val) => onUpdate({ testFlightEnabled: val })}
              label="Diagnostics: Test Flight Mode"
              description="Simulates airborne SLEIGH-01 telemetry prior to Christmas Eve."
            />
            {settings.testFlightEnabled && (
              <div className="space-y-2 p-2.5 rounded bg-black/30 border border-[var(--panel-border)]">
                <ToggleSwitch
                  checked={settings.testFlightNearUser}
                  onChange={(val) => onUpdate({ testFlightNearUser: val })}
                  label="Simulate Local Sector Flyover"
                  description="Sweeps SLEIGH-01 across your Home Sector radar & proximity alert."
                />
                {!settings.testFlightNearUser && (
                  <div>
                    <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-muted)] mb-1">
                      <span>GLOBAL ROUTE POSITION</span>
                      <span>{Math.round(settings.testFlightProgress * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.99}
                      step={0.01}
                      value={settings.testFlightProgress}
                      onChange={(e) => onUpdate({ testFlightProgress: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 9. Share & Reset */}
          <section className="space-y-2.5 pt-3 border-t border-white/10 pb-2">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              9. TV SYNC &amp; RESET
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="tactile-btn flex-1 py-2 px-3 rounded bg-[var(--accent-soft)] border-[var(--accent)] font-display text-xs font-extrabold tracking-wider uppercase text-[var(--accent)] cursor-pointer"
              >
                {copiedUrl ? 'COPIED SHAREABLE URL!' : 'COPY SHAREABLE URL'}
              </button>
              <button
                type="button"
                onClick={onResetDefaults}
                className="tactile-btn py-2 px-3 rounded bg-red-950/50 border-red-400/40 font-display text-xs font-bold tracking-wider uppercase text-red-300 cursor-pointer"
              >
                RESET
              </button>
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
