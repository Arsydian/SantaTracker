/**
 * Utilities for extracting and validating YouTube / YouTube Music playlist IDs.
 */

const RAW_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,64}$/;

/**
 * Extracts a YouTube / YouTube Music playlist ID from a full URL or raw ID string.
 * Returns null if the input is empty or does not match a valid playlist format.
 */
export function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // Handle full URLs such as music.youtube.com/playlist?list=... or youtube.com/watch?v=...&list=...
  if (trimmed.includes('://') || trimmed.includes('youtube.com') || trimmed.includes('youtu.be')) {
    try {
      const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
      const url = new URL(normalized);
      const listParam = url.searchParams.get('list')?.trim() ?? '';
      return RAW_PLAYLIST_ID_RE.test(listParam) ? listParam : null;
    } catch {
      return null;
    }
  }

  // Handle bare `list=...` snippets.
  if (trimmed.startsWith('list=')) {
    const id = trimmed.slice(5).split('&')[0]?.trim() ?? '';
    return RAW_PLAYLIST_ID_RE.test(id) ? id : null;
  }

  // Handle raw playlist IDs (PL..., OLAK5uy_..., RDCLAK5uy_..., UU..., FL...).
  return RAW_PLAYLIST_ID_RE.test(trimmed) ? trimmed : null;
}
