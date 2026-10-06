/**
 * @file Coverage gate: every matcher field (exhaustive over the types, see fields.ts) is
 * shown on S4, and editing each of its controls changes the confirmed composition or
 * blocks confirmation. Controls are driven in jsdom like a user would.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BLANK_READING_COMPONENT, editComponent, type Reading, type ReadingComponent, readingFromExtraction, readingProblems, readingToComposition } from "@/lib/match/reading";
import { comp, strip } from "@/lib/match/__tests__/helpers";
import type { Translate } from "@/lib/i18n/t";
import { ComponentEditor } from "../ComponentEditor";
import { ComponentRow } from "../ComponentRow";
import { ConfirmActions } from "../ConfirmActions";
import { type FieldControls, S4_FIELDS } from "../fields";
import { DosageField, PriceFields } from "../ReadingFields";
import { DOSAGE_CHOICES, dosageLabel } from "../options";
import { LOCALES } from "@/lib/i18n/config";
import { getMessages, translator } from "@/lib/i18n/t";

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const t = ((key: string) => key) as unknown as Translate;
const noop = (): void => undefined;
const PLAIN = readingFromExtraction(strip([comp("Amlodipine", "Besilate", "5", "mg")])).reading;
/** A reading using every display path (eq.-to and a per-volume basis). */
const SHOW_ALL = readingFromExtraction(strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"], perValue: "5" })], "Oral Suspension")).reading;
const WITH_EQ = readingFromExtraction(strip([comp("Amlodipine", "Besilate", "6.94", "mg", { eqTo: ["Amlodipine", "5", "mg"] })])).reading;
/** New values typed into text inputs. */
const TYPED: Readonly<Record<string, string>> = { molecule: "Paracetamol", salt: "Maleate", value: "7", per: "5", "eq-value": "10", "eq-molecule": "Elemental Amlodipine" };
/** Values chosen in selects. */
const CHOSEN: Readonly<Record<string, string>> = { unit: "g", "eq-unit": "g", release: "SR", dosage: "tablet|true" };

/** First component of a fixture (fixtures always have one). */
function first(r: Reading): ReadingComponent {
  const [c] = r.components;
  if (c === undefined) throw new TypeError("fixture has no component");
  return c;
}

/** JSON of the matcher query (bigint-safe), or the reason it is blocked. */
function outcome(r: Reading): string {
  const c = readingToComposition(r);
  return JSON.stringify(c, (_k, v: unknown) => (typeof v === "bigint" ? String(v) : v));
}

/** Render a piece of S4 into a jsdom container. */
function mount(node: React.ReactNode): { container: HTMLElement; unmount: () => void } {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => { root.render(node); });
  return { container, unmount: () => { act(() => { root.unmount(); }); container.remove(); } };
}

/** Act on one control like a user: type, choose or click. */
function operate(container: HTMLElement, marker: string): void {
  const el = container.querySelector<HTMLElement>(`[data-field="${marker}"]`);
  if (el === null) throw new TypeError(`no control ${marker}`);
  act(() => {
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
      const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLSelectElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, TYPED[marker] ?? CHOSEN[marker] ?? "");
      el.dispatchEvent(new Event(el instanceof HTMLInputElement ? "input" : "change", { bubbles: true }));
    } else {
      el.click();
    }
  });
}

/** Reading after editing one marker on the right fixture. */
function edited(marker: string): { before: Reading; after: Reading } {
  if (marker === "add-component") {
    let after = PLAIN;
    const m = mount(<ConfirmActions t={t} onConfirm={noop} onAdd={() => { after = { ...PLAIN, components: [...PLAIN.components, BLANK_READING_COMPONENT] }; }} wrong={false} onWrong={noop} canConfirm />);
    m.container.querySelector<HTMLElement>('[data-field="add-component"]')?.click();
    m.unmount();
    return { before: PLAIN, after };
  }
  if (marker === "remove-component") {
    const two = { ...PLAIN, components: [...PLAIN.components, first(WITH_EQ)] };
    let after = two;
    const m = mount(<ComponentEditor index={1} component={first(WITH_EQ)} t={t} onChange={noop} onDone={noop} onRemove={() => { after = { ...two, components: two.components.filter((_c, j) => j !== 1) }; }} />);
    operate(m.container, marker);
    m.unmount();
    return { before: two, after };
  }
  if (marker === "dosage") {
    let after = PLAIN;
    const m = mount(<DosageField reading={PLAIN} t={t} onChange={(next) => { after = next; }} flagged={() => false} />);
    operate(m.container, marker);
    m.unmount();
    return { before: PLAIN, after };
  }
  const before = marker.startsWith("eq-") && marker !== "eq-add" ? WITH_EQ : PLAIN;
  let after = before;
  const c = first(before);
  const m = mount(<ComponentEditor index={0} component={c} t={t} onChange={(patch) => { after = editComponent(before, 0, patch); }} onDone={noop} onRemove={noop} />);
  operate(m.container, marker);
  m.unmount();
  return { before, after };
}

const FIELDS = Object.entries(S4_FIELDS) as [string, FieldControls][];

test.each(FIELDS)("field %s is shown on S4", (_field, controls) => {
  const c = first(SHOW_ALL);
  const html = renderToStaticMarkup(
    <ul data-field="component-list">
      <ComponentRow index={0} component={c} t={t} flagged={false} onEdit={noop} />
      <DosageField reading={SHOW_ALL} t={t} onChange={noop} flagged={() => false} />
    </ul>,
  );
  for (const marker of controls.show) expect(html).toContain(`data-field="${marker}"`);
});

test.each(FIELDS.flatMap(([field, controls]) => controls.edit.map((marker) => [field, marker] as const)))("editing %s through [%s] changes the confirmed composition or blocks it", (_field, marker) => {
  const { before, after } = edited(marker);
  const changed = outcome(after) !== outcome(before);
  const blocked = readingProblems(after).length > readingProblems(before).length;
  expect(changed || blocked).toBe(true);
});

test("the strip price fields used for the saving are on S4", () => {
  const html = renderToStaticMarkup(<PriceFields reading={PLAIN} t={t} onChange={noop} flagged={() => false} />);
  for (const marker of ["price-mrp", "price-applies", "price-count"]) expect(html).toContain(`data-field="${marker}"`);
});

test.each(LOCALES)("F-m1: no two dosage-form options share a label in %s, and every non-English option carries its English term", (locale) => {
  const tl = translator(getMessages(locale));
  const labels = DOSAGE_CHOICES.map((c) => dosageLabel(c, tl, locale));
  expect(new Set(labels).size).toBe(labels.length);
  const locals = DOSAGE_CHOICES.map((c) => tl(c.messageKey));
  expect(new Set(locals).size).toBe(locals.length);
  if (locale !== "en") for (const [i, c] of DOSAGE_CHOICES.entries()) expect(labels[i]).toBe(`${tl(c.messageKey)} (${c.label})`);
});
