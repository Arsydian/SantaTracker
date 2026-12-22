/**
 * Green P7 phosphor Mercator world map CRT overlay seated inside the real curved black
 * 4:3 television bezel of `/textures/norad-station-04-plate.jpg`.
 */

import { useMemo } from 'react';
import {
  buildSantaFlightPaths,
  createWorldMapView,
  MAP_HEIGHT,
  MAP_WIDTH,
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
 * Renders a Santa-centered Mercator projection map, solar terminator, and geodesic
 * next-leg / trip trail paths clipped cleanly to the curved CRT monitor glass.
 */
export function MercatorCrtOverlay({
  now,
  mission,
  settings,
  radius = 22,
}: MercatorCrtOverlayProps) {
  const mapView = useMemo(
    () => createWorldMapView(mission.sleigh.lon, mission.sleigh.lat),
    [mission.sleigh.lon, mission.sleigh.lat],
  );
  const flightPaths = useMemo(
    () => buildSantaFlightPaths(mapView, mission),
    [mapView, mission],
  );

  // Recompute solar terminator every 30s (and when map center changes) to keep SVG light yet accurate.
  const halfMinuteBucket = Math.floor(now.getTime() / 30_000);
  const terminatorPath = useMemo(() => {
    void halfMinuteBucket;
    return mapView.buildSolarTerminatorPath(now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapView, halfMinuteBucket]);

  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
  const sunLon = ((12 - utcHours) * 15 + 540) % 360 - 180;
  const antiSunLon = ((sunLon + 180 + 540) % 360) - 180;
  const [sunX, sunY] = mapView.project(sunLon, -12);
  const [nightX, nightY] = mapView.project(antiSunLon, -12);
  const equatorY = mapView.project(0, 0)[1];

  const [homeX, homeY] = mapView.project(settings.lon, settings.lat);
  const [sleighX, sleighY] = mapView.project(mission.sleigh.lon, mission.sleigh.lat);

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
        <path d={mapView.geometry.landPath} fill="#62b883" fillOpacity="0.82" />
        <path d={terminatorPath} fill="rgba(2, 10, 7, 0.56)" />

        <path
          d={mapView.geometry.bordersPath}
          fill="none"
          stroke="#0b281a"
          strokeWidth="1.2"
          strokeOpacity="0.85"
        />
        <path
          d={mapView.geometry.coastlinePath}
          fill="none"
          stroke="#a1efc2"
          strokeWidth="1.1"
          strokeOpacity="0.72"
        />

        <line
          x1="0"
          y1={equatorY}
          x2={MAP_WIDTH}
          y2={equatorY}
          stroke="rgba(134, 239, 172, 0.16)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />

        {flightPaths.tripPath && (
          <path
            d={flightPaths.tripPath}
            fill="none"
            stroke="#f87171"
            strokeOpacity="0.48"
            strokeWidth="2.1"
            strokeDasharray="8 7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {flightPaths.nextLegPath && (
          <path
            d={flightPaths.nextLegPath}
            fill="none"
            stroke="#86efac"
            strokeOpacity="0.55"
            strokeWidth="2.5"
            strokeDasharray="0.5 7.5"
            strokeLinecap="round"
          />
        )}

        {flightPaths.nextDestinationPoint && (
          <circle
            cx={flightPaths.nextDestinationPoint[0]}
            cy={flightPaths.nextDestinationPoint[1]}
            r="3.5"
            fill="#86efac"
            fillOpacity="0.55"
          />
        )}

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

        <g transform={`translate(${sleighX}, ${sleighY})`}>
          <circle
            r="15"
            fill="#ef4444"
            fillOpacity={mission.phase === 'airborne' ? 0.28 : 0.18}
          />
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
