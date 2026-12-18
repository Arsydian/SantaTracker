/**
 * Rolling CAPCOM & Telemetry Dispatch Log ring buffer combining live ADS-B sector events,
 * local weather updates, and Christmas mission dispatches.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AircraftContact, DispatchEvent, MissionState } from '../types/telemetry';

const MAX_EVENTS = 36;

/**
 * Maintains the live station dispatch log used by the Radar log and bottom Teletype strip.
 */
export function useDispatchLog(mission: MissionState, locationLabel: string) {
  const [events, setEvents] = useState<DispatchEvent[]>(() => [
    {
      id: 'boot-1',
      timestampIso: new Date().toISOString(),
      channel: 'CAPCOM',
      severity: 'info',
      message: `NORAD-66 STATION ONLINE — SECTOR ${locationLabel} CALIBRATED`,
    },
    {
      id: 'boot-2',
      timestampIso: new Date().toISOString(),
      channel: 'RADAR',
      severity: 'info',
      message: 'LOCAL PPI SWEEP LOCKED TO LIVE ADS-B TRANSPONDERS',
    },
    {
      id: 'boot-3',
      timestampIso: new Date().toISOString(),
      channel: 'SURGEON',
      severity: 'info',
      message: 'NORTH POLE STABLE TELEMETRY LINK NOMINAL — 9 REINDEER GREEN',
    },
  ]);

  const lastCityRef = useRef<string>(mission.sleigh.currentCity);
  const lastPhaseRef = useRef<string>(mission.phase);

  const pushEvent = useCallback(
    (
      channel: DispatchEvent['channel'],
      message: string,
      severity: DispatchEvent['severity'] = 'info',
    ) => {
      const next: DispatchEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestampIso: new Date().toISOString(),
        channel,
        severity,
        message,
      };
      setEvents((prev) => [next, ...prev].slice(0, MAX_EVENTS));
    },
    [],
  );

  // Emit mission phase and city transition events when airborne.
  useEffect(() => {
    if (mission.phase !== lastPhaseRef.current) {
      lastPhaseRef.current = mission.phase;
      if (mission.phase === 'airborne') {
        pushEvent(
          'SLEIGH',
          mission.isSimulated
            ? 'DIAGNOSTICS TEST FLIGHT ENGAGED — SLEIGH-01 TELEMETRY ACTIVE'
            : 'FLASH TRAFFIC: SLEIGH-01 LIFTOFF CONFIRMED FROM NORTH POLE LAUNCH PAD',
          'alert',
        );
      } else {
        pushEvent('CAPCOM', `MISSION PHASE TRANSITION -> ${mission.phase.toUpperCase()}`, 'notice');
      }
    }

    if (mission.phase === 'airborne' && mission.sleigh.currentCity !== lastCityRef.current) {
      lastCityRef.current = mission.sleigh.currentCity;
      pushEvent(
        'SLEIGH',
        `SLEIGH-01 OVERHEAD ${mission.sleigh.currentCity.toUpperCase()} • FL${mission.sleigh.altitudeFl} • ${mission.sleigh.groundSpeedKt} KT`,
        'notice',
      );
    }
  }, [
    mission.phase,
    mission.isSimulated,
    mission.sleigh.currentCity,
    mission.sleigh.altitudeFl,
    mission.sleigh.groundSpeedKt,
    pushEvent,
  ]);

  const logSectorDelta = useCallback(
    (entered: AircraftContact[], exitedCount: number) => {
      if (entered.length > 0) {
        const lead = entered[0];
        const extra = entered.length > 1 ? ` (+${entered.length - 1} MORE)` : '';
        pushEvent(
          'RADAR',
          `NEW CONTACT ${lead.callsign} [${lead.noradTag}] AT ${Math.round(lead.distanceNm)} NM${extra}`,
          'info',
        );
      } else if (exitedCount > 0) {
        pushEvent('RADAR', `${exitedCount} CONTACT(S) CLEARED LOCAL SECTOR`, 'info');
      }
    },
    [pushEvent],
  );

  return { events, pushEvent, logSectorDelta };
}
