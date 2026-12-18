/**
 * Spatially balanced 360-degree radar contact sampling shared by the Cloudflare Worker
 * and client fallback so dense airspaces populate every compass quadrant and range ring.
 */

const EARTH_RADIUS_NM = 3440.065;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const SECTOR_COUNT = 16;
const RING_COUNT = 4;
const CLOSEST_PRIORITY_COUNT = 24;

export interface SpatialPoint {
  lat: number;
  lon: number;
  onGround?: boolean;
}

interface IndexedPoint<T extends SpatialPoint> {
  item: T;
  distNm: number;
  bearingDeg: number;
}

function quickHaversineNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const a = sinLat * sinLat + Math.cos(phi1) * Math.cos(phi2) * sinLon * sinLon;
  return EARTH_RADIUS_NM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

function quickBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360;
}

/**
 * Selects up to `maxCount` aircraft evenly distributed across 16 azimuth sectors and
 * 4 concentric range rings while always preserving the closest contacts for Auto-Track.
 */
export function sampleSpatialContacts<T extends SpatialPoint>(
  items: T[],
  originLat: number,
  originLon: number,
  radiusNm: number,
  maxCount = 320,
): T[] {
  const inRange: Array<IndexedPoint<T>> = [];
  for (const item of items) {
    const distNm = quickHaversineNm(originLat, originLon, item.lat, item.lon);
    if (distNm <= radiusNm) {
      inRange.push({
        item,
        distNm,
        bearingDeg: quickBearingDeg(originLat, originLon, item.lat, item.lon),
      });
    }
  }

  // Sort by airborne priority within very tight distance ties, then distance ascending.
  inRange.sort((a, b) => a.distNm - b.distNm);

  if (inRange.length <= maxCount) {
    return inRange.map((entry) => entry.item);
  }

  const chosen: Array<IndexedPoint<T>> = [];
  const remaining: Array<IndexedPoint<T>> = [];

  // Always reserve the nearest airborne-first contacts so TARGET LOCK sees immediate traffic.
  const keepNearest = Math.min(CLOSEST_PRIORITY_COUNT, maxCount);
  for (let i = 0; i < inRange.length; i++) {
    if (chosen.length < keepNearest) {
      chosen.push(inRange[i]);
    } else {
      remaining.push(inRange[i]);
    }
  }

  // Bucket remaining contacts into 16 azimuth sectors x 4 concentric range rings (64 buckets).
  const bucketCount = SECTOR_COUNT * RING_COUNT;
  const buckets: Array<Array<IndexedPoint<T>>> = Array.from({ length: bucketCount }, () => []);
  const ringSpan = Math.max(1, radiusNm / RING_COUNT);

  for (const entry of remaining) {
    const sector = Math.min(SECTOR_COUNT - 1, Math.floor((entry.bearingDeg / 360) * SECTOR_COUNT));
    const ring = Math.min(RING_COUNT - 1, Math.floor(entry.distNm / ringSpan));
    buckets[ring * SECTOR_COUNT + sector].push(entry);
  }

  // Inside each bucket prefer airborne flights and contacts closer to that ring's midpoint.
  for (let b = 0; b < bucketCount; b++) {
    const ringIdx = Math.floor(b / SECTOR_COUNT);
    const ringMid = (ringIdx + 0.5) * ringSpan;
    buckets[b].sort((a, c) => {
      const aGnd = a.item.onGround ? 1 : 0;
      const cGnd = c.item.onGround ? 1 : 0;
      if (aGnd !== cGnd) return aGnd - cGnd;
      return Math.abs(a.distNm - ringMid) - Math.abs(c.distNm - ringMid);
    });
  }

  // Round-robin across all 64 spatial buckets until maxCount is filled or buckets exhaust.
  let round = 0;
  while (chosen.length < maxCount) {
    let added = false;
    for (let b = 0; b < bucketCount && chosen.length < maxCount; b++) {
      const bucket = buckets[b];
      if (round < bucket.length) {
        chosen.push(bucket[round]);
        added = true;
      }
    }
    if (!added) break;
    round += 1;
  }

  chosen.sort((a, b) => a.distNm - b.distNm);
  return chosen.map((entry) => entry.item);
}
