/**
 * @file Test helper rendering a parse result as a compact, readable string.
 */
import { parseCatalogueRow } from "../parse-catalogue";
import { toFractionString } from "../rational";
import type { Component, Strength } from "../types";

/** Render a strength as compact text. */
function show(strength: Strength | null): string {
  return strength === null ? "-" : `${toFractionString(strength.amount)}${strength.dim === "mass" ? "mg" : strength.dim}`;
}

/** Render a component as molecule|salt|total|perMl|release|basis. */
function showComponent(c: Component): string {
  return `${c.molecule}|${c.saltForm ?? "_"}|${show(c.strength.total)}|${show(c.strength.perMl)}|${c.release}|${c.basis}`;
}

/** Parse a name (non-surgical group) and render "FORM components :: dosage" or "NP:REASON". */
export function parseSummary(name: string, groupName = "Test Group"): string {
  const result = parseCatalogueRow({ drugCode: 1, genericName: name, groupName, unitSize: "10's", mrp: 1 });
  if (result.kind === "not_parseable") {
    return `NP:${result.reason}`;
  }
  const c = result.composition;
  return `${result.form} ${c.components.map(showComponent).join(" ; ")} :: ${c.dosageForm}${c.filmCoated ? "+film" : ""}`;
}
