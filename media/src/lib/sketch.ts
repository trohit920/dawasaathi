/**
 * @file Hand-drawn shapes (pure): roughjs paths with a fixed seed per shape, so every
 * render draws the same wobble. Returns SVG path data only.
 */
import rough from "roughjs";
import type { Options } from "roughjs/bin/core";

const generator = rough.generator();
const BASE: Options = { roughness: 1.3, bowing: 1.1, strokeWidth: 3, stroke: "#1f2a2e" };

/** SVG path data of a drawable. */
function paths(drawable: ReturnType<typeof generator.rectangle>): string[] {
  return generator.toPaths(drawable).map((p) => p.d);
}

/** A sketched rectangle. */
export function sketchRect(x: number, y: number, w: number, h: number, seed: number, options: Options = {}): string[] {
  return paths(generator.rectangle(x, y, w, h, { ...BASE, ...options, seed }));
}

/** A sketched line. */
export function sketchLine(x1: number, y1: number, x2: number, y2: number, seed: number, options: Options = {}): string[] {
  return paths(generator.line(x1, y1, x2, y2, { ...BASE, ...options, seed }));
}

/** A sketched circle. */
export function sketchCircle(x: number, y: number, d: number, seed: number, options: Options = {}): string[] {
  return paths(generator.circle(x, y, d, { ...BASE, ...options, seed }));
}

/** A sketched polyline. */
export function sketchPolyline(points: readonly [number, number][], seed: number, options: Options = {}): string[] {
  return paths(generator.linearPath(points.map(([a, b]) => [a, b]), { ...BASE, ...options, seed }));
}
