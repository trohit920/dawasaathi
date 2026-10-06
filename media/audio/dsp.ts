/**
 * @file Seeded DSP (pure): camera shutter, counter ticks, match chime and a soft pad,
 * rendered as float samples at 48 kHz. The same seed always gives the same audio.
 */

/** Output sample rate (Hz). */
export const SAMPLE_RATE = 48_000;
/** Seed for every stochastic sound. */
export const SEED = 42;
const TWO_PI = Math.PI * 2;

/** Deterministic PRNG (mulberry32) returning values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Empty buffer of a duration in seconds. */
function buffer(seconds: number): Float32Array {
  return new Float32Array(Math.round(seconds * SAMPLE_RATE));
}

/** Camera shutter: two filtered noise clicks with fast decay (0.18 s). */
export function shutter(seed: number = SEED): Float32Array {
  const out = buffer(0.18);
  const rand = mulberry32(seed);
  let low = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / SAMPLE_RATE;
    const second = t > 0.07 ? Math.exp(-(t - 0.07) * 90) : 0;
    const env = Math.exp(-t * 110) + 0.7 * second;
    low += 0.35 * ((rand() * 2 - 1) - low);
    out[i] = 0.8 * env * low;
  }
  return out;
}

/** Counter ticks that slow down like the app's ease-out roll (count ticks over seconds). */
export function ticks(count = 18, seconds = 1.1): Float32Array {
  const out = buffer(seconds + 0.05);
  for (let k = 0; k < count; k += 1) {
    const at = seconds * (1 - Math.cbrt(1 - k / count));
    const start = Math.round(at * SAMPLE_RATE);
    for (let i = 0; i < 0.012 * SAMPLE_RATE && start + i < out.length; i += 1) {
      const t = i / SAMPLE_RATE;
      out[start + i] = (out[start + i] ?? 0) + 0.35 * Math.sin(TWO_PI * 2200 * t) * Math.exp(-t * 400);
    }
  }
  return out;
}

/** Soft two-note chime (E5 then B5), 1.6 s. */
export function chime(): Float32Array {
  const out = buffer(1.6);
  const notes: readonly [number, number][] = [[659.25, 0], [987.77, 0.09]];
  for (let i = 0; i < out.length; i += 1) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    for (const [freq, delay] of notes) {
      if (t < delay) continue;
      const u = t - delay;
      v += Math.exp(-u * 3.2) * (Math.sin(TWO_PI * freq * u) + 0.25 * Math.sin(TWO_PI * freq * 2 * u));
    }
    out[i] = 0.22 * v;
  }
  return out;
}

/** Warm pad (A minor add9, slow swell), looped by the mixer. */
export function pad(seconds = 32): Float32Array {
  const out = buffer(seconds);
  const freqs = [110, 164.81, 220, 246.94, 329.63];
  for (let i = 0; i < out.length; i += 1) {
    const t = i / SAMPLE_RATE;
    const swell = 0.6 + 0.4 * Math.sin((TWO_PI * t) / seconds);
    let v = 0;
    freqs.forEach((f, n) => { v += Math.sin(TWO_PI * f * t + n) * (1 / (n + 1.5)) * (1 + 0.15 * Math.sin(TWO_PI * (0.07 + n * 0.013) * t)); });
    out[i] = 0.12 * swell * v;
  }
  const fade = Math.round(0.5 * SAMPLE_RATE);
  for (let i = 0; i < fade; i += 1) {
    const g = i / fade;
    out[i] = (out[i] ?? 0) * g;
    out[out.length - 1 - i] = (out[out.length - 1 - i] ?? 0) * g;
  }
  return out;
}

/** 16-bit PCM mono WAV bytes. */
export function wavBytes(samples: Float32Array): Uint8Array {
  const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (offset: number, s: string): void => { for (let i = 0; i < s.length; i += 1) data.setUint8(offset + i, s.charCodeAt(i)); };
  text(0, "RIFF"); data.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE"); text(12, "fmt ");
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true); data.setUint32(24, SAMPLE_RATE, true);
  data.setUint32(28, SAMPLE_RATE * 2, true); data.setUint16(32, 2, true); data.setUint16(34, 16, true); text(36, "data");
  data.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => { data.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true); });
  return new Uint8Array(data.buffer);
}
