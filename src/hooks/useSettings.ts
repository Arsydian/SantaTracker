/**
 * React hook managing persistent console settings backed by localStorage
 * and shareable URL parameters (`?cfg=...&mode=wall`).
 */

import { useCallback, useEffect, useState } from 'react';
import {
  encodeSettingsToUrl,
  loadInitialSettings,
  saveSettings,
} from '../lib/settingsCodec';
import { DEFAULT_SETTINGS, type AppSettings } from '../types/settings';

export interface UseSettingsReturn {
  settings: AppSettings;
  loadedFromUrl: boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetDefaults: () => void;
  getShareUrl: () => string;
}

/**
 * Provides reactive settings state, localStorage persistence, and shareable URL generation.
 */
export function useSettings(): UseSettingsReturn {
  const [initial] = useState(() =>
    loadInitialSettings(typeof window !== 'undefined' ? window.location.search : ''),
  );
  const [settings, setSettings] = useState<AppSettings>(initial.settings);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetDefaults = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS });
  }, []);

  const getShareUrl = useCallback(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://norad66.example.com/';
    return encodeSettingsToUrl(settings, base);
  }, [settings]);

  return {
    settings,
    loadedFromUrl: initial.loadedFromUrl,
    updateSettings,
    resetDefaults,
    getShareUrl,
  };
}
