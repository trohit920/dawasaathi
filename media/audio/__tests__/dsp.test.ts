/**
 * @file DSP determinism and WAV header.
 */
import { expect, test } from "vitest";
import { chime, mulberry32, pad, SAMPLE_RATE, shutter, ticks, wavBytes } from "../dsp";

test("seeded sounds are deterministic and bounded", () => {
  expect(shutter()).toEqual(shutter());
  expect(mulberry32(42)()).toBe(mulberry32(42)());
  for (const s of [shutter(), ticks(), chime(), pad(4)]) {
    expect(s.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThanOrEqual(1);
  }
});

test("wav header describes 48 kHz mono 16-bit", () => {
  const bytes = wavBytes(new Float32Array(10));
  const view = new DataView(bytes.buffer);
  expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("RIFF");
  expect(view.getUint32(24, true)).toBe(SAMPLE_RATE);
  expect(view.getUint16(22, true)).toBe(1);
  expect(bytes.length).toBe(64);
});
