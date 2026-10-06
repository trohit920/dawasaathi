/**
 * @file Pure slip model shared by the single slip and the combined "My list" slip: one
 * entry per confirmed medicine (matched generic names with drug codes, and the
 * composition as confirmed), the shared text, and line wrapping for the saved image.
 */
import type { Reading, ReadingComponent } from "@/lib/match/reading";
import type { ParsedProduct } from "@/lib/match/types";
import { strengthText } from "../confirm/ComponentRow";
import { DOSAGE_CHOICES, RELEASE_LABEL } from "../confirm/options";
import { displayMolecule } from "@/lib/client/display-name";

/** One medicine on a slip. */
export interface SlipEntry {
  /** "Generic name: Drug code N" lines; empty when there is no exact match ("ask your pharmacist"). */
  readonly generics: readonly string[];
  /** Composition lines as confirmed, ending with the dosage form. */
  readonly composition: readonly string[];
}

/** Text pieces the slip needs, already translated. */
export interface SlipWords {
  readonly ask: string;
  readonly compositionLabel: string;
  readonly safety: string;
  /** Demo marker when any entry came from a demo strip, else null. */
  readonly demoMarker: string | null;
  /** "Data: Jan Aushadhi list of ..." line, when known. */
  readonly dataLine: string | null;
}

/** Release words for the slip (nothing for immediate release). */
function releaseLine(c: ReadingComponent): string {
  return RELEASE_LABEL[c.release] === "" ? "" : `, ${RELEASE_LABEL[c.release]}`;
}

/** Confirmed dosage form label (English, as on the strip). */
export function slipDosage(r: Reading): string {
  return DOSAGE_CHOICES.find((c) => c.form === r.dosage?.form && c.filmCoated === r.dosage.filmCoated)?.label ?? r.dosagePrinted;
}

/** Build one slip entry from a confirmed reading and its exact matches. */
export function slipEntry(reading: Reading, products: readonly ParsedProduct[], drugCodeText: (code: string) => string): SlipEntry {
  const composition = reading.components.map((c) => `${displayMolecule(c.molecule)}${c.saltForm === null ? "" : ` ${c.saltForm}`} ${strengthText(c)}${c.eqTo === null ? "" : ` (= ${displayMolecule(c.eqTo.molecule)} ${c.eqTo.value} ${c.eqTo.unit})`}${releaseLine(c)}`);
  return { generics: products.map((p) => `${p.row.genericName}: ${drugCodeText(String(p.row.drugCode))}`), composition: [...composition, slipDosage(reading)] };
}

/** The text shared on WhatsApp and read aloud (one block per medicine). */
export function slipShareText(entries: readonly SlipEntry[], words: SlipWords): string {
  const blocks = entries.map((e) => [...e.generics, `${words.compositionLabel}: ${e.composition.join("; ")}`].join("\n"));
  return [...(words.demoMarker === null ? [] : [`[${words.demoMarker}]`]), words.ask, ...blocks, ...(words.dataLine === null ? [] : [words.dataLine]), words.safety].join("\n");
}

/** Greedy word wrap for the saved image; measure returns the drawn width of a string. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/u).filter((w) => w !== "")) {
    const next = line === "" ? word : `${line} ${word}`;
    if (measure(next) <= maxWidth || line === "") {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  return line === "" ? lines : [...lines, line];
}
