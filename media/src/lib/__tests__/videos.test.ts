/**
 * @file Video specs and grid frame selection.
 */
import { expect, test } from "vitest";
import type { ProgramTiming } from "../timing";
import { gridFrames, VIDEOS } from "../videos";

const T: ProgramTiming = { program: "p", language: "en", totalFrames: 100, scenes: [{ id: "A", from: 0, durationInFrames: 40 }, { id: "B", from: 40, durationInFrames: 60 }], lines: [], cues: [] };

test("grid frames are scene midpoints, with ends on request", () => {
  expect(gridFrames(T, false)).toEqual([20, 70]);
  expect(gridFrames(T, true)).toEqual([0, 20, 70, 99]);
});

test("video ids are unique and encode their size", () => {
  expect(new Set(VIDEOS.map((v) => v.id)).size).toBe(VIDEOS.length);
  for (const v of VIDEOS) expect(v.id.endsWith(`${String(v.width)}x${String(v.height)}`)).toBe(true);
});
