/**
 * Client-side reverse geocoding and town-label normalization helpers for the
 * NORAD-66 SECTOR split-flap display card.
 */

interface GeocodePayload {
  ok: boolean;
  town: string | null;
}

const LEGACY_PLACEHOLDERS = new Set([
  'WASHINGTON SECTOR',
  'LOCAL GPS SECTOR',
  'HOME SECTOR',
]);

/**
 * Resolves latitude/longitude to a concise uppercase town/city name via `/api/geocode`.
 */
export async function resolveTownName(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(4),
      lon: lon.toFixed(4),
    });
    const res = await fetch(`/api/geocode?${params.toString()}`, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as GeocodePayload;
    if (!data.ok || !data.town) return null;
    const cleaned = data.town.trim().slice(0, 32).toUpperCase();
    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  }
}

/**
 * Formats a location label to show only the user's town/city name (strips trailing `SECTOR`).
 */
export function formatTownOnly(label: string): string {
  const stripped = label.replace(/\s+SECTOR$/i, '').trim().toUpperCase();
  return stripped.length > 0 ? stripped : 'UNKNOWN';
}

/**
 * Detects legacy default labels saved before town-only reverse geocoding was added.
 */
export function isLegacyPlaceholderLabel(label: string): boolean {
  return LEGACY_PLACEHOLDERS.has(label.trim().toUpperCase());
}
