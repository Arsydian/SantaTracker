/**
 * Unit tests for YouTube / YouTube Music playlist URL and ID extraction.
 */

import { describe, expect, it } from 'vitest';
import { extractPlaylistId } from '../src/lib/youtube';
import { DEFAULT_PLAYLIST_URL } from '../src/types/settings';

describe('extractPlaylistId', () => {
  it('parses YouTube Music playlist URLs', () => {
    expect(
      extractPlaylistId('https://music.youtube.com/playlist?list=PLHolidayMix2026ABC'),
    ).toBe('PLHolidayMix2026ABC');
  });

  it('parses YouTube watch URLs with a list query parameter', () => {
    expect(
      extractPlaylistId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDCLAK5uy_n9Fbdw7e6ap'),
    ).toBe('RDCLAK5uy_n9Fbdw7e6ap');
  });

  it('accepts raw playlist IDs and list= snippets', () => {
    expect(extractPlaylistId('OLAK5uy_k1234567890')).toBe('OLAK5uy_k1234567890');
    expect(extractPlaylistId('list=PL1234567890ABCDEF')).toBe('PL1234567890ABCDEF');
  });

  it('rejects empty or invalid inputs', () => {
    expect(extractPlaylistId('')).toBeNull();
    expect(extractPlaylistId('https://music.youtube.com/watch?v=abc123')).toBeNull();
    expect(extractPlaylistId('short')).toBeNull();
  });

  it('extracts the default YouTube Music holiday playlist ID cleanly', () => {
    expect(extractPlaylistId(DEFAULT_PLAYLIST_URL)).toBe(
      'RDCLAK5uy_kOeihDkxwRjMxrIyvzrY3K-iUiWeaxZhY',
    );
  });
});
