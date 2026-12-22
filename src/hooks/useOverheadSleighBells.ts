/**
 * React hook that unlocks Web Audio on first user interaction and triggers the
 * overhead sleigh bells sound effect once per SLEIGH-01 pass over Home Sector.
 */

import { useCallback, useEffect, useRef } from 'react';
import {
  createInitialOverheadTracker,
  evaluateOverheadPass,
  OVERHEAD_REARM_RADIUS_NM,
  playSleighBells,
  unlockSleighBellsAudio,
  type OverheadTrackerState,
} from '../lib/sleighBells';
import type { AppSettings } from '../types/settings';
import type { MissionState } from '../types/telemetry';

export interface UseOverheadSleighBellsParams {
  mission: MissionState;
  settings: AppSettings;
  isMuted: boolean;
}

export interface UseOverheadSleighBellsReturn {
  previewBells: () => Promise<boolean>;
}

/**
 * Monitors Santa's distance and ETA to ring sleigh bells when passing overhead.
 */
export function useOverheadSleighBells({
  mission,
  settings,
  isMuted,
}: UseOverheadSleighBellsParams): UseOverheadSleighBellsReturn {
  const trackerRef = useRef<OverheadTrackerState>(createInitialOverheadTracker());
  const pendingAutoplayRef = useRef(false);
  const livePrefsRef = useRef({
    enabled: settings.overheadSleighBells,
    isMuted,
    bellsVolume: settings.sleighBellsVolume,
  });
  livePrefsRef.current = {
    enabled: settings.overheadSleighBells,
    isMuted,
    bellsVolume: settings.sleighBellsVolume,
  };

  // Unlock AudioContext on first user gesture and replay a pending overhead chime if blocked.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleGesture = () => {
      unlockSleighBellsAudio();
      if (!pendingAutoplayRef.current) return;
      const prefs = livePrefsRef.current;
      if (prefs.enabled && !prefs.isMuted && prefs.bellsVolume > 0) {
        pendingAutoplayRef.current = false;
        void playSleighBells({ volume: prefs.bellsVolume / 100 });
      }
    };

    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    window.addEventListener('touchstart', handleGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
      window.removeEventListener('touchstart', handleGesture);
    };
  }, []);

  useEffect(() => {
    const contextKey = `${settings.lat},${settings.lon},${settings.testFlightEnabled},${settings.testFlightNearUser}`;
    const nowMs = Date.parse(mission.nowUtcIso);
    const result = evaluateOverheadPass(trackerRef.current, {
      phase: mission.phase,
      distanceToUserNm: mission.sleigh.distanceToUserNm,
      userFlyoverEtaSec: mission.sleigh.userFlyoverEtaSec,
      nowMs: Number.isFinite(nowMs) ? nowMs : Date.now(),
      contextKey,
    });
    trackerRef.current = result.nextState;

    if (
      mission.phase !== 'airborne' ||
      mission.sleigh.distanceToUserNm > OVERHEAD_REARM_RADIUS_NM
    ) {
      pendingAutoplayRef.current = false;
    }

    if (
      result.shouldRing &&
      settings.overheadSleighBells &&
      !isMuted &&
      settings.sleighBellsVolume > 0
    ) {
      void playSleighBells({ volume: settings.sleighBellsVolume / 100 }).then((played) => {
        if (!played && livePrefsRef.current.enabled) {
          pendingAutoplayRef.current = true;
        }
      });
    }
  }, [
    mission.nowUtcIso,
    mission.phase,
    mission.sleigh.distanceToUserNm,
    mission.sleigh.userFlyoverEtaSec,
    settings.lat,
    settings.lon,
    settings.testFlightEnabled,
    settings.testFlightNearUser,
    settings.overheadSleighBells,
    settings.sleighBellsVolume,
    isMuted,
  ]);

  const previewBells = useCallback(async () => {
    unlockSleighBellsAudio();
    pendingAutoplayRef.current = false;
    return playSleighBells({ volume: settings.sleighBellsVolume / 100 });
  }, [settings.sleighBellsVolume]);

  return { previewBells };
}
