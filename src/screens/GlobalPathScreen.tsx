/**
 * Screen 03: NORAD-66 Global Flight Path & Altitude Telemetry.
 * Renders an equirectangular world map with real-time solar day/night terminator,
 * planned vs. active SLEIGH-01 trajectory, altitude profile (FL000-FL450),
 * Nixie delivery counters, and upcoming global waypoints.
 */

import { useMemo } from 'react';
import { CircularGauge } from '../components/hardware/CircularGauge';
import { ConsolePanel } from '../components/hardware/ConsolePanel';
import { CrtScreen } from '../components/hardware/CrtScreen';
import { NixieDisplay } from '../components/hardware/NixieDisplay';
import { formatCoord } from '../lib/geo';
import { formatDurationCompact } from '../lib/mission';
import type { AppSettings } from '../types/settings';
import type { MissionState, SantaWaypoint } from '../types/telemetry';

interface GlobalPathScreenProps {
  now: Date;
  mission: MissionState;
  settings: AppSettings;
}

const MAP_W = 1000;
const MAP_H = 500;

function lonToX(lon: number): number {
  return ((lon + 180) / 360) * MAP_W;
}

function latToY(lat: number): number {
  return ((90 - lat) / 180) * MAP_H;
}

/**
 * Simplified clean continent outlines in equirectangular [lon, lat] projection (1000x500).
 */
const CONTINENT_PATHS: readonly string[] = [
  // North America
  'M 52 88 L 122 52 L 245 48 L 325 78 L 295 142 L 258 182 L 222 212 L 200 228 L 182 204 L 154 176 L 122 142 L 78 122 Z',
  // Greenland
  'M 342 32 L 420 28 L 432 68 L 374 88 L 340 66 Z',
  // South America
  'M 262 228 L 318 228 L 395 276 L 372 345 L 330 412 L 306 436 L 292 385 L 272 308 Z',
  // Europe
  'M 468 72 L 548 56 L 598 78 L 575 135 L 520 144 L 478 134 L 465 102 Z',
  // Africa
  'M 462 156 L 548 148 L 605 182 L 622 232 L 588 312 L 552 365 L 525 352 L 505 268 L 456 226 Z',
  // Asia
  'M 588 66 L 732 48 L 892 64 L 938 96 L 875 142 L 845 188 L 795 224 L 740 232 L 705 204 L 664 218 L 625 180 L 588 138 Z',
  // Japan / Indonesia / SE Islands
  'M 875 138 L 902 128 L 892 162 Z M 775 245 L 848 256 L 826 272 L 768 258 Z',
  // Australia
  'M 812 298 L 904 292 L 926 355 L 878 384 L 814 362 Z',
  // Antarctica rim
  'M 80 468 L 920 468 L 960 496 L 40 496 Z',
];

/**
 * Splits route segments cleanly at the International Date Line so paths never wrap across the map.
 */
function buildRouteSvgSegments(waypoints: SantaWaypoint[]): string[] {
  const segments: string[] = [];
  let current = '';

  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const x = lonToX(wp.lon).toFixed(1);
    const y = latToY(wp.lat).toFixed(1);

    if (i === 0) {
      current = `M ${x} ${y}`;
    } else {
      const prev = waypoints[i - 1];
      if (Math.abs(wp.lon - prev.lon) > 180) {
        if (current) segments.push(current);
        current = `M ${x} ${y}`;
      } else {
        current += ` L ${x} ${y}`;
      }
    }
  }
  if (current) segments.push(current);
  return segments;
}

/**
 * Computes an approximate real-time solar night-side SVG polygon for the current UTC hour.
 */
function buildTerminatorPolygon(now: Date): string {
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
  // Subsolar longitude moves westward 15 deg/hour from 0 deg at 12:00 UTC.
  const sunLon = (12 - utcHours) * 15;
  // Approximate solar declination in December (~ -23.4 deg around solstice).
  const dayOfYear = Math.floor(
    (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 0)) / 86400000,
  );
  const declRad = (-23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365)) * (Math.PI / 180);

  const pts: string[] = [];
  for (let lon = -180; lon <= 180; lon += 10) {
    const ha = ((lon - sunLon) * Math.PI) / 180;
    const latRad = Math.atan(-Math.cos(ha) / Math.tan(declRad || 0.001));
    const lat = (latRad * 180) / Math.PI;
    pts.push(`${lonToX(lon).toFixed(1)},${latToY(lat).toFixed(1)}`);
  }

  // Close along northern hemisphere (winter solstice night covers North Pole).
  const closeY = declRad < 0 ? 0 : MAP_H;
  return `M ${pts.join(' L ')} L ${MAP_W},${closeY} L 0,${closeY} Z`;
}

/**
 * Renders the Global Flight Path & Altitude Telemetry screen.
 */
export function GlobalPathScreen({ now, mission, settings }: GlobalPathScreenProps) {
  const isAirborne = mission.phase === 'airborne';
  const allSegments = useMemo(
    () => buildRouteSvgSegments(mission.routeWaypoints),
    [mission.routeWaypoints],
  );
  const completedWaypoints = useMemo(
    () => mission.routeWaypoints.filter((w) => w.progress <= mission.routeProgress),
    [mission.routeWaypoints, mission.routeProgress],
  );
  const activeSegments = useMemo(
    () => buildRouteSvgSegments(completedWaypoints),
    [completedWaypoints],
  );
  const nightPolygon = useMemo(() => buildTerminatorPolygon(now), [now]);

  const userX = lonToX(settings.lon);
  const userY = latToY(settings.lat);
  const sleighX = lonToX(mission.sleigh.lon);
  const sleighY = latToY(mission.sleigh.lat);

  // Altitude profile points across waypoints.
  const altPoints = mission.routeWaypoints.map((wp, idx) => {
    const x = (idx / Math.max(1, mission.routeWaypoints.length - 1)) * 560 + 20;
    const fl = isAirborne ? wp.altitudeFl : 0;
    const y = 96 - (fl / 450) * 78;
    return { x, y, progress: wp.progress };
  });

  const altPolyline = altPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const activeAltPoints = altPoints.filter((p) => p.progress <= mission.routeProgress);
  const activeAltPolyline = activeAltPoints
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const giftsShort = (mission.sleigh.giftsDelivered / 1_000_000).toFixed(1).padStart(6, '0');

  return (
    <div className="theme-screen-grid animate-screen-in flex-1 min-h-0 grid grid-cols-12 grid-rows-12 gap-3 p-3">
      {/* Main World Trajectory Map (Cols 1-9, Rows 1-8) */}
      <ConsolePanel
        title="GLOBAL TRAJECTORY & LIVE CORRIDORS"
        subtitle={
          isAirborne
            ? `ACTIVE TRACK: ${mission.sleigh.currentCity.toUpperCase()} -> ${mission.sleigh.nextCity.toUpperCase()}`
            : 'PRE-LAUNCH FLIGHT PLAN PREVIEW • AWAITING DEC 24 10:00 UTC LIFTOFF'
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
        <CrtScreen className="flex-1 p-2">
          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full block"
          >
            {/* Latitude / Longitude graticule */}
            {[-60, -30, 0, 30, 60].map((lat) => (
              <line
                key={`lat-${lat}`}
                x1={0}
                y1={latToY(lat)}
                x2={MAP_W}
                y2={latToY(lat)}
                stroke="var(--radar-grid)"
                strokeWidth="0.8"
                strokeDasharray={lat === 0 ? undefined : '4 4'}
              />
            ))}
            {[-120, -60, 0, 60, 120].map((lon) => (
              <line
                key={`lon-${lon}`}
                x1={lonToX(lon)}
                y1={0}
                x2={lonToX(lon)}
                y2={MAP_H}
                stroke="var(--radar-grid)"
                strokeWidth="0.8"
                strokeDasharray="4 4"
              />
            ))}

            {/* Solar night terminator */}
            <path d={nightPolygon} fill="rgba(0, 0, 0, 0.34)" />

            {/* World landmass outlines */}
            {CONTINENT_PATHS.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="rgba(255, 255, 255, 0.06)"
                stroke="var(--phosphor-dim)"
                strokeWidth="1.2"
              />
            ))}

            {/* Planned 28-hour dashed flight path */}
            {allSegments.map((d, idx) => (
              <path
                key={`plan-${idx}`}
                d={d}
                fill="none"
                stroke="var(--accent)"
                strokeOpacity="0.38"
                strokeWidth="1.8"
                strokeDasharray="6 5"
              />
            ))}

            {/* Active flown trail when airborne */}
            {isAirborne &&
              activeSegments.map((d, idx) => (
                <path
                  key={`active-${idx}`}
                  d={d}
                  fill="none"
                  stroke="var(--phosphor)"
                  strokeWidth="2.6"
                />
              ))}

            {/* Waypoint nodes */}
            {mission.routeWaypoints.map((wp) => (
              <circle
                key={wp.id}
                cx={lonToX(wp.lon)}
                cy={latToY(wp.lat)}
                r={wp.isUserSector ? 4 : 2.2}
                fill={wp.isUserSector ? 'var(--accent)' : 'var(--phosphor)'}
                fillOpacity={wp.progress <= mission.routeProgress ? 0.95 : 0.45}
              />
            ))}

            {/* User's Home Sector target reticle */}
            <g transform={`translate(${userX}, ${userY})`}>
              <circle r="10" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 2" />
              <circle r="3.5" fill="var(--accent)" />
              <text
                x="12"
                y="4"
                fill="var(--accent)"
                fontSize="11"
                fontFamily="Source Code Pro, monospace"
                fontWeight="700"
              >
                {settings.locationLabel}
              </text>
            </g>

            {/* SLEIGH-01 position marker (only airborne) */}
            {isAirborne && (
              <g transform={`translate(${sleighX}, ${sleighY})`}>
                <circle r="16" fill="none" stroke="var(--radar-sleigh)" strokeWidth="1.5" opacity="0.7">
                  <animate attributeName="r" from="6" to="24" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.9" to="0" dur="1.8s" repeatCount="indefinite" />
                </circle>
                <polygon points="0,-8 8,0 0,8 -8,0" fill="var(--radar-sleigh)" stroke="#ffffff" strokeWidth="1.2" />
                <text
                  x="12"
                  y="-6"
                  fill="#ffffff"
                  fontSize="12"
                  fontFamily="Archivo, sans-serif"
                  fontWeight="800"
                >
                  SLEIGH-01
                </text>
              </g>
            )}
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
          <div className="p-2.5 rounded bg-black/35 border border-[var(--panel-border)] flex flex-col items-center">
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
        subtitle="CRUISE CEILING & ROOFTOP DESCENT ENVELOPE"
        lampColor="blue"
        className="col-span-12 lg:col-span-7 row-span-4"
      >
        <CrtScreen className="flex-1 p-2">
          <svg viewBox="0 0 600 112" preserveAspectRatio="none" className="w-full h-full">
            {[20, 46, 72, 96].map((y, idx) => (
              <g key={y}>
                <line
                  x1={20}
                  y1={y}
                  x2={580}
                  y2={y}
                  stroke="var(--radar-grid)"
                  strokeWidth="0.8"
                  strokeDasharray="3 3"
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
            <polyline
              points={altPolyline}
              fill="none"
              stroke="var(--accent)"
              strokeOpacity="0.4"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            {isAirborne && activeAltPolyline && (
              <polyline
                points={activeAltPolyline}
                fill="none"
                stroke="var(--phosphor)"
                strokeWidth="2.4"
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
