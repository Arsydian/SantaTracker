/**
 * Unit tests for settings codec serialization, shareable URL round-tripping,
 * `?mode=wall` overrides, hardware dial bounds, and malformed-token sanitization.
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
      clockMode: 'local',
      radarGain: 1.2,
      radarSweepRate: 'fast',
      radarMinAltFt: 18000,
      autoTrack: false,
      wallMode: true,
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
    expect(decoded.settings?.clockMode).toBe('local');
    expect(decoded.settings?.radarGain).toBe(1.2);
    expect(decoded.settings?.radarSweepRate).toBe('fast');
    expect(decoded.settings?.radarMinAltFt).toBe(18000);
    expect(decoded.settings?.autoTrack).toBe(false);
    expect(decoded.settings?.theme).toBe('norad-66');
    expect(decoded.settings?.crtScanlines).toBe(false);
  });

  it('handles malformed cfg tokens gracefully without throwing', () => {
    const decoded = decodeSettingsFromSearch('?cfg=not-valid-base64!!!&mode=wall');
    expect(decoded.settings).toBeNull();
    expect(decoded.wallModeOverride).toBe(true);
  });

  it('clamps and sanitizes out-of-range fields and coerces unknown themes to norad-66', () => {
    const clean = sanitizeSettings({
      lat: 999,
      lon: -500,
      radarGain: 9.5,
      radarSweepRate: 'warp',
      radarMinAltFt: 1234,
      clockMode: 'mars',
      radarRangeNm: 999,
      theme: 'unknown-theme',
    });

    expect(clean.lat).toBe(DEFAULT_SETTINGS.lat);
    expect(clean.lon).toBe(DEFAULT_SETTINGS.lon);
    expect(clean.radarGain).toBe(1.4);
    expect(clean.radarSweepRate).toBe(DEFAULT_SETTINGS.radarSweepRate);
    expect(clean.radarMinAltFt).toBe(DEFAULT_SETTINGS.radarMinAltFt);
    expect(clean.clockMode).toBe(DEFAULT_SETTINGS.clockMode);
    expect(clean.radarRangeNm).toBe(DEFAULT_SETTINGS.radarRangeNm);
    expect(clean.theme).toBe('norad-66');
  });

  it('allows cozy-north-pole, modern-mission, and silent-night-tech themes to round-trip cleanly', () => {
    for (const theme of ['cozy-north-pole', 'modern-mission', 'silent-night-tech'] as const) {
      const shareUrl = encodeSettingsToUrl(
        {
          ...DEFAULT_SETTINGS,
          theme,
          silentNightLightMode: 'chasing',
          silentNightLightSpeed: 'fast',
        },
        'https://santa.example.com/',
      );
      const decoded = decodeSettingsFromSearch(new URL(shareUrl).search);
      expect(decoded.settings?.theme).toBe(theme);
      expect(decoded.settings?.silentNightLightMode).toBe('chasing');
      expect(decoded.settings?.silentNightLightSpeed).toBe('fast');
    }
  });

  it('sanitizes unknown Silent Night light mode and speed back to defaults', () => {
    const clean = sanitizeSettings({
      silentNightLightMode: 'strobe-INVALID',
      silentNightLightSpeed: 'ludicrous',
    });
    expect(clean.silentNightLightMode).toBe('alternating');
    expect(clean.silentNightLightSpeed).toBe('med');
  });

  it('defaults, round-trips, and sanitizes overheadSleighBells and sleighBellsVolume', () => {
    expect(DEFAULT_SETTINGS.overheadSleighBells).toBe(true);
    expect(DEFAULT_SETTINGS.sleighBellsVolume).toBe(40);

    const shareUrl = encodeSettingsToUrl(
      { ...DEFAULT_SETTINGS, overheadSleighBells: false, sleighBellsVolume: 25 },
      'https://santa.example.com/',
    );
    const decoded = decodeSettingsFromSearch(new URL(shareUrl).search);
    expect(decoded.settings?.overheadSleighBells).toBe(false);
    expect(decoded.settings?.sleighBellsVolume).toBe(25);

    const clean = sanitizeSettings({ overheadSleighBells: 'yes-please', sleighBellsVolume: 'loud' });
    expect(clean.overheadSleighBells).toBe(true);
    expect(clean.sleighBellsVolume).toBe(40);

    expect(sanitizeSettings({ sleighBellsVolume: -10 }).sleighBellsVolume).toBe(0);
    expect(sanitizeSettings({ sleighBellsVolume: 150 }).sleighBellsVolume).toBe(100);
  });
});
