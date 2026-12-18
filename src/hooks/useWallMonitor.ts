/**
 * Wall Monitor Kiosk Mode hook: hides idle cursor, acquires Screen Wake Lock,
 * applies subtle OLED burn-in pixel shift, and handles fullscreen toggling.
 */

import { useCallback, useEffect, useState } from 'react';

interface UseWallMonitorOptions {
  wallMode: boolean;
  paused: boolean;
  autoHideChrome: boolean;
  wakeLockEnabled: boolean;
  burnInShiftEnabled: boolean;
}

export interface UseWallMonitorReturn {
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
 * Manages Wall Monitor display wake lock, idle cursor hiding, OLED burn-in pixel shift,
 * and browser fullscreen state for the single-page telemetry console.
 */
export function useWallMonitor({
  wallMode,
  paused,
  autoHideChrome,
  wakeLockEnabled,
  burnInShiftEnabled,
}: UseWallMonitorOptions): UseWallMonitorReturn {
  const [chromeHidden, setChromeHidden] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );
  const [shiftIndex, setShiftIndex] = useState(0);

  // Auto-hide pointer after 5 seconds of mouse/keyboard inactivity in Wall Mode.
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
    chromeHidden,
    wakeLockActive,
    isFullscreen,
    burnInOffset: BURN_IN_OFFSETS[shiftIndex],
    toggleFullscreen,
  };
}
