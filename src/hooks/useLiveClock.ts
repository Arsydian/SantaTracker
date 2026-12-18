/**
 * React hook providing a synchronized 1-second mission clock and computed Santa/countdown state.
 */

import { useEffect, useMemo, useState } from 'react';
import { computeMissionState } from '../lib/mission';
import type { AppSettings } from '../types/settings';
import type { MissionState } from '../types/telemetry';

/**
 * Ticks every second and returns the current Date and computed MissionState.
 */
export function useLiveClock(settings: AppSettings): { now: Date; mission: MissionState } {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const mission = useMemo(() => computeMissionState(now, settings), [now, settings]);

  return { now, mission };
}
