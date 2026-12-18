/**
 * Green P7 phosphor Mercator world map CRT overlay seated inside the real curved black
 * 4:3 television bezel of `/textures/norad-station-04-plate.jpg`.
 */

import { useMemo } from 'react';
import {
  buildMercatorRouteSegments,
  buildSolarTerminatorPath,
  getWorldMapGeometry,
  MAP_HEIGHT,
  MAP_WIDTH,
  projectMercator,
} from '../../lib/worldMap';
import type { AppSettings } from '../../types/settings';
import type { MissionState } from '../../types/telemetry';

interface MercatorCrtOverlayProps {
  now: Date;
  mission: MissionState;
  settings: AppSettings;
  radius?: number;
}

/**
 * Renders the accurate Mercator projection map, solar terminator, and geodesic flight
 * trajectory clipped cleanly to the curved CRT monitor glass.
 */
export function MercatorCrtOverlay({
  now,
  mission,
  settings,
  radius = 22,
}: MercatorCrtOverlayProps) {
  const worldGeo = useMemo(() => getWorldMapGeometry(), []);
  const routeSegments = useMemo(
    () => buildMercatorRouteSegments(mission.routeWaypoints),
    [mission.routeWaypoints],
  );

  // Recompute solar terminator every 30s to keep SVG light yet responsive.
  const halfMinuteBucket = Math.floor(now.getTime() / 30_000);
  const terminatorPath = useMemo(() => {
    void halfMinuteBucket;
    return buildSolarTerminatorPath(now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [halfMinuteBucket]);

  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
  const sunLon = ((12 - utcHours) * 15 + 540) % 360 - 180;
  const antiSunLon = ((sunLon + 180 + 540) % 360) - 180;
  const [sunX, sunY] = projectMercator(sunLon, -12);
  const [nightX, nightY] = projectMercator(antiSunLon, -12);

  const [homeX, homeY] = projectMercator(settings.lon, settings.lat);
  const [sleighX, sleighY] = projectMercator(mission.sleigh.lon, mission.sleigh.lat);

  const traversedWaypoints = useMemo(
    () => mission.routeWaypoints.filter((w) => w.progress <= mission.routeProgress),
    [mission.routeWaypoints, mission.routeProgress],
  );
  const traversedSegments = useMemo(
    () => buildMercatorRouteSegments(traversedWaypoints),
    [traversedWaypoints],
  );

  return (
    <div
      className="crt-screen relative w-full h-full overflow-hidden select-none"
      style={{
        borderRadius: radius,
        background: 'radial-gradient(ellipse at 50% 45%, rgba(12, 42, 29, 0.92) 0%, rgba(5, 20, 13, 0.95) 80%)',
        boxShadow: 'inset 0 10px 26px rgba(0,0,0,0.82)',
      }}
    >
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
      >
        <path d={worldGeo.landPath} fill="#62b883" fillOpacity="0.82" />
        <path d={terminatorPath} fill="rgba(2, 10, 7, 0.56)" />

        <path
          d={worldGeo.bordersPath}
          fill="none"
          stroke="#0b281a"
          strokeWidth="1.2"
          strokeOpacity="0.85"
        />
        <path
          d={worldGeo.coastlinePath}
          fill="none"
          stroke="#a1efc2"
          strokeWidth="1.1"
          strokeOpacity="0.72"
        />

        <line
          x1="0"
          y1={projectMercator(0, 0)[1]}
          x2={MAP_WIDTH}
          y2={projectMercator(0, 0)[1]}
          stroke="rgba(134, 239, 172, 0.16)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />

        {routeSegments.map((d, i) => (
          <path
            key={`plan-${i}`}
            d={d}
            fill="none"
            stroke="rgba(209, 250, 229, 0.72)"
            strokeWidth="2.1"
            strokeDasharray="7 6"
            strokeLinecap="round"
          />
        ))}

        {mission.phase !== 'pre-launch' &&
          traversedSegments.map((d, i) => (
            <path
              key={`done-${i}`}
              d={d}
              fill="none"
              stroke="#fde047"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          ))}

        <g transform={`translate(${sunX}, ${sunY})`} opacity="0.88">
          <circle r="11" fill="#facc15" fillOpacity="0.22" />
          <circle r="6" fill="#fde047" />
          <text
            y="22"
            textAnchor="middle"
            fill="#d9f99d"
            fontSize="16"
            fontFamily="Archivo, sans-serif"
            fontWeight="800"
            letterSpacing="1"
          >
            DAY
          </text>
        </g>

        <g transform={`translate(${nightX}, ${nightY})`} opacity="0.88">
          <circle r="10" fill="rgba(134, 239, 172, 0.18)" />
          <path d="M-3,-6 A7,7 0 1,0 5,5 A5.5,5.5 0 1,1 -3,-6 Z" fill="#bbf7d0" />
          <text
            y="22"
            textAnchor="middle"
            fill="#a7f3d0"
            fontSize="16"
            fontFamily="Archivo, sans-serif"
            fontWeight="800"
            letterSpacing="1"
          >
            NIGHT
          </text>
        </g>

        <g transform={`translate(${homeX}, ${homeY})`}>
          <circle r="11" fill="none" stroke="#4ade80" strokeWidth="2" strokeOpacity="0.85" />
          <circle r="3.5" fill="#d1fae5" />
          <text
            y="-15"
            textAnchor="middle"
            fill="#d1fae5"
            fontSize="14"
            fontFamily="Source Code Pro, monospace"
            fontWeight="700"
          >
            HOME
          </text>
        </g>

        {mission.phase === 'airborne' && (
          <g transform={`translate(${sleighX}, ${sleighY})`}>
            <circle r="15" fill="#ef4444" fillOpacity="0.28" />
            <circle r="7.5" fill="#ef4444" stroke="#fef08a" strokeWidth="2.2" />
            <text
              x="14"
              y="4"
              fill="#fef08a"
              fontSize="17"
              fontFamily="Archivo, sans-serif"
              fontWeight="800"
            >
              SLEIGH-01
            </text>
          </g>
        )}
      </svg>

      <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between px-2 py-0.5 rounded bg-black/55 border border-emerald-400/20">
        <span className="font-mono-tech text-[10px] font-bold text-emerald-200 truncate">
          {mission.phase === 'airborne'
            ? `POS: ${mission.sleigh.currentCity.toUpperCase()} → ${mission.sleigh.nextCity.toUpperCase()}`
            : 'MERCATOR ROUTE • PRE-LAUNCH STANDBY'}
        </span>
        <span className="font-mono-tech text-[10px] font-bold text-amber-300 shrink-0 ml-2">
          {mission.isSimulated ? 'SIM' : `${mission.sleigh.progressPct.toFixed(0)}%`}
        </span>
      </div>
    </div>
  );
}
