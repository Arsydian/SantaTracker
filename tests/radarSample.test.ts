/**
 * Unit tests verifying spatially balanced 360-degree radar contact sampling
 * across all compass quadrants and concentric range rings.
 */

import { describe, expect, it } from 'vitest';
import { haversineNm } from '../src/lib/geo';
import { sampleSpatialContacts } from '../src/lib/radarSample';

describe('sampleSpatialContacts', () => {
  it('populates all 4 compass quadrants and inner/outer rings even when input is sorted west-to-east', () => {
    const originLat = 38.8977;
    const originLon = -77.0365;
    const items: Array<{ id: number; lat: number; lon: number; onGround: boolean }> = [];

    let id = 0;
    for (let x = -4.2; x <= 4.2; x += 0.35) {
      for (let y = -3.4; y <= 3.4; y += 0.3) {
        items.push({
          id: id++,
          lat: originLat + y,
          lon: originLon + x,
          onGround: false,
        });
      }
    }

    // Input is strictly ordered West-to-East (just like adsb.lol).
    expect(items.length).toBeGreaterThan(500);

    const sampled = sampleSpatialContacts(items, originLat, originLon, 250, 320);
    expect(sampled.length).toBe(320);

    const quadrants = { ne: 0, se: 0, sw: 0, nw: 0 };
    let innerCount = 0;
    let outerCount = 0;

    for (const ac of sampled) {
      const north = ac.lat >= originLat;
      const east = ac.lon >= originLon;
      if (north && east) quadrants.ne += 1;
      else if (!north && east) quadrants.se += 1;
      else if (!north && !east) quadrants.sw += 1;
      else quadrants.nw += 1;

      const d = haversineNm(originLat, originLon, ac.lat, ac.lon);
      if (d < 60) innerCount += 1;
      if (d > 180) outerCount += 1;
    }

    expect(quadrants.ne).toBeGreaterThan(40);
    expect(quadrants.se).toBeGreaterThan(40);
    expect(quadrants.sw).toBeGreaterThan(40);
    expect(quadrants.nw).toBeGreaterThan(40);
    expect(innerCount).toBeGreaterThan(15);
    expect(outerCount).toBeGreaterThan(40);
  });
});
