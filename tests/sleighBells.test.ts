/**
 * Unit tests for deterministic overhead sleigh-bells detection (hysteresis,
 * ETA zero-crossing, cooldown, context resets), spectral quality of the
 * granular crotal jingle-bell fallback synth, and recorded-MP3 Web Audio playback.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createInitialOverheadTracker,
  evaluateOverheadPass,
  OVERHEAD_COOLDOWN_MS,
  playSleighBells,
  synthesizeSleighBellShake,
} from '../src/lib/sleighBells';

interface MockAudioParam {
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
}

interface MockAudioStats {
  bufferCount: number;
  decodeCalls: number;
  bufferSources: Array<{ started: boolean; stopped: boolean; stopTime: number | null }>;
  gainParams: MockAudioParam[];
  filters: number;
  panners: number;
  resumeCalls: number;
  audioContext: AudioContext;
}

function createMockAudioContext(opts?: {
  state?: AudioContextState;
  withStereoPanner?: boolean;
  resumeTargetState?: AudioContextState;
  decodeRejects?: boolean;
  decodedDuration?: number;
}): MockAudioStats {
  let state: AudioContextState = opts?.state ?? 'running';
  const bufferSources: MockAudioStats['bufferSources'] = [];
  const gainParams: MockAudioParam[] = [];
  let bufferCount = 0;
  let decodeCalls = 0;
  let filters = 0;
  let panners = 0;
  let resumeCalls = 0;

  const makeParam = (): MockAudioParam => ({
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });

  const mockCtx = {
    get state() {
      return state;
    },
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    resume: vi.fn(async () => {
      resumeCalls += 1;
      if (opts?.resumeTargetState) {
        state = opts.resumeTargetState;
      }
    }),
    decodeAudioData: vi.fn(async () => {
      decodeCalls += 1;
      if (opts?.decodeRejects) {
        throw new Error('decode failed');
      }
      return {
        duration: opts?.decodedDuration ?? 6.0,
      } as unknown as AudioBuffer;
    }),
    createBuffer: vi.fn((channels: number, length: number) => {
      bufferCount += 1;
      const channelData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        duration: length / 44100,
        getChannelData: (ch: number) => channelData[ch],
      };
    }),
    createBiquadFilter: vi.fn(() => {
      filters += 1;
      return {
        type: 'lowpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: vi.fn(),
      };
    }),
    createGain: vi.fn(() => {
      const gain = makeParam();
      gainParams.push(gain);
      return {
        gain,
        connect: vi.fn(),
      };
    }),
    createBufferSource: vi.fn(() => {
      const record = { started: false, stopped: false, stopTime: null as number | null };
      bufferSources.push(record);
      return {
        buffer: null,
        playbackRate: makeParam(),
        connect: vi.fn(),
        start: vi.fn(() => {
          record.started = true;
        }),
        stop: vi.fn((t: number) => {
          record.stopped = true;
          record.stopTime = t;
        }),
      };
    }),
    ...(opts?.withStereoPanner !== false
      ? {
          createStereoPanner: vi.fn(() => {
            panners += 1;
            return {
              pan: makeParam(),
              connect: vi.fn(),
            };
          }),
        }
      : {}),
  };

  return {
    get bufferCount() {
      return bufferCount;
    },
    get decodeCalls() {
      return decodeCalls;
    },
    bufferSources,
    gainParams,
    get filters() {
      return filters;
    },
    get panners() {
      return panners;
    },
    get resumeCalls() {
      return resumeCalls;
    },
    audioContext: mockCtx as unknown as AudioContext,
  };
}

function bandEnergy(signal: Float32Array, sampleRate: number, startHz: number, endHz: number, stepHz: number): number {
  let total = 0;
  for (let freq = startHz; freq <= endHz; freq += stepHz) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * freq) / sampleRate;
    for (let n = 0; n < signal.length; n++) {
      const s = signal[n];
      re += s * Math.cos(w * n);
      im -= s * Math.sin(w * n);
    }
    total += re * re + im * im;
  }
  return total;
}

describe('evaluateOverheadPass', () => {
  const ctxA = '38.8977,-77.0365,true,true';
  const ctxB = '47.6062,-122.3321,true,true';

  it('stays silent during pre-launch, complete, and far airborne ticks', () => {
    let state = createInitialOverheadTracker();

    const pre = evaluateOverheadPass(state, {
      phase: 'pre-launch',
      distanceToUserNm: 5,
      userFlyoverEtaSec: null,
      nowMs: 1000,
      contextKey: ctxA,
    });
    expect(pre.shouldRing).toBe(false);
    state = pre.nextState;

    const far = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 240,
      userFlyoverEtaSec: 400,
      nowMs: 2000,
      contextKey: ctxA,
    });
    expect(far.shouldRing).toBe(false);
    state = far.nextState;

    const done = evaluateOverheadPass(state, {
      phase: 'complete',
      distanceToUserNm: 5,
      userFlyoverEtaSec: 0,
      nowMs: 3000,
      contextKey: ctxA,
    });
    expect(done.shouldRing).toBe(false);
  });

  it('triggers once within 35 NM, suppresses spam, and re-arms only after > 75 NM', () => {
    let state = createInitialOverheadTracker(ctxA);

    const hit1 = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 32,
      userFlyoverEtaSec: 12,
      nowMs: 1000,
      contextKey: ctxA,
    });
    expect(hit1.shouldRing).toBe(true);
    state = hit1.nextState;

    const spam = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 24,
      userFlyoverEtaSec: 0,
      nowMs: 2000 + OVERHEAD_COOLDOWN_MS,
      contextKey: ctxA,
    });
    expect(spam.shouldRing).toBe(false);
    state = spam.nextState;

    const notRearmed = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 70,
      userFlyoverEtaSec: 0,
      nowMs: 5000 + OVERHEAD_COOLDOWN_MS,
      contextKey: ctxA,
    });
    expect(notRearmed.shouldRing).toBe(false);
    state = notRearmed.nextState;

    const rearm = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 110,
      userFlyoverEtaSec: 0,
      nowMs: 8000 + OVERHEAD_COOLDOWN_MS,
      contextKey: ctxA,
    });
    expect(rearm.shouldRing).toBe(false);
    state = rearm.nextState;

    const hit2 = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 28,
      userFlyoverEtaSec: 5,
      nowMs: 12000 + OVERHEAD_COOLDOWN_MS,
      contextKey: ctxA,
    });
    expect(hit2.shouldRing).toBe(true);
  });

  it('triggers on ETA > 0 -> 0 crossing within 120 NM and ignores crossings beyond 120 NM', () => {
    let state = createInitialOverheadTracker(ctxA);

    state = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 150,
      userFlyoverEtaSec: 15,
      nowMs: 1000,
      contextKey: ctxA,
    }).nextState;

    const farCross = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 130,
      userFlyoverEtaSec: 0,
      nowMs: 2000,
      contextKey: ctxA,
    });
    expect(farCross.shouldRing).toBe(false);

    let nearState = createInitialOverheadTracker(ctxA);
    nearState = evaluateOverheadPass(nearState, {
      phase: 'airborne',
      distanceToUserNm: 95,
      userFlyoverEtaSec: 8,
      nowMs: 1000,
      contextKey: ctxA,
    }).nextState;

    const nearCross = evaluateOverheadPass(nearState, {
      phase: 'airborne',
      distanceToUserNm: 85,
      userFlyoverEtaSec: 0,
      nowMs: 2000,
      contextKey: ctxA,
    });
    expect(nearCross.shouldRing).toBe(true);
  });

  it('enforces OVERHEAD_COOLDOWN_MS and resets armed/prevEtaSec on contextKey change', () => {
    let state = createInitialOverheadTracker(ctxA);

    const first = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 25,
      userFlyoverEtaSec: 10,
      nowMs: 1000,
      contextKey: ctxA,
    });
    expect(first.shouldRing).toBe(true);
    state = first.nextState;

    const tooSoon = evaluateOverheadPass(state, {
      phase: 'airborne',
      distanceToUserNm: 20,
      userFlyoverEtaSec: 0,
      nowMs: 1000 + OVERHEAD_COOLDOWN_MS - 1,
      contextKey: ctxB,
    });
    expect(tooSoon.shouldRing).toBe(false);
    expect(tooSoon.nextState.armed).toBe(true);
    expect(tooSoon.nextState.prevEtaSec).toBe(0);

    const afterCooldown = evaluateOverheadPass(tooSoon.nextState, {
      phase: 'airborne',
      distanceToUserNm: 20,
      userFlyoverEtaSec: 0,
      nowMs: 1000 + OVERHEAD_COOLDOWN_MS,
      contextKey: ctxB,
    });
    expect(afterCooldown.shouldRing).toBe(true);
  });
});

describe('synthesizeSleighBellShake', () => {
  it('generates normalized finite stereo buffers dominated by the silvery 4.5-13.5 kHz band', () => {
    const sampleRate = 44100;
    const { left, right } = synthesizeSleighBellShake(sampleRate, 0);

    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBe(left.length);

    let peak = 0;
    for (let i = 0; i < left.length; i++) {
      expect(Number.isFinite(left[i])).toBe(true);
      expect(Number.isFinite(right[i])).toBe(true);
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    }
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThanOrEqual(0.86);

    const cowbellBand = bandEnergy(left, sampleRate, 500, 3000, 250);
    const sleighBand = bandEnergy(left, sampleRate, 4500, 13500, 250);
    expect(sleighBand).toBeGreaterThan(cowbellBand * 10);
  });
});

describe('playSleighBells', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('plays an explicit recorded AudioBuffer with calibrated gain, long fades, and optional stereo panning', async () => {
    const fakeBuffer = { duration: 6.0 } as unknown as AudioBuffer;

    const withPan = createMockAudioContext({ state: 'running', withStereoPanner: true });
    expect(
      await playSleighBells({
        volume: 0.4,
        audioContext: withPan.audioContext,
        audioBuffer: fakeBuffer,
      }),
    ).toBe(true);
    expect(withPan.bufferSources.length).toBe(1);
    expect(withPan.panners).toBe(1);
    expect(withPan.bufferSources[0].started).toBe(true);
    expect(withPan.bufferSources[0].stopped).toBe(true);
    expect(withPan.bufferSources[0].stopTime).toBeGreaterThan(6.0);

    const gain = withPan.gainParams[0];
    // t0 = 0.02, duration = 6.0, peakGain = 0.45 * 0.4 = 0.18, fadeInEnd = 1.42, fadeOutStart = 4.02
    expect(gain.setValueAtTime).toHaveBeenNthCalledWith(1, 0.001, 0.02);
    expect(gain.exponentialRampToValueAtTime).toHaveBeenNthCalledWith(
      1,
      expect.closeTo(0.18, 5),
      expect.closeTo(1.42, 5),
    );
    expect(gain.setValueAtTime).toHaveBeenNthCalledWith(
      2,
      expect.closeTo(0.18, 5),
      expect.closeTo(4.02, 5),
    );
    expect(gain.exponentialRampToValueAtTime).toHaveBeenNthCalledWith(
      2,
      0.0001,
      expect.closeTo(6.02, 5),
    );

    const withoutPan = createMockAudioContext({ state: 'running', withStereoPanner: false });
    expect(
      await playSleighBells({
        volume: 0.8,
        audioContext: withoutPan.audioContext,
        audioBuffer: fakeBuffer,
      }),
    ).toBe(true);
    expect(withoutPan.bufferSources.length).toBe(1);
    expect(withoutPan.panners).toBe(0);
    expect(withoutPan.bufferSources[0].started && withoutPan.bufferSources[0].stopped).toBe(true);
  });

  it('fetches, decodes, and caches recorded MP3 per AudioContext', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
    }));
    vi.stubGlobal('fetch', fetchMock);

    const mock = createMockAudioContext({ state: 'running', decodedDuration: 4.5 });
    const url = '/audio/test-cache-hit.mp3';

    expect(
      await playSleighBells({ volume: 0.75, audioContext: mock.audioContext, audioUrl: url }),
    ).toBe(true);
    expect(
      await playSleighBells({ volume: 0.75, audioContext: mock.audioContext, audioUrl: url }),
    ).toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mock.decodeCalls).toBe(1);
    expect(mock.bufferSources.length).toBe(2);
    expect(mock.panners).toBe(2);
  });

  it('falls back cleanly to the 23-shake procedural synth when fetch returns 404 or decode fails', async () => {
    const fetch404 = vi.fn(async () => ({ ok: false }));
    vi.stubGlobal('fetch', fetch404);

    const fallback404 = createMockAudioContext({ state: 'running', withStereoPanner: true });
    expect(
      await playSleighBells({
        volume: 0.72,
        audioContext: fallback404.audioContext,
        audioUrl: '/audio/missing-404.mp3',
      }),
    ).toBe(true);
    expect(fallback404.bufferCount).toBe(4);
    expect(fallback404.filters).toBe(2);
    expect(fallback404.panners).toBe(1);
    expect(fallback404.bufferSources.length).toBe(23);
    expect(
      fallback404.bufferSources.every((b) => b.started && b.stopped && (b.stopTime ?? 0) > 0),
    ).toBe(true);

    const fetchOk = vi.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new Uint8Array([9, 8, 7]).buffer,
    }));
    vi.stubGlobal('fetch', fetchOk);

    const fallbackDecode = createMockAudioContext({
      state: 'running',
      withStereoPanner: false,
      decodeRejects: true,
    });
    expect(
      await playSleighBells({
        volume: 0.6,
        audioContext: fallbackDecode.audioContext,
        audioUrl: '/audio/bad-decode.mp3',
      }),
    ).toBe(true);
    expect(fallbackDecode.decodeCalls).toBe(1);
    expect(fallbackDecode.panners).toBe(0);
    expect(fallbackDecode.bufferSources.length).toBe(23);
  });

  it('calls resume() on suspended context and returns false if still suspended', async () => {
    const stillSuspended = createMockAudioContext({
      state: 'suspended',
      resumeTargetState: 'suspended',
    });
    const blocked = await playSleighBells({
      volume: 0.8,
      audioContext: stillSuspended.audioContext,
      audioBuffer: { duration: 4.5 } as unknown as AudioBuffer,
    });
    expect(stillSuspended.resumeCalls).toBe(1);
    expect(blocked).toBe(false);
    expect(stillSuspended.bufferSources.length).toBe(0);

    const resumes = createMockAudioContext({
      state: 'suspended',
      resumeTargetState: 'running',
    });
    const resumedPlay = await playSleighBells({
      volume: 0.8,
      audioContext: resumes.audioContext,
      audioBuffer: { duration: 4.5 } as unknown as AudioBuffer,
    });
    expect(resumes.resumeCalls).toBe(1);
    expect(resumedPlay).toBe(true);
    expect(resumes.bufferSources.length).toBe(1);
  });

  it('returns false when volume <= 0 or no AudioContext exists', async () => {
    const mock = createMockAudioContext({ state: 'running' });
    expect(await playSleighBells({ volume: 0, audioContext: mock.audioContext })).toBe(false);
    expect(await playSleighBells({ volume: -0.2, audioContext: mock.audioContext })).toBe(false);
    expect(mock.bufferSources.length).toBe(0);

    vi.stubGlobal('window', undefined);
    expect(await playSleighBells({ volume: 0.7 })).toBe(false);
  });
});
