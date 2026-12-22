/**
 * Procedural Web Audio sleigh bells synthesizer and deterministic overhead-pass
 * detector for SLEIGH-01 flyovers of the user's Home Sector.
 */

import type { MissionPhase } from '../types/telemetry';

/** Radius (NM) within which SLEIGH-01 counts as passing overhead. */
export const OVERHEAD_TRIGGER_RADIUS_NM = 35;
/** Distance (NM) SLEIGH-01 must move beyond before re-arming for another chime. */
export const OVERHEAD_REARM_RADIUS_NM = 75;
/** Maximum distance (NM) for catching an ETA > 0 -> 0 crossing during fast test ticks. */
export const OVERHEAD_ETA_CROSSING_MAX_NM = 120;
/** Minimum interval (ms) between automatic overhead chimes. */
export const OVERHEAD_COOLDOWN_MS = 10_000;

export interface OverheadTrackerState {
  armed: boolean;
  prevEtaSec: number | null;
  lastTriggeredAtMs: number;
  contextKey: string;
}

export interface OverheadSample {
  phase: MissionPhase;
  distanceToUserNm: number;
  userFlyoverEtaSec: number | null;
  nowMs: number;
  contextKey: string;
}

export interface OverheadEvaluation {
  shouldRing: boolean;
  nextState: OverheadTrackerState;
}

/**
 * Creates the initial armed overhead tracker state.
 */
export function createInitialOverheadTracker(contextKey = ''): OverheadTrackerState {
  return {
    armed: true,
    prevEtaSec: null,
    lastTriggeredAtMs: -Infinity,
    contextKey,
  };
}

/**
 * Evaluates a single telemetry tick to determine whether Santa just passed overhead
 * and should ring sleigh bells once (with hysteresis and cooldown protection).
 */
export function evaluateOverheadPass(
  prevState: OverheadTrackerState,
  sample: OverheadSample,
): OverheadEvaluation {
  let armed = prevState.armed;
  let prevEtaSec = prevState.prevEtaSec;
  let lastTriggeredAtMs = prevState.lastTriggeredAtMs;

  if (prevState.contextKey !== sample.contextKey) {
    armed = true;
    prevEtaSec = null;
    if (prevState.contextKey === '') {
      lastTriggeredAtMs = -Infinity;
    }
  }

  if (sample.phase !== 'airborne') {
    return {
      shouldRing: false,
      nextState: {
        armed: true,
        prevEtaSec: null,
        lastTriggeredAtMs,
        contextKey: sample.contextKey,
      },
    };
  }

  if (!armed && sample.distanceToUserNm > OVERHEAD_REARM_RADIUS_NM) {
    armed = true;
  }

  const withinOverhead = sample.distanceToUserNm <= OVERHEAD_TRIGGER_RADIUS_NM;
  const crossedEtaZero =
    prevEtaSec !== null &&
    prevEtaSec > 0 &&
    sample.userFlyoverEtaSec === 0 &&
    sample.distanceToUserNm <= OVERHEAD_ETA_CROSSING_MAX_NM;
  const cooldownElapsed = sample.nowMs - lastTriggeredAtMs >= OVERHEAD_COOLDOWN_MS;

  if (armed && cooldownElapsed && (withinOverhead || crossedEtaZero)) {
    return {
      shouldRing: true,
      nextState: {
        armed: false,
        prevEtaSec: sample.userFlyoverEtaSec,
        lastTriggeredAtMs: sample.nowMs,
        contextKey: sample.contextKey,
      },
    };
  }

  return {
    shouldRing: false,
    nextState: {
      armed,
      prevEtaSec: sample.userFlyoverEtaSec,
      lastTriggeredAtMs,
      contextKey: sample.contextKey,
    },
  };
}

const SHAKE_DURATION_SEC = 0.26;
const SHAKE_VARIANT_COUNT = 4;

/** Trotting/galloping reindeer cadence: `[offsetSec, accent]`. */
const SHAKE_EVENTS: ReadonlyArray<readonly [number, number]> = [
  [0.0, 0.34],
  [0.12, 0.24],
  [0.28, 0.46],
  [0.4, 0.32],
  [0.54, 0.58],
  [0.66, 0.42],
  [0.8, 0.74],
  [0.91, 0.56],
  [1.03, 0.88],
  [1.14, 0.68],
  [1.26, 0.96],
  [1.37, 0.76],
  [1.48, 1.0],
  [1.59, 0.8],
  [1.71, 0.96],
  [1.83, 0.74],
  [1.96, 0.86],
  [2.09, 0.64],
  [2.24, 0.7],
  [2.39, 0.48],
  [2.56, 0.5],
  [2.75, 0.34],
  [2.96, 0.24],
];

/**
 * Bundled CC0 Public Domain studio sleigh bells recording by `soundstack`
 * (Freesound #255104), trimmed and normalized for overhead flyovers.
 */
export const SLEIGH_BELLS_AUDIO_URL = '/audio/sleigh-bells.mp3';

let sharedContext: AudioContext | null = null;
const shakeVariantsCache = new WeakMap<AudioContext, AudioBuffer[]>();
const rawAudioPromises = new Map<string, Promise<ArrayBuffer | null>>();
const decodedBufferCache = new WeakMap<AudioContext, Map<string, AudioBuffer>>();

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedContext || sharedContext.state === 'closed') {
    try {
      sharedContext = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedContext;
}

function fetchRawAudio(audioUrl: string): Promise<ArrayBuffer | null> {
  const existing = rawAudioPromises.get(audioUrl);
  if (existing) return existing;

  if (typeof fetch !== 'function') {
    return Promise.resolve(null);
  }

  const promise = fetch(audioUrl)
    .then(async (res) => {
      if (!res.ok) {
        rawAudioPromises.delete(audioUrl);
        return null;
      }
      return res.arrayBuffer();
    })
    .catch(() => {
      rawAudioPromises.delete(audioUrl);
      return null;
    });

  rawAudioPromises.set(audioUrl, promise);
  return promise;
}

async function loadRecordedBuffer(
  ctx: AudioContext,
  audioUrl: string,
): Promise<AudioBuffer | null> {
  let ctxCache = decodedBufferCache.get(ctx);
  if (ctxCache?.has(audioUrl)) {
    return ctxCache.get(audioUrl) ?? null;
  }

  if (typeof ctx.decodeAudioData !== 'function') {
    return null;
  }

  const raw = await fetchRawAudio(audioUrl);
  if (!raw) return null;

  try {
    const decoded = await ctx.decodeAudioData(raw.slice(0));
    if (!ctxCache) {
      ctxCache = new Map<string, AudioBuffer>();
      decodedBufferCache.set(ctx, ctxCache);
    }
    ctxCache.set(audioUrl, decoded);
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Starts pre-fetching the bundled sleigh bells clip so overhead playback is instant.
 */
export function preloadSleighBellsAudio(audioUrl = SLEIGH_BELLS_AUDIO_URL): void {
  if (typeof window === 'undefined') return;
  void fetchRawAudio(audioUrl);
}

/**
 * Synthesizes a single stereo sleigh-bell strap shake consisting of 34
 * micro-staggered high-frequency crotal bell clinks (strictly above 4.1 kHz)
 * with fast metallic decays and crisp striker clicks.
 */
export function synthesizeSleighBellShake(
  sampleRate: number,
  seedOffset: number,
): { left: Float32Array; right: Float32Array } {
  const length = Math.max(1, Math.floor(sampleRate * SHAKE_DURATION_SEC));
  const left = new Float32Array(length);
  const right = new Float32Array(length);

  let seed = (0x51e168b5 ^ Math.imul(seedOffset + 1, 2654435761)) >>> 0;
  const rand = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  const nyquistLimit = sampleRate * 0.44;
  const attackSamples = Math.max(1, Math.ceil(0.0012 * sampleRate));
  const clickSamplesMax = Math.max(1, Math.ceil(0.0025 * sampleRate));

  const addClink = (startSec: number, waveScale: number) => {
    const startIdx = Math.floor(startSec * sampleRate);
    if (startIdx < 0 || startIdx >= length) return;

    const isSparkle = rand() < 0.8;
    const f0 = isSparkle ? 5000 + rand() * 4400 : 4200 + rand() * 700;
    const bellScale = isSparkle ? 1.0 : 0.65;
    const clinkAmp = waveScale * bellScale * (0.65 + rand() * 0.55);

    const pan = -0.55 + rand() * 1.1;
    const panAngle = ((pan + 1) * Math.PI) / 4;
    const gL = Math.cos(panAngle);
    const gR = Math.sin(panAngle);

    const modes: ReadonlyArray<readonly [number, number, number]> = [
      [f0, 1.0, 0.032 + rand() * 0.028],
      [f0 * (1.42 + rand() * 0.14), 0.68, 0.02 + rand() * 0.018],
      [f0 * (2.05 + rand() * 0.22), 0.42, 0.01 + rand() * 0.012],
    ];

    for (const [freq, relAmp, tau] of modes) {
      if (freq >= nyquistLimit) continue;
      const count = Math.min(length - startIdx, Math.ceil(tau * 5.5 * sampleRate));
      if (count <= 0) continue;

      const r = Math.exp(-1 / (tau * sampleRate));
      const w = (2 * Math.PI * freq) / sampleRate;
      const a1 = 2 * r * Math.cos(w);
      const a2 = r * r;
      const modeAmp = clinkAmp * relAmp;

      let y2 = 0;
      let y1 = modeAmp * r * Math.sin(w);
      for (let i = 0; i < count; i++) {
        let y: number;
        if (i === 0) {
          y = 0;
        } else if (i === 1) {
          y = y1;
        } else {
          y = a1 * y1 - a2 * y2;
          y2 = y1;
          y1 = y;
        }
        const env = i < attackSamples ? i / attackSamples : 1;
        const sample = y * env;
        left[startIdx + i] += sample * gL;
        right[startIdx + i] += sample * gR;
      }
    }

    // Crisp high-passed metallic striker micro-click (1st-order differenced noise)
    const clickCount = Math.min(length - startIdx, clickSamplesMax);
    let prevN = 0;
    for (let i = 0; i < clickCount; i++) {
      const n = rand() * 2 - 1;
      const hp = n - prevN;
      prevN = n;
      const t = i / sampleRate;
      const click = hp * 0.28 * clinkAmp * Math.exp(-t / 0.0009);
      left[startIdx + i] += click * gL;
      right[startIdx + i] += click * gR;
    }
  };

  // Wave 1 (22 clinks): forward jerk of the bell strap (0..50 ms, clustered around 6..35 ms)
  for (let c = 0; c < 22; c++) {
    const startSec = (rand() + rand()) * 0.5 * 0.05;
    addClink(startSec, 1.0);
  }

  // Wave 2 (12 clinks): pellet rebound inside the brass shells (48..95 ms)
  for (let c = 0; c < 12; c++) {
    const startSec = 0.048 + rand() * 0.047;
    addClink(startSec, 0.55);
  }

  // Smooth 12 ms cosine fade-out at buffer tail
  const fadeSamples = Math.min(length, Math.floor(sampleRate * 0.012));
  for (let i = 0; i < fadeSamples; i++) {
    const idx = length - fadeSamples + i;
    const fade = 0.5 * (1 + Math.cos((Math.PI * (i + 1)) / fadeSamples));
    left[idx] *= fade;
    right[idx] *= fade;
  }

  // Normalize stereo pair together to peak 0.85
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const absL = Math.abs(left[i]);
    const absR = Math.abs(right[i]);
    if (absL > peak) peak = absL;
    if (absR > peak) peak = absR;
  }
  if (peak > 0) {
    const scale = 0.85 / peak;
    for (let i = 0; i < length; i++) {
      left[i] *= scale;
      right[i] *= scale;
    }
  }

  return { left, right };
}

function getShakeVariants(ctx: AudioContext): AudioBuffer[] {
  const cached = shakeVariantsCache.get(ctx);
  if (cached) return cached;

  const variants: AudioBuffer[] = [];
  for (let v = 0; v < SHAKE_VARIANT_COUNT; v++) {
    const { left, right } = synthesizeSleighBellShake(ctx.sampleRate, v);
    const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(right);
    variants.push(buffer);
  }

  shakeVariantsCache.set(ctx, variants);
  return variants;
}

function playSynthesizedSleighBells(ctx: AudioContext, volume: number): void {
  const t0 = ctx.currentTime + 0.02;
  const nyquistSafe = Math.max(4000, ctx.sampleRate * 0.45);

  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.setValueAtTime(Math.min(3600, nyquistSafe), t0);
  highpass.Q.setValueAtTime(0.7, t0);

  const airFilter = ctx.createBiquadFilter();
  airFilter.type = 'lowpass';
  airFilter.frequency.setValueAtTime(Math.min(9000, nyquistSafe), t0);
  airFilter.frequency.exponentialRampToValueAtTime(Math.min(14500, nyquistSafe), t0 + 1.5);
  airFilter.frequency.exponentialRampToValueAtTime(Math.min(7200, nyquistSafe), t0 + 3.4);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, t0);
  masterGain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.38 * volume), t0 + 1.5);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.6);
  masterGain.connect(ctx.destination);

  highpass.connect(airFilter);
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(-0.7, t0);
    panner.pan.linearRampToValueAtTime(0, t0 + 1.6);
    panner.pan.linearRampToValueAtTime(0.7, t0 + 3.3);
    airFilter.connect(panner);
    panner.connect(masterGain);
  } else {
    airFilter.connect(masterGain);
  }

  const variants = getShakeVariants(ctx);

  for (let idx = 0; idx < SHAKE_EVENTS.length; idx++) {
    const [offset, accent] = SHAKE_EVENTS[idx];
    const start = t0 + offset;

    const source = ctx.createBufferSource();
    source.buffer = variants[idx % variants.length];
    source.playbackRate.setValueAtTime(0.96 + ((idx * 37) % 9) * 0.011, start);

    const shakeGain = ctx.createGain();
    shakeGain.gain.setValueAtTime(accent, start);

    source.connect(shakeGain);
    shakeGain.connect(highpass);
    source.start(start);
    source.stop(start + 0.27);
  }
}

/**
 * Lazily initializes and resumes the shared Web Audio context on a user gesture
 * (and pre-fetches the bundled CC0 sleigh bells MP3) so future automatic overhead
 * sleigh bells play smoothly without autoplay blocking.
 */
export function unlockSleighBellsAudio(): void {
  preloadSleighBellsAudio();
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

export interface PlaySleighBellsOptions {
  volume?: number;
  audioContext?: AudioContext;
  audioBuffer?: AudioBuffer;
  audioUrl?: string;
}

/**
 * Plays the bundled CC0 studio sleigh bells recording (`/audio/sleigh-bells.mp3`)
 * with a stereo overhead pan envelope, automatically falling back to the cached
 * procedural jingle-bell cluster synth if offline or decoding fails.
 */
export async function playSleighBells(options?: PlaySleighBellsOptions): Promise<boolean> {
  const rawVolume = options?.volume ?? 0.4;
  const volume = Number.isFinite(rawVolume) ? Math.max(0, Math.min(1, rawVolume)) : 0;
  if (volume <= 0) return false;

  const ctx = options?.audioContext ?? getOrCreateAudioContext();
  if (!ctx) return false;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
    if ((ctx.state as string) !== 'running') return false;
  } else if ((ctx.state as string) !== 'running') {
    return false;
  }

  const recordedBuffer =
    options?.audioBuffer ?? (await loadRecordedBuffer(ctx, options?.audioUrl ?? SLEIGH_BELLS_AUDIO_URL));

  if (!recordedBuffer) {
    playSynthesizedSleighBells(ctx, volume);
    return true;
  }

  const t0 = ctx.currentTime + 0.02;
  const duration = Math.max(0.5, recordedBuffer.duration);
  const peakGain = Math.max(0.001, 0.45 * volume);
  const fadeInEnd = t0 + Math.min(1.4, duration * 0.28);
  const fadeOutStart = t0 + Math.max(fadeInEnd, duration - Math.min(2.0, duration * 0.36));

  const source = ctx.createBufferSource();
  source.buffer = recordedBuffer;

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.001, t0);
  masterGain.gain.exponentialRampToValueAtTime(peakGain, fadeInEnd);
  masterGain.gain.setValueAtTime(peakGain, fadeOutStart);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  masterGain.connect(ctx.destination);

  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(-0.65, t0);
    panner.pan.linearRampToValueAtTime(0, t0 + duration * 0.5);
    panner.pan.linearRampToValueAtTime(0.65, t0 + duration * 0.95);
    source.connect(panner);
    panner.connect(masterGain);
  } else {
    source.connect(masterGain);
  }

  source.start(t0);
  source.stop(t0 + duration + 0.05);
  return true;
}
