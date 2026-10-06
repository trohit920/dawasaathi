/**
 * @file Demo gallery invariants and derived extractions (pure).
 */
import { expect, test } from "vitest";
import { isInvalidInput, normaliseExtraction } from "../../match/normalise-extraction";
import { deriveExtraction } from "../derive-extraction";
import { DEMO_GALLERY, demoById } from "../gallery";
import { stripSvg, wrap } from "../strip-svg";

test("there are 12 strips with unique two-digit ids", () => {
  expect(DEMO_GALLERY).toHaveLength(12);
  expect(new Set(DEMO_GALLERY.map((s) => s.id)).size).toBe(12);
  expect(DEMO_GALLERY.every((s) => /^\d{2}$/u.test(s.id))).toBe(true);
});

test("exactly 3 strips print no MRP", () => {
  expect(DEMO_GALLERY.filter((s) => s.mrp === null)).toHaveLength(3);
});

test("coverage: a no-safe-match trap, a not-in-catalogue molecule, an eq.-to strip, SR, syrup per 5 ml, eye drops %", () => {
  expect(DEMO_GALLERY.some((s) => s.expected.status === "NO_SAFE_MATCH")).toBe(true);
  expect(DEMO_GALLERY.some((s) => s.expected.status === "NOT_IN_CATALOGUE")).toBe(true);
  expect(DEMO_GALLERY.some((s) => s.components.some((c) => c.eqTo !== undefined))).toBe(true);
  expect(DEMO_GALLERY.some((s) => /sustained/iu.test(s.dosagePrinted) || s.components.some((c) => c.release !== undefined))).toBe(true);
  expect(DEMO_GALLERY.some((s) => s.components.some((c) => c.perVolumeMl === "5"))).toBe(true);
  expect(DEMO_GALLERY.some((s) => s.components.some((c) => c.unit.includes("%")))).toBe(true);
  expect(DEMO_GALLERY.some((s) => s.components.length === 3)).toBe(true);
});

test.each(DEMO_GALLERY.map((s) => [s.id, s] as const))("strip %s derives a valid, matcher-ready reading", (_id, spec) => {
  const extraction = deriveExtraction(spec);
  expect(extraction.components).toHaveLength(spec.components.length);
  expect(extraction.brand_name).toContain("DEMO STRIP");
  expect(extraction.brand_name).toContain("(fictional)");
  expect(isInvalidInput(normaliseExtraction(extraction))).toBe(false);
  expect(extraction.mrp_applies_to).toBe(spec.mrp === null ? "unknown" : "pack");
});

test.each(DEMO_GALLERY.map((s) => [s.id, s] as const))("strip %s SVG prints the composition, the demo badge and the fictional maker", (_id, spec) => {
  const svg = stripSvg(spec);
  expect(svg).toContain("<svg");
  expect(svg).toContain("Illustrative demo: synthetic image");
  expect(svg).toContain("Sample Pharma (fictional)");
  const printedText = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/gu)].map((m) => m[1]).join(" ");
  for (const c of spec.components) {
    expect(printedText.replace(/\s+/gu, " ")).toContain(c.printed);
  }
  expect(svg).toContain(spec.mrp === null ? "No MRP printed" : `Rs ${spec.mrp}`);
});

test.each([
  ["short text stays on one line", "Paracetamol IP 500 mg", 1],
  ["long text wraps", "Amlodipine Besilate IP eq. to Amlodipine 5 mg", 2],
])("wrap: %s", (_label, content, lines) => {
  expect(wrap(content, 500, 34)).toHaveLength(lines);
});

test("lookup by id", () => {
  expect(demoById("07")?.components[0]?.eqTo?.value).toBe("5");
  expect(demoById("99")).toBeUndefined();
});
