/**
 * Screen 03: NORAD-66 Global Flight Path & Altitude Telemetry.
 * Renders an accurate Mercator projection world map with international country borders,
 * real-time solar day/night terminator, curved great-circle SLEIGH-01 trajectory,
 * planned & live altitude profile (FL000-FL450), flush delivery counter, and upcoming waypoints.
 */

import { useMemo } from 'react';
import { CircularGauge } from '../components/hardware/CircularGauge';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { NixieDisplay } from '../components/hardware/NixieDisplay';
import { formatCoord } from '../lib/geo';
import { formatDurationCompact } from '../lib/mission';
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  buildMercatorRouteSegments,
  buildSolarTerminatorPath,
  getWorldMapGeometry,
  projectMercator,
} from '../lib/worldMap';
import type { AppSettings, ThemeId } from '../types/settings';
import type { MissionState } from '../types/telemetry';

interface GlobalPathScreenProps {
  now: Date;
  mission: MissionState;
  settings: AppSettings;
  theme: ThemeId;
}

/**
 * Renders the Global Flight Path & Altitude Telemetry screen with Mercator world map.
 */
export function GlobalPathScreen({ now, mission, settings, theme }: GlobalPathScreenProps) {
  const isAirborne = mission.phase === 'airborne';
  const worldGeo = useMemo(() => getWorldMapGeometry(), []);

  const allSegments = useMemo(
    () => buildMercatorRouteSegments(mission.routeWaypoints),
    [mission.routeWaypoints],
  );
  const completedWaypoints = useMemo(
    () => mission.routeWaypoints.filter((w) => w.progress <= mission.routeProgress),
    [mission.routeWaypoints, mission.routeProgress],
  );
  const activeSegments = useMemo(
    () => buildMercatorRouteSegments(completedWaypoints),
    [completedWaypoints],
  );
  const nightPath = useMemo(() => buildSolarTerminatorPath(now), [now]);

  const [userX, userY] = projectMercator(settings.lon, settings.lat);
  const [sleighX, sleighY] = projectMercator(mission.sleigh.lon, mission.sleigh.lat);

  // Planned altitude profile points across all waypoints (FL000-FL450).
  const altPoints = mission.routeWaypoints.map((wp, idx) => {
    const x = (idx / Math.max(1, mission.routeWaypoints.length - 1)) * 556 + 24;
    const y = 96 - (wp.altitudeFl / 450) * 76;
    return { x, y, progress: wp.progress };
  });

  const altPolyline = altPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const altAreaPath =
    altPoints.length > 0
      ? `M ${altPoints[0].x.toFixed(1)},96 ` +
        altPoints.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
        ` L ${altPoints[altPoints.length - 1].x.toFixed(1)},96 Z`
      : '';
  const activeAltPoints = altPoints.filter((p) => p.progress <= mission.routeProgress);
  const activeAltPolyline = activeAltPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const giftsShort = (mission.sleigh.giftsDelivered / 1_000_000).toFixed(1).padStart(6, '0');
  const isCozyChart = theme === 'cozy-north-pole';

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Main Mercator World Trajectory Map (Cols 1-9, Rows 1-8) */}
      <ConsolePanel
        title="GLOBAL TRAJECTORY & LIVE CORRIDORS"
        subtitle={
          isAirborne
            ? `MERCATOR TRACK: ${mission.sleigh.currentCity.toUpperCase()} -> ${mission.sleigh.nextCity.toUpperCase()}`
            : 'MERCATOR PROJECTION WITH COUNTRY BORDERS • PRE-LAUNCH ROUTE PREVIEW'
        }
        lampColor={isAirborne ? 'red' : 'amber'}
        lampPulse={isAirborne}
        className="col-span-12 lg:col-span-9 row-span-8"
        headerRight={
          <span className="label-plate px-2 py-0.5 rounded font-mono-tech text-[10px]">
            {isAirborne ? `${mission.sleigh.progressPct}% COMPLETE` : 'PLANNED ROUTE'}
          </span>
        }
      >
        <CrtScreen className="flex-1 p-1.5">
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block rounded"
            style={{ background: 'var(--map-ocean)' }}
          >
            <defs>
              <clipPath id="mercatorMapClip">
                <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} />
              </clipPath>
            </defs>

            <g clipPath="url(#mercatorMapClip)">
              {/* Accurate world landmasses */}
              <path d={worldGeo.landPath} fill="var(--map-land)" />

              {/* International country borders */}
              <path
                d={worldGeo.bordersPath}
                fill="none"
                stroke="var(--map-border)"
                strokeWidth="0.75"
              />

              {/* Crisp coastlines */}
              <path
                d={worldGeo.coastlinePath}
                fill="none"
                stroke="var(--map-coast)"
                strokeWidth="1.05"
              />

              {/* Real-time solar night-side hemisphere */}
              <path d={nightPath} fill="var(--map-night)" />

              {/* Planned 28-hour curved great-circle trajectory */}
              {allSegments.map((d, idx) => (
                <path
                  key={`plan-${idx}`}
                  d={d}
                  fill="none"
                  stroke={isCozyChart ? '#991b1b' : 'var(--accent)'}
                  strokeOpacity={isCozyChart ? '0.55' : '0.42'}
                  strokeWidth="1.6"
                  strokeDasharray="5 4"
                />
              ))}

              {/* Active flown trail when airborne */}
              {isAirborne &&
                activeSegments.map((d, idx) => (
                  <path
                    key={`active-${idx}`}
                    d={d}
                    fill="none"
                    stroke={isCozyChart ? '#b91c1c' : 'var(--phosphor)'}
                    strokeWidth="2.6"
                  />
                ))}

              {/* Waypoint nodes */}
              {mission.routeWaypoints.map((wp) => {
                const [wx, wy] = projectMercator(wp.lon, wp.lat);
                return (
                  <circle
                    key={wp.id}
                    cx={wx}
                    cy={wy}
                    r={wp.isUserSector ? 4.2 : 2.1}
                    fill={
                      wp.isUserSector
                        ? isCozyChart
                          ? '#b91c1c'
                          : 'var(--accent)'
                        : isCozyChart
                          ? '#5c4328'
                          : 'var(--phosphor)'
                    }
                    fillOpacity={wp.progress <= mission.routeProgress ? 0.95 : 0.55}
                  />
                );
              })}

              {/* User's Home Sector target reticle */}
              <g transform={`translate(${userX}, ${userY})`}>
                <circle
                  r="10"
                  fill="none"
                  stroke={isCozyChart ? '#991b1b' : 'var(--accent)'}
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />
                <circle r="3.5" fill={isCozyChart ? '#991b1b' : 'var(--accent)'} />
                <text
                  x="12"
                  y="4"
                  fill={isCozyChart ? '#451a03' : 'var(--accent)'}
                  fontSize="11"
                  fontFamily="Source Code Pro, monospace"
                  fontWeight="700"
                >
                  {settings.locationLabel}
                </text>
              </g>

              {/* SLEIGH-01 position marker (airborne only) */}
              {isAirborne && (
                <g transform={`translate(${sleighX}, ${sleighY})`}>
                  <circle r="16" fill="none" stroke="var(--radar-sleigh)" strokeWidth="1.5" opacity="0.75">
                    <animate attributeName="r" from="6" to="24" dur="1.8s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.9" to="0" dur="1.8s" repeatCount="indefinite" />
                  </circle>
                  <polygon
                    points="0,-8 8,0 0,8 -8,0"
                    fill="var(--radar-sleigh)"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <text
                    x="12"
                    y="-6"
                    fill={isCozyChart ? '#7f1d1d' : '#ffffff'}
                    fontSize="12"
                    fontFamily="Archivo, sans-serif"
                    fontWeight="800"
                  >
                    SLEIGH-01
                  </text>
                </g>
              )}
            </g>
          </svg>
        </CrtScreen>
      </ConsolePanel>

      {/* Right Column (Cols 10-12, Rows 1-8): Global Sleigh Progress */}
      <ConsolePanel
        title="GLOBAL SLEIGH PROGRESS"
        subtitle="DELIVERY & VELOCITY METRICS"
        lampColor={isAirborne ? 'green' : 'amber'}
        className="col-span-12 lg:col-span-3 row-span-8"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
          <div className="flex flex-col items-center pt-0.5">
            <NixieDisplay value={giftsShort} label="GIFTS DELIVERED (MILLIONS)" size="md" />
          </div>

          <div className="grid grid-cols-2 gap-2 flex-[1.2] min-h-0">
            <CircularGauge
              label="AIRSPEED"
              value={mission.sleigh.groundSpeedKt}
              min={0}
              max={5000}
              unit="KNOTS"
              readout={`${mission.sleigh.groundSpeedKt} KT`}
              sublabel={`MACH ${mission.sleigh.machNumber.toFixed(2)}`}
              redZoneStart={0.85}
              majorTicks={5}
              theme={theme}
              className="h-full"
            />
            <CircularGauge
              label="ALTIMETER"
              value={mission.sleigh.altitudeFl}
              min={0}
              max={450}
              unit="FL"
              readout={`FL${String(mission.sleigh.altitudeFl).padStart(3, '0')}`}
              sublabel={`${mission.sleigh.altitudeFt.toLocaleString()} FT`}
              redZoneStart={0.88}
              majorTicks={5}
              theme={theme}
              className="h-full"
            />
          </div>

          <CrtScreen className="flex-1 p-2.5 flex flex-col justify-between font-mono-tech text-[11px]">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">SLEIGH POS</span>
              <span className="phosphor-text font-semibold">
                {formatCoord(mission.sleigh.lat, 'lat')} {formatCoord(mission.sleigh.lon, 'lon')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">MACH INDEX</span>
              <span className="text-[var(--accent)] font-semibold">
                M {mission.sleigh.machNumber.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">DIST TO HOME</span>
              <span className="phosphor-text font-semibold">
                {Math.round(mission.sleigh.distanceToUserNm).toLocaleString()} NM
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">FLYOVER ETA</span>
              <span className="text-[var(--accent)] font-semibold">
                {isAirborne ? formatDurationCompact(mission.sleigh.userFlyoverEtaSec) : 'DEC 24-25'}
              </span>
            </div>
          </CrtScreen>
        </div>
      </ConsolePanel>

      {/* Bottom Left (Cols 1-7, Rows 9-12): Altitude Telemetry Profile */}
      <ConsolePanel
        title="ALTITUDE TELEMETRY PROFILE (FL000 – FL450)"
        subtitle={
          isAirborne
            ? 'LIVE FLIGHT LEVEL ENVELOPE'
            : 'PLANNED CRUISE CEILING & ROOFTOP DESCENT PROFILE'
        }
        lampColor="blue"
        className="col-span-12 lg:col-span-7 row-span-4"
      >
        <CrtScreen className="flex-1 p-2">
          <svg viewBox="0 0 600 112" preserveAspectRatio="none" className="w-full h-full">
            {[20, 46, 72, 96].map((y, idx) => (
              <g key={y}>
                <line
                  x1={24}
                  y1={y}
                  x2={580}
                  y2={y}
                  stroke="var(--radar-grid)"
                  strokeWidth="0.7"
                  strokeOpacity="0.45"
                />
                <text
                  x={2}
                  y={y + 3}
                  fill="var(--text-muted)"
                  fontSize="8"
                  fontFamily="Source Code Pro, monospace"
                >
                  {['FL450', 'FL300', 'FL150', 'FL000'][idx]}
                </text>
              </g>
            ))}
            {altAreaPath && (
              <path
                d={altAreaPath}
                fill="var(--accent)"
                fillOpacity="0.08"
              />
            )}
            <polyline
              points={altPolyline}
              fill="none"
              stroke="var(--accent)"
              strokeOpacity="0.55"
              strokeWidth="1.6"
              strokeDasharray={isAirborne ? '4 3' : undefined}
            />
            {isAirborne && activeAltPolyline && (
              <polyline
                points={activeAltPolyline}
                fill="none"
                stroke="var(--phosphor)"
                strokeWidth="2.4"
              />
            )}
            {isAirborne && activeAltPoints.length > 0 && (
              <circle
                cx={activeAltPoints[activeAltPoints.length - 1].x}
                cy={activeAltPoints[activeAltPoints.length - 1].y}
                r="4"
                fill="var(--radar-sleigh)"
                stroke="#ffffff"
                strokeWidth="1"
              />
            )}
          </svg>
        </CrtScreen>
      </ConsolePanel>

      {/* Bottom Right (Cols 8-12, Rows 9-12): Upcoming Sleigh Waypoints */}
      <ConsolePanel
        title="UPCOMING SLEIGH WAYPOINTS"
        subtitle="PRIORITY SECTOR HANDOFF QUEUE"
        lampColor="green"
        className="col-span-12 lg:col-span-5 row-span-4"
      >
        <CrtScreen className="flex-1 p-2">
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono-tech text-[11px]">
            {mission.nextWaypoints.slice(0, 6).map((wp) => (
              <div
                key={wp.id}
                className={`flex items-center justify-between gap-2 border-b border-white/5 pb-1 ${
                  wp.isUserSector ? 'text-[var(--accent)] font-bold' : ''
                }`}
              >
                <span className="truncate">{wp.city.toUpperCase()}</span>
                <span className="text-[10px] phosphor-text shrink-0">FL{wp.altitudeFl}</span>
              </div>
            ))}
            {mission.nextWaypoints.length === 0 && (
              <div className="col-span-2 py-3 text-center text-[var(--text-muted)]">
                ALL MISSION WAYPOINTS COMPLETED
              </div>
            )}
          </div>
        </CrtScreen>
      </ConsolePanel>
    </div>
  );
}
