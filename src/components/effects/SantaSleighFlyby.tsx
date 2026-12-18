/**
 * Renders Santa's moonlit sleigh & reindeer silhouette gliding quietly behind the header
 * nav bar at randomized 1-to-3 minute intervals in `Silent Night Tech` (ported from PhnxLabsDash).
 */

import { useEffect, useState } from 'react';

const SLEIGH_MIN_INTERVAL_MS = 60_000;
const SLEIGH_MAX_INTERVAL_MS = 180_000;
const SLEIGH_FLIGHT_DURATION_MS = 11_000;

interface FlightState {
  flightId: number;
  direction: 'ltr' | 'rtl';
  topPct: number;
}

/**
 * Periodically animates a subtle moonlit sleigh silhouette across the top console bar.
 */
export function SantaSleighFlyby() {
  const [flight, setFlight] = useState<FlightState | null>(null);

  useEffect(() => {
    let scheduleTimer: number | undefined;
    let clearTimer: number | undefined;
    let nextId = 1;

    const scheduleNext = () => {
      const delayMs = Math.round(
        SLEIGH_MIN_INTERVAL_MS + Math.random() * (SLEIGH_MAX_INTERVAL_MS - SLEIGH_MIN_INTERVAL_MS),
      );
      scheduleTimer = window.setTimeout(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          scheduleNext();
          return;
        }

        const direction = Math.random() < 0.5 ? 'ltr' : 'rtl';
        const topPct = 8 + Math.round(Math.random() * 20);
        const flightId = nextId;
        nextId += 1;

        setFlight({ flightId, direction, topPct });

        clearTimer = window.setTimeout(() => {
          setFlight(null);
          scheduleNext();
        }, SLEIGH_FLIGHT_DURATION_MS);
      }, delayMs);
    };

    scheduleNext();

    return () => {
      if (scheduleTimer !== undefined) window.clearTimeout(scheduleTimer);
      if (clearTimer !== undefined) window.clearTimeout(clearTimer);
    };
  }, []);

  if (!flight) {
    return null;
  }

  return (
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div
        key={flight.flightId}
        className={`sleigh-flyby-actor ${
          flight.direction === 'ltr' ? 'sleigh-flyby-ltr' : 'sleigh-flyby-rtl'
        }`}
        style={{
          position: 'absolute',
          top: `${flight.topPct}%`,
          left: 0,
        }}
      >
        <svg
          width="220"
          height="46"
          viewBox="0 0 260 54"
          className="block opacity-40"
          aria-hidden="true"
        >
          <title>Santa sleigh flying across the midnight sky</title>
          <circle cx="8" cy="34" r="1.3" fill="#dbeafe" fillOpacity="0.65" />
          <circle cx="17" cy="29" r="0.9" fill="#93c5fd" fillOpacity="0.55" />
          <circle cx="24" cy="36" r="1.1" fill="#f8fafc" fillOpacity="0.6" />
          <circle cx="32" cy="31" r="0.8" fill="#bfdbfe" fillOpacity="0.5" />

          <path
            d="M 28 43 Q 46 47 72 44 Q 82 43 85 37"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M 42 44 L 44 38 M 62 44 L 64 38"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 32 30 Q 34 39 46 39 L 71 39 Q 79 39 81 30 Q 75 29 69 32 L 45 32 Q 39 27 32 30 Z"
            fill="#cbd5e1"
          />
          <ellipse cx="43" cy="27" rx="7" ry="5.5" fill="#94a3b8" />
          <circle cx="57" cy="21" r="4" fill="#e2e8f0" />
          <path d="M 52 25 Q 57 24 63 26 L 64 33 L 51 33 Z" fill="#cbd5e1" />
          <path d="M 53 19 Q 57 12 63 16 L 60 20 Z" fill="#f87171" fillOpacity="0.8" />
          <circle cx="64" cy="16" r="1.4" fill="#f8fafc" />

          <path
            d="M 63 27 Q 108 32 224 23"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="0.9"
            strokeOpacity="0.6"
          />
          <path
            d="M 63 29 Q 108 34 180 26"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="0.8"
            strokeOpacity="0.5"
          />

          {[122, 168].map((rx) => (
            <g key={rx} transform={`translate(${rx}, 0)`}>
              <ellipse cx="0" cy="28" rx="10" ry="4.5" fill="#cbd5e1" />
              <path d="M 7 26 L 13 18 L 19 19 L 17 22 L 10 28 Z" fill="#cbd5e1" />
              <path
                d="M 13 18 L 11 11 M 11 14 L 8 12 M 15 18 L 16 12 M 16 14 L 19 13"
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeLinecap="round"
              />
              <path
                d="M -6 31 L -13 38 M -3 31 L -5 39 M 5 30 L 11 37 M 7 29 L 14 33"
                stroke="#cbd5e1"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </g>
          ))}

          <g transform="translate(216, -2)">
            <ellipse cx="0" cy="28" rx="10.5" ry="4.5" fill="#e2e8f0" />
            <path d="M 7 26 L 14 18 L 21 19 L 18 22 L 10 28 Z" fill="#e2e8f0" />
            <path
              d="M 14 18 L 12 10 M 12 13 L 9 11 M 16 18 L 18 11 M 17 14 L 21 12"
              stroke="#f1f5f9"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M -6 31 L -14 38 M -3 31 L -5 39 M 5 30 L 12 37 M 7 29 L 15 33"
              stroke="#e2e8f0"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="22" cy="19.5" r="2.2" fill="#ff453a" fillOpacity="0.95" />
          </g>
        </svg>
      </div>
    </div>
  );
}
