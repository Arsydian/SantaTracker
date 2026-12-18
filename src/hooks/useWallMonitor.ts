/**
 * Wall Monitor Mode orchestrator: auto-cycles enabled screens, hides idle cursor/chrome,
 * acquires Screen Wake Lock, applies subtle OLED burn-in pixel shift, and handles fullscreen.
 */

import { useCallback, useEffect, useState } from 'react';
import type { ScreenId } from '../types/settings';

interface UseWallMonitorOptions {
  wallMode: boolean;
  cycleIntervalSec: number;
  rotation: ScreenId[];
  activeScreen: ScreenId;
  onChangeScreen: (screen: ScreenId) => void;
  paused: boolean;
  autoHideChrome: boolean;
  wakeLockEnabled: boolean;
  burnInShiftEnabled: boolean;
}

export interface UseWallMonitorReturn {
  cycleRemainingSec: number;
  chromeHidden: boolean;
  wakeLockActive: boolean;
  isFullscreen: boolean;
  burnInOffset: { x: number; y: number };
  toggleFullscreen: () => void;
}

const BURN_IN_OFFSETS: readonly { x: number; y: number }[] = [
  { x: 0, y: 0 },
  { x: 2, y: 1 },
  { x: 3, y: -2 },
  { x: 1, y: -3 },
  { x: -2, y: -1 },
  { x: -3, y: 2 },
  { x: -1, y: 3 },
];

/**
 * Coordinates automatic wall-monitor rotation, display wake lock, and idle chrome hiding.
 */
export function useWallMonitor({
  wallMode,
  cycleIntervalSec,
  rotation,
  activeScreen,
  onChangeScreen,
  paused,
  autoHideChrome,
  wakeLockEnabled,
  burnInShiftEnabled,
}: UseWallMonitorOptions): UseWallMonitorReturn {
  const [cycleRemainingSec, setCycleRemainingSec] = useState(cycleIntervalSec);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [shiftIndex, setShiftIndex] = useState(0);

  // Reset cycle timer whenever interval, screen, or wallMode changes.
  useEffect(() => {
    setCycleRemainingSec(cycleIntervalSec);
  }, [cycleIntervalSec, activeScreen, wallMode]);

  // Auto-cycle countdown timer.
  useEffect(() => {
    if (!wallMode || paused || rotation.length <= 1) {
      return;
    }

    const timer = window.setInterval(() => {
      setCycleRemainingSec((prev) => {
        if (prev <= 1) {
          const currentIdx = rotation.indexOf(activeScreen);
          const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % rotation.length : 0;
          onChangeScreen(rotation[nextIdx]);
          return cycleIntervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [wallMode, paused, rotation, activeScreen, onChangeScreen, cycleIntervalSec]);

  // Auto-hide chrome & cursor after 5 seconds of mouse/keyboard inactivity in wall mode.
  useEffect(() => {
    if (!wallMode || !autoHideChrome || paused) {
      setChromeHidden(false);
      return;
    }

    let timeoutId = window.setTimeout(() => setChromeHidden(true), 5000);
    const wakeChrome = () => {
      setChromeHidden(false);
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setChromeHidden(true), 5000);
    };

    window.addEventListener('mousemove', wakeChrome, { passive: true });
    window.addEventListener('keydown', wakeChrome);
    window.addEventListener('pointerdown', wakeChrome);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('mousemove', wakeChrome);
      window.removeEventListener('keydown', wakeChrome);
      window.removeEventListener('pointerdown', wakeChrome);
    };
  }, [wallMode, autoHideChrome, paused]);

  // Screen Wake Lock API management with visibilitychange re-acquisition.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      setWakeLockActive(false);
      return;
    }
    if (!wallMode || !wakeLockEnabled) {
      setWakeLockActive(false);
      return;
    }

    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        sentinel = await navigator.wakeLock.request('screen');
        if (!cancelled) {
          setWakeLockActive(true);
          sentinel.addEventListener('release', () => {
            if (!cancelled) setWakeLockActive(false);
          });
        }
      } catch {
        if (!cancelled) setWakeLockActive(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
      setWakeLockActive(false);
    };
  }, [wallMode, wakeLockEnabled]);

  // Subtle OLED burn-in pixel shift every 60s when wallMode & burnInShiftEnabled are active.
  useEffect(() => {
    if (!wallMode || !burnInShiftEnabled) {
      setShiftIndex(0);
      return;
    }
    const id = window.setInterval(() => {
      setShiftIndex((prev) => (prev + 1) % BURN_IN_OFFSETS.length);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [wallMode, burnInShiftEnabled]);

  // Track browser fullscreen state.
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  return {
    cycleRemainingSec,
    chromeHidden,
    wakeLockActive,
    isFullscreen,
    burnInOffset: BURN_IN_OFFSETS[shiftIndex],
    toggleFullscreen,
  };
}
