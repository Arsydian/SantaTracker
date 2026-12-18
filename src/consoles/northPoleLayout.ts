/**
 * Exact 1920x1080 overlay coordinates measured from `/textures/north-pole-station-plate.jpg`
 * for the photorealistic Cozy North Pole oiled-walnut & antique-brass console theme.
 */

import type { PlateCircle, PlateRect } from './noradLayout';

export const NORTH_POLE_LAYOUT = {
  header: {
    clockLeftSlots: [
      { x: 144, y: 34, w: 60, h: 55 },
      { x: 220, y: 34, w: 61, h: 55 },
      { x: 297, y: 34, w: 61, h: 55 },
    ] satisfies readonly PlateRect[],
    clockLeftLabel: { x: 128, y: 92, w: 246, h: 16 } satisfies PlateRect,
    centerPlaque: { x: 472, y: 31, w: 968, h: 60 } satisfies PlateRect,
    clockRightSlots: [
      { x: 1533, y: 34, w: 55, h: 55 },
      { x: 1601, y: 34, w: 55, h: 55 },
      { x: 1670, y: 34, w: 55, h: 55 },
      { x: 1739, y: 34, w: 57, h: 55 },
    ] satisfies readonly PlateRect[],
    clockRightLabel: { x: 1522, y: 92, w: 286, h: 16 } satisfies PlateRect,
  },
  gauges: [
    {
      id: 'dist',
      label: 'DIST',
      circle: { cx: 159, cy: 312, r: 62 } satisfies PlateCircle,
      plaque: { x: 96, y: 414, w: 128, h: 23 } satisfies PlateRect,
      arcStyle: 'full' as const,
    },
    {
      id: 'az',
      label: 'AZIMUTH',
      circle: { cx: 349, cy: 312, r: 62 } satisfies PlateCircle,
      plaque: { x: 284, y: 414, w: 132, h: 23 } satisfies PlateRect,
      arcStyle: 'full' as const,
    },
    {
      id: 'alt',
      label: 'ALT',
      circle: { cx: 538, cy: 312, r: 62 } satisfies PlateCircle,
      plaque: { x: 473, y: 414, w: 132, h: 23 } satisfies PlateRect,
      arcStyle: 'upper' as const,
    },
    {
      id: 'wind',
      label: 'WIND',
      circle: { cx: 159, cy: 540, r: 62 } satisfies PlateCircle,
      plaque: { x: 96, y: 642, w: 128, h: 23 } satisfies PlateRect,
      arcStyle: 'upper' as const,
    },
    {
      id: 'cloud',
      label: 'CLOUD',
      circle: { cx: 349, cy: 540, r: 62 } satisfies PlateCircle,
      plaque: { x: 284, y: 642, w: 132, h: 23 } satisfies PlateRect,
      arcStyle: 'full' as const,
    },
    {
      id: 'temp',
      label: 'TEMP',
      circle: { cx: 538, cy: 540, r: 62 } satisfies PlateCircle,
      plaque: { x: 473, y: 642, w: 132, h: 23 } satisfies PlateRect,
      arcStyle: 'upper' as const,
    },
  ],
  radar: {
    scope: { cx: 957, cy: 507, r: 290 } satisfies PlateCircle,
    lampLeft: { cx: 695, cy: 203, r: 21 } satisfies PlateCircle,
    lampRight: { cx: 1225, cy: 203, r: 21 } satisfies PlateCircle,
    knobLeft: { cx: 691, cy: 751, r: 25 } satisfies PlateCircle,
    knobLeftPlaque: { x: 642, y: 794, w: 98, h: 21 } satisfies PlateRect,
    knobRight: { cx: 1225, cy: 751, r: 25 } satisfies PlateCircle,
    knobRightPlaque: { x: 1176, y: 794, w: 98, h: 21 } satisfies PlateRect,
  },
  map: {
    header: { x: 1320, y: 173, w: 506, h: 26 } satisfies PlateRect,
    crt: { x: 1322, y: 207, w: 503, h: 452, radius: 14 } satisfies PlateRect,
  },
  antenna: {
    header: { x: 100, y: 718, w: 486, h: 24 } satisfies PlateRect,
    lamps: [
      { cx: 117, cy: 786, r: 19 },
      { cx: 190, cy: 786, r: 19 },
      { cx: 265, cy: 786, r: 19 },
      { cx: 338, cy: 786, r: 19 },
      { cx: 415, cy: 786, r: 19 },
      { cx: 490, cy: 786, r: 19 },
      { cx: 564, cy: 786, r: 19 },
    ] satisfies readonly PlateCircle[],
    plaque: { x: 210, y: 854, w: 112, h: 22 } satisfies PlateRect,
    toggles: [
      { x: 96, y: 894, w: 38, h: 56 },
      { x: 154, y: 894, w: 38, h: 56 },
      { x: 210, y: 894, w: 38, h: 56 },
      { x: 265, y: 894, w: 38, h: 56 },
      { x: 321, y: 894, w: 38, h: 56 },
    ] satisfies readonly PlateRect[],
    knobRange: { cx: 409, cy: 920, r: 30 } satisfies PlateCircle,
    knobSweep: { cx: 530, cy: 920, r: 40 } satisfies PlateCircle,
  },
  signal: {
    header: { x: 750, y: 846, w: 422, h: 20 } satisfies PlateRect,
    scope: { cx: 808, cy: 916, r: 54 } satisfies PlateCircle,
    knobs: [
      { cx: 941, cy: 883, r: 19 },
      { cx: 1139, cy: 883, r: 19 },
      { cx: 941, cy: 959, r: 19 },
      { cx: 1139, cy: 959, r: 19 },
    ] satisfies readonly PlateCircle[],
  },
  comms: {
    header: { x: 1320, y: 716, w: 500, h: 24 } satisfies PlateRect,
    vuFace: { x: 1512, y: 762, w: 178, h: 86 } satisfies PlateRect,
    knobVolume: { cx: 1770, cy: 801, r: 30 } satisfies PlateCircle,
    knobUnits: { cx: 1770, cy: 922, r: 30 } satisfies PlateCircle,
    toggles: [
      { x: 1336, y: 896, w: 36, h: 50 },
      { x: 1391, y: 896, w: 36, h: 50 },
      { x: 1445, y: 896, w: 36, h: 50 },
    ] satisfies readonly PlateRect[],
    knobClock: { cx: 1538, cy: 942, r: 19 } satisfies PlateCircle,
    trackBanner: { x: 1512, y: 856, w: 178, h: 18 } satisfies PlateRect,
  },
} as const;
