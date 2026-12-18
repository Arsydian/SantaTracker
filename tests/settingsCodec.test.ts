/**
 * Unit tests for settings codec serialization, shareable URL round-tripping,
 * `?mode=wall` overrides, and malformed-token sanitization.
 */

import { describe, expect, it } from 'vitest';
import {
  decodeSettingsFromSearch,
  encodeSettingsToUrl,
  sanitizeSettings,
} from '../src/lib/settingsCodec';
import { DEFAULT_SETTINGS, type AppSettings } from '../src/types/settings';

describe('settingsCodec', () => {
  it('round-trips settings through a shareable URL', () => {
    const custom: AppSettings = {
      ...DEFAULT_SETTINGS,
      lat: 47.6062,
      lon: -122.3321,
      locationLabel: 'SEATTLE SECTOR',
      theme: 'silent-night-tech',
      wallMode: true,
      cycleIntervalSec: 45,
      youtubePlaylist: 'https://music.youtube.com/playlist?list=PLHolidayTest12345',
      crtScanlines: false,
    };

    const shareUrl = encodeSettingsToUrl(custom, 'https://santa.example.com/');
    const parsedUrl = new URL(shareUrl);
    const decoded = decodeSettingsFromSearch(parsedUrl.search);

    expect(decoded.wallModeOverride).toBe(true);
    expect(decoded.settings?.lat).toBe(47.6062);
    expect(decoded.settings?.lon).toBe(-122.3321);
    expect(decoded.settings?.locationLabel).toBe('SEATTLE SECTOR');
    expect(decoded.settings?.theme).toBe('silent-night-tech');
    expect(decoded.settings?.cycleIntervalSec).toBe(45);
    expect(decoded.settings?.crtScanlines).toBe(false);
  });

  it('handles malformed cfg tokens gracefully without throwing', () => {
    const decoded = decodeSettingsFromSearch('?cfg=not-valid-base64!!!&mode=wall');
    expect(decoded.settings).toBeNull();
    expect(decoded.wallModeOverride).toBe(true);
  });

  it('clamps and sanitizes out-of-range fields', () => {
    const clean = sanitizeSettings({
      lat: 999,
      lon: -500,
      cycleIntervalSec: 2,
      radarRangeNm: 999,
      theme: 'unknown-theme',
    });

    expect(clean.lat).toBe(DEFAULT_SETTINGS.lat);
    expect(clean.lon).toBe(DEFAULT_SETTINGS.lon);
    expect(clean.cycleIntervalSec).toBe(10);
    expect(clean.radarRangeNm).toBe(DEFAULT_SETTINGS.radarRangeNm);
    expect(clean.theme).toBe(DEFAULT_SETTINGS.theme);
  });
});
