/**
 * Sub-pixel measured overlay coordinates in locked 1920x1080 space for
 * `/textures/norad-station-04-plate.jpg` so every live needle, CRT, Nixie clock,
 * spinning reel, button hotspot, and silkscreened label aligns cleanly to the hardware.
 */

export interface PlateRect {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
}

export interface PlateCircle {
  cx: number;
  cy: number;
  r: number;
}

export const NORAD_LAYOUT = {
  header: {
    clockLeft: { x: 78, y: 72, w: 254, h: 70 } satisfies PlateRect,
    clockLeftLabel: { x: 78, y: 45, w: 254, h: 20 } satisfies PlateRect,
    mainPlaque: { x: 454, y: 47, w: 1012, h: 50 } satisfies PlateRect,
    subtitleRow: { x: 440, y: 105, w: 1040, h: 38 } satisfies PlateRect,
    clockRight: { x: 1554, y: 72, w: 288, h: 70 } satisfies PlateRect,
    clockRightLabel: { x: 1554, y: 45, w: 288, h: 20 } satisfies PlateRect,
  },
  radar: {
    plaque: { x: 184, y: 201, w: 294, h: 31 } satisfies PlateRect,
    azDial: { cx: 104, cy: 269, r: 32 } satisfies PlateCircle,
    azLabel: { x: 49, y: 336, w: 110, h: 28 } satisfies PlateRect,
    altDial: { cx: 562, cy: 269, r: 32 } satisfies PlateCircle,
    altLabel: { x: 507, y: 336, w: 110, h: 28 } satisfies PlateRect,
    /** Fits directly inside the real printed degree tick ring of the photo-plate. */
    scope: { cx: 336, cy: 514, r: 218 } satisfies PlateCircle,
    contactsPill: { x: 146, y: 792, w: 380, h: 28 } satisfies PlateRect,
    knobs: {
      gain: { cx: 148, cy: 973, r: 46 } satisfies PlateCircle,
      range: { cx: 269, cy: 973, r: 46 } satisfies PlateCircle,
      sweep: { cx: 390, cy: 973, r: 46 } satisfies PlateCircle,
      minAlt: { cx: 530, cy: 973, r: 46 } satisfies PlateCircle,
    },
    knobLabelsY: 894,
    knobValuesY: 1030,
  },
  center: {
    plaque: { x: 728, y: 201, w: 305, h: 31 } satisfies PlateRect,
    mapCrt: { x: 673, y: 282, w: 418, h: 336, radius: 22 } satisfies PlateRect,
    sleighLabel: { x: 676, y: 681, w: 411, h: 18 } satisfies PlateRect,
    sleighSlot: { x: 676, y: 705, w: 411, h: 49, radius: 4 } satisfies PlateRect,
    targetLabel: { x: 676, y: 790, w: 411, h: 18 } satisfies PlateRect,
    targetSlot: { x: 676, y: 816, w: 411, h: 49, radius: 4 } satisfies PlateRect,
    windDial: { cx: 731, cy: 974, r: 45 } satisfies PlateCircle,
    windLabel: { x: 668, y: 1043, w: 126, h: 20 } satisfies PlateRect,
    cloudDial: { cx: 883, cy: 974, r: 46 } satisfies PlateCircle,
    cloudLabel: { x: 820, y: 1043, w: 126, h: 20 } satisfies PlateRect,
    tempDial: { cx: 1037, cy: 974, r: 45 } satisfies PlateCircle,
    tempLabel: { x: 974, y: 1043, w: 126, h: 20 } satisfies PlateRect,
  },
  tape: {
    plaque: { x: 1355, y: 201, w: 295, h: 31 } satisfies PlateRect,
    reelLeft: { cx: 1342, cy: 336, r: 102 } satisfies PlateCircle,
    reelRight: { cx: 1565, cy: 336, r: 102 } satisfies PlateCircle,
    counterSlot: { x: 1173, y: 425, w: 72, h: 20 } satisfies PlateRect,
    counterLabel: { x: 1252, y: 426, w: 80, h: 18 } satisfies PlateRect,
    pianoKeys: [
      { x: 1173, y: 488, w: 28, h: 32 },
      { x: 1204, y: 488, w: 28, h: 32 },
      { x: 1235, y: 488, w: 28, h: 32 },
      { x: 1266, y: 488, w: 28, h: 32 },
      { x: 1297, y: 488, w: 28, h: 32 },
    ] satisfies readonly PlateRect[],
    headLabel: { x: 1372, y: 522, w: 140, h: 16 } satisfies PlateRect,
    volumeKnob: { cx: 1744, cy: 299, r: 44 } satisfies PlateCircle,
    volumeLabel: { x: 1684, y: 224, w: 120, h: 18 } satisfies PlateRect,
    nowPlayingSlot: { x: 1710, y: 383, w: 124, h: 26, radius: 3 } satisfies PlateRect,
    vuMeter: { x: 1764, y: 464, w: 79, h: 48, radius: 2 } satisfies PlateRect,
    vuLabel: { x: 1732, y: 519, w: 144, h: 18 } satisfies PlateRect,
  },
  matrix: {
    plaque: { x: 1156, y: 580, w: 292, h: 30 } satisfies PlateRect,
    colXs: [1165, 1259, 1354] as const,
    rowYs: [648, 704, 765, 826, 888, 950] as const,
    rowHs: [46, 50, 51, 51, 51, 51] as const,
    cellW: 85,
  },
  aux: {
    scopeCrt: { x: 1536, y: 595, w: 106, h: 85, radius: 8 } satisfies PlateRect,
    scopeLabel: { x: 1514, y: 547, w: 150, h: 16 } satisfies PlateRect,
    statusCaps: [
      { x: 1715, y: 588, w: 50, h: 26 },
      { x: 1786, y: 588, w: 48, h: 26 },
      { x: 1715, y: 637, w: 50, h: 26 },
      { x: 1786, y: 637, w: 48, h: 26 },
      { x: 1715, y: 685, w: 50, h: 26 },
      { x: 1786, y: 685, w: 48, h: 26 },
    ] satisfies readonly PlateRect[],
    speakerLabel: { x: 1554, y: 792, w: 140, h: 18 } satisfies PlateRect,
    muteSwitch: { x: 1759, y: 854, w: 44, h: 52 } satisfies PlateRect,
    muteTopLabel: { x: 1749, y: 836, w: 64, h: 16 } satisfies PlateRect,
    muteBottomLabel: { x: 1749, y: 908, w: 64, h: 16 } satisfies PlateRect,
    muteLamp: { cx: 1781, cy: 988, r: 11 } satisfies PlateCircle,
  },
} as const;
