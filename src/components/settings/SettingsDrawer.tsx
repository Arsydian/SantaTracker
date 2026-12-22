/**
 * Themed slide-over "Calibration & Patch Panel" Settings Drawer.
 * Provides controls for location (Lat/Lon + Geolocation), radar range, clock mode,
 * auto-track spotlight, YouTube Music playlist, theme preview (NORAD-66 active; others Coming Soon),
 * Wall Monitor kiosk mode, CRT patina & burn-in shift, proximity interrupt, Diagnostics Test Flight,
 * and Shareable URL export.
 */

import { useEffect, useRef, useState } from 'react';
import { isValidLatLon } from '../../lib/geo';
import { resolveTownName } from '../../lib/geocode';
import { extractPlaylistId } from '../../lib/youtube';
import {
  CHRISTMAS_LIGHT_MODES,
  DEFAULT_PLAYLIST_URL,
  THEME_META,
  type AppSettings,
  type ChristmasLightSpeed,
  type ClockMode,
  type ProximityRadiusNm,
  type RadarRangeNm,
  type ThemeId,
} from '../../types/settings';
import { ToggleSwitch } from '../hardware/ToggleSwitch';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
  getShareUrl: () => string;
  onReplayTour: () => void;
  onTestSleighBells: () => Promise<boolean> | void;
}

const RADAR_RANGES: readonly RadarRangeNm[] = [25, 50, 100, 250];
const PROX_RADII: readonly ProximityRadiusNm[] = [100, 250, 500];
const CLOCK_MODES: readonly ClockMode[] = ['utc', 'local'];
const LIGHT_SPEEDS: readonly ChristmasLightSpeed[] = ['slow', 'med', 'fast'];

/**
 * Renders the slide-over Settings drawer opened from the blinking SETTINGS annunciator tile.
 */
export function SettingsDrawer({
  open,
  onClose,
  settings,
  onUpdate,
  onResetDefaults,
  getShareUrl,
  onReplayTour,
  onTestSleighBells,
}: SettingsDrawerProps) {
  const [latInput, setLatInput] = useState(String(settings.lat));
  const [lonInput, setLonInput] = useState(String(settings.lon));
  const [labelInput, setLabelInput] = useState(settings.locationLabel);
  const [playlistInput, setPlaylistInput] = useState(settings.youtubePlaylist);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [bellsPreviewing, setBellsPreviewing] = useState(false);
  const bellsTimerRef = useRef<number | null>(null);
  const lastResolvedCoordsRef = useRef<string>(`${settings.lat.toFixed(2)},${settings.lon.toFixed(2)}`);

  useEffect(() => {
    if (!open && bellsTimerRef.current !== null) {
      window.clearTimeout(bellsTimerRef.current);
      bellsTimerRef.current = null;
      setBellsPreviewing(false);
    }
    return () => {
      if (bellsTimerRef.current !== null) {
        window.clearTimeout(bellsTimerRef.current);
        bellsTimerRef.current = null;
      }
    };
  }, [open]);

  // Sync local form buffers whenever drawer opens or settings reset.
  useEffect(() => {
    if (open) {
      setLatInput(String(settings.lat));
      setLonInput(String(settings.lon));
      setLabelInput(settings.locationLabel);
      setPlaylistInput(settings.youtubePlaylist);
      setGeoStatus(null);
      setCopiedUrl(false);
      lastResolvedCoordsRef.current = `${settings.lat.toFixed(2)},${settings.lon.toFixed(2)}`;
    }
  }, [open, settings.lat, settings.lon, settings.locationLabel, settings.youtubePlaylist]);

  // Debounced reverse-geocode when the user manually edits latitude/longitude.
  useEffect(() => {
    if (!open) return;
    const pLat = Number(latInput);
    const pLon = Number(lonInput);
    if (latInput.trim() === '' || lonInput.trim() === '' || !isValidLatLon(pLat, pLon)) {
      return;
    }
    const coordKey = `${pLat.toFixed(2)},${pLon.toFixed(2)}`;
    if (coordKey === lastResolvedCoordsRef.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void resolveTownName(pLat, pLon, controller.signal).then((town) => {
        if (controller.signal.aborted) return;
        lastResolvedCoordsRef.current = coordKey;
        if (town) {
          setLabelInput(town);
          onUpdate({
            lat: Number(pLat.toFixed(4)),
            lon: Number(pLon.toFixed(4)),
            locationLabel: town,
          });
          setGeoStatus(`Town resolved: ${town}`);
        }
      });
    }, 500);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, latInput, lonInput, onUpdate]);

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
        lastResolvedCoordsRef.current = `${nextLat.toFixed(2)},${nextLon.toFixed(2)}`;
        setLatInput(String(nextLat));
        setLonInput(String(nextLon));
        setGeoStatus(`Locked (${nextLat}, ${nextLon}) — resolving town...`);
        void resolveTownName(nextLat, nextLon).then((town) => {
          const finalTown = town ?? 'LOCAL';
          setLabelInput(finalTown);
          commitLocation(nextLat, nextLon, finalTown);
          setGeoStatus(`Locked (${finalTown} • ${nextLat}, ${nextLon})`);
        });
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
                TOWN / CITY NAME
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
                placeholder="WASHINGTON"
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

          {/* 2. Radar, Clock & Units */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              2. RADAR, CLOCK &amp; TELEMETRY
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
                CLOCK DISPLAY
              </span>
              <div className="flex gap-1">
                {CLOCK_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdate({ clockMode: mode })}
                    className={`tactile-btn px-3 py-1 rounded font-mono-tech text-[11px] uppercase cursor-pointer ${
                      settings.clockMode === mode
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                        : 'bg-black/40 text-[var(--text-muted)]'
                    }`}
                  >
                    {mode}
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

            <ToggleSwitch
              checked={settings.autoTrack}
              onChange={(val) => onUpdate({ autoTrack: val })}
              label="Auto-Track Closest Contact"
              description="Automatically locks TARGET strip & azimuth/altitude dials onto nearest radar blip."
            />
          </section>

          {/* 3. YouTube Music Playlist */}
          <section className="space-y-2 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
                3. YOUTUBE MUSIC TAPE REEL
              </h3>
              {playlistInput.trim() !== DEFAULT_PLAYLIST_URL && (
                <button
                  type="button"
                  onClick={() => handlePlaylistChange(DEFAULT_PLAYLIST_URL)}
                  className="tactile-btn px-2 py-0.5 rounded bg-black/45 font-mono-tech text-[9.5px] font-bold uppercase text-[var(--phosphor)] cursor-pointer"
                >
                  USE DEFAULT
                </button>
              )}
            </div>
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

          {/* 4. Console Theme */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              4. CONSOLE THEME
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(THEME_META) as ThemeId[]).map((id) => {
                const meta = THEME_META[id];
                const active = settings.theme === id;
                const disabled = Boolean(meta.comingSoon);
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (!disabled) onUpdate({ theme: id });
                    }}
                    className={`tactile-btn p-2.5 rounded-md flex items-center justify-between gap-3 text-left ${
                      disabled
                        ? 'bg-black/25 opacity-55 cursor-not-allowed'
                        : active
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] cursor-pointer'
                          : 'bg-black/35 cursor-pointer'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xs font-extrabold tracking-wider uppercase text-[var(--text-primary)]">
                          {meta.name}
                        </span>
                        {disabled && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono-tech text-[9px] font-bold uppercase text-amber-300">
                            COMING SOON
                          </span>
                        )}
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

            {settings.theme === 'silent-night-tech' && (
              <div className="mt-2 p-2.5 rounded-md bg-black/30 border border-[var(--panel-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] font-bold tracking-[0.12em] uppercase text-[var(--text-primary)]">
                    SILENT NIGHT LIGHTS
                  </span>
                  <span className="font-mono-tech text-[9.5px] uppercase text-[var(--accent)]">
                    {CHRISTMAS_LIGHT_MODES.find((m) => m.id === settings.silentNightLightMode)?.label}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {CHRISTMAS_LIGHT_MODES.map((m) => {
                    const active = settings.silentNightLightMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdate({ silentNightLightMode: m.id })}
                        className={`tactile-btn py-1.5 px-1.5 rounded font-mono-tech text-[10px] font-bold cursor-pointer truncate ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                            : 'bg-black/40 text-[var(--text-muted)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {settings.silentNightLightMode !== 'steady' &&
                  settings.silentNightLightMode !== 'off' && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                        SPEED
                      </span>
                      <div className="flex gap-1">
                        {LIGHT_SPEEDS.map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => onUpdate({ silentNightLightSpeed: spd })}
                            className={`tactile-btn px-2.5 py-0.5 rounded font-mono-tech text-[10px] uppercase cursor-pointer ${
                              settings.silentNightLightSpeed === spd
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]'
                                : 'bg-black/40 text-[var(--text-muted)]'
                            }`}
                          >
                            {spd}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}
          </section>

          {/* 5. Wall Monitor Kiosk Mode */}
          <section className="space-y-2.5 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              5. WALL MONITOR KIOSK MODE
            </h3>
            <ToggleSwitch
              checked={settings.wallMode}
              onChange={(val) => onUpdate({ wallMode: val })}
              label="Wall Monitor Kiosk Mode"
              description="Locks 16:9 station display for 1080p/4K wall TVs with idle cursor hiding & Wake Lock."
            />
            <ToggleSwitch
              checked={settings.autoHideChrome}
              onChange={(val) => onUpdate({ autoHideChrome: val })}
              label="Auto-Hide Idle Pointer"
              description="Hides cursor after 5 seconds of inactivity while Wall Mode is active."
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

          {/* 7. Proximity Interrupt */}
          <section className="space-y-2 pt-3 border-t border-white/10">
            <h3 className="font-display text-xs font-extrabold tracking-[0.14em] uppercase text-[var(--accent)]">
              7. PROXIMITY INTERRUPT ALERT
            </h3>
            <ToggleSwitch
              checked={settings.proximityInterrupt}
              onChange={(val) => onUpdate({ proximityInterrupt: val })}
              label="Santa Inbound Proximity Alert"
              description="Flashes alert banner & annunciator when SLEIGH-01 approaches your sector."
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
              checked={settings.overheadSleighBells}
              onChange={(val) => onUpdate({ overheadSleighBells: val })}
              label="Overhead Sleigh Bells Sound"
              description="Plays a sleigh bells chime when SLEIGH-01 passes overhead of your Home Sector."
            />
            {settings.overheadSleighBells && (
              <div className="pl-2 space-y-2">
                <div>
                  <div className="flex justify-between font-mono-tech text-[10px] text-[var(--text-muted)] mb-1">
                    <span>SLEIGH BELLS VOLUME</span>
                    <span className="tabular-nums text-[var(--text-primary)] font-bold">
                      {settings.sleighBellsVolume}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    aria-label="Sleigh bells volume"
                    value={settings.sleighBellsVolume}
                    onChange={(e) => onUpdate({ sleighBellsVolume: Number(e.target.value) })}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  disabled={settings.sleighBellsVolume === 0}
                  onClick={() => {
                    if (bellsTimerRef.current !== null) {
                      window.clearTimeout(bellsTimerRef.current);
                    }
                    setBellsPreviewing(true);
                    void onTestSleighBells();
                    bellsTimerRef.current = window.setTimeout(() => {
                      bellsTimerRef.current = null;
                      setBellsPreviewing(false);
                    }, 6000);
                  }}
                  className="tactile-btn w-full py-1.5 px-3 rounded bg-black/40 border-[var(--panel-border)] font-display text-[10.5px] font-bold tracking-[0.1em] uppercase text-[var(--accent)] hover:bg-[var(--accent-soft)] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {settings.sleighBellsVolume === 0 ? 'volume_off' : 'notifications_active'}
                  </span>
                  {settings.sleighBellsVolume === 0
                    ? 'MUTED (0%)'
                    : bellsPreviewing
                      ? 'CHIMING SLEIGH BELLS...'
                      : 'TEST SLEIGH BELLS'}
                </button>
              </div>
            )}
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
            <button
              type="button"
              onClick={onReplayTour}
              className="tactile-btn w-full py-1.5 px-3 rounded bg-black/40 font-mono-tech text-[10.5px] font-bold tracking-[0.1em] uppercase text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              REPLAY WELCOME TOUR (3 CARDS)
            </button>
          </section>
        </div>
      </aside>
    </div>
  );
}
