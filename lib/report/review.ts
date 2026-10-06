/**
 * @file Weekly report review (pure): filter stored reports by age and render them as a
 * table (time in IST) or JSON for `npm run reports:list`. Reports carry no personal
 * data; the note was scrubbed when it was received.
 */
import { formatIst } from "../time/ist";
import { stripControls } from "./schema";
import type { StoredReport } from "./store";

const MS_PER_DAY = 86_400_000;
const RELATIVE = /^(\d{1,4})d$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/u;
const COLUMNS = ["time (IST)", "resultKind", "reason", "codes", "dataVersion", "locale", "source", "note"] as const;
const COLUMN_GAP = "  ";
const JSON_INDENT = 2;

/** Earliest receive time to include, from "7d" (days back) or "YYYY-MM-DD" (IST midnight); null when invalid. */
export function parseSince(value: string, nowMs: number): number | null {
  const relative = RELATIVE.exec(value);
  if (relative !== null) return nowMs - Number(relative[1]) * MS_PER_DAY;
  if (!DATE.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00+05:30`);
  return Number.isNaN(ms) ? null : ms;
}

/** Reports received at or after sinceMs (all when null), newest first. */
export function reportsSince(reports: readonly StoredReport[], sinceMs: number | null): StoredReport[] {
  return [...reports]
    .filter((r) => sinceMs === null || Date.parse(r.receivedAtUtc) >= sinceMs)
    .sort((a, b) => Date.parse(b.receivedAtUtc) - Date.parse(a.receivedAtUtc));
}

/** One table row for a report. */
function row(r: StoredReport): string[] {
  const codes = r.storeCode ?? (r.drugCodes.length === 0 ? "-" : r.drugCodes.join(","));
  return [formatIst(r.receivedAtUtc), r.resultKind, r.reason, codes, r.dataVersion, r.locale, r.source, r.note ?? ""].map(stripControls);
}

/** Plain-text table with a count line; "No reports." when empty. */
export function formatReportTable(reports: readonly StoredReport[]): string {
  if (reports.length === 0) return "No reports.\n";
  const rows = [COLUMNS.slice(), ...reports.map(row)];
  const widths = COLUMNS.map((_, i) => Math.max(...rows.map((r) => (r[i] ?? "").length)));
  const lines = rows.map((r) => r.map((cell, i) => (i === r.length - 1 ? cell : cell.padEnd(widths[i] ?? 0))).join(COLUMN_GAP).trimEnd());
  const wrongMedicine = reports.filter((r) => r.reason === "wrong-medicine").length;
  const noun = reports.length === 1 ? "report" : "reports";
  return `${lines.join("\n")}\n\n${String(reports.length)} ${noun}, ${String(wrongMedicine)} wrong-medicine (each one starts the incident process in docs/runbook.md).\n`;
}

/** JSON array output for scripts. */
export function formatReportJson(reports: readonly StoredReport[]): string {
  return `${JSON.stringify(reports, null, JSON_INDENT)}\n`;
}
