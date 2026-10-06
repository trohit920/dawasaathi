/**
 * @file Builds the media fact table (pure). Facts come only from evals/results.json, the
 * catalogue build report, catalogue and Kendra index headers ("catalogue meta"), the
 * STATE.md build log and the cited-source table. Pending metrics stay pending.
 */

/** Where a fact came from. */
export type FactStatus = "measured" | "pending" | "cited" | "derived";

/** One displayable fact. */
export interface Fact {
  readonly display: string;
  readonly status: FactStatus;
  readonly source: string;
  readonly url?: string;
  readonly asOf?: string;
  /** Hindi source line, for Hindi assets. */
  readonly sourceHi?: string;
  /** Hindi date, for Hindi assets. */
  readonly asOfHi?: string;
}

/** A metric as stored in results.json. */
export interface ResultMetric {
  readonly value: number | null;
  readonly status: string;
  readonly n?: number | null;
  readonly ci95?: readonly [number, number] | null;
}

/** A cited entry. */
export interface CitedEntry {
  readonly value: string;
  readonly label: string;
  readonly source: string;
  readonly url: string;
  readonly asOf: string;
  readonly asOfHi?: string;
  readonly sourceHi?: string;
}

/** Raw inputs read by the collector. */
export interface FactInputs {
  readonly results: Readonly<Record<string, ResultMetric>>;
  readonly buildReport: { readonly fetched_at_utc: string; readonly counts: Readonly<Record<string, number>> };
  readonly catalogueMeta: { readonly fetched_at_utc: string; readonly products: number };
  readonly kendraMeta: { readonly fetched_at_utc: string; readonly count: number; readonly unverified_count: number };
  /** PIN directory build: PINs in the India Post directory and how many have a trusted point. */
  readonly pinMeta: { readonly pins: number; readonly located: number };
  readonly stateMarkdown: string;
  readonly cited: Readonly<Record<string, CitedEntry>>;
}

/** Raised when an input is missing a required field. */
export class FactInputError extends Error {
  override readonly name = "FactInputError";
}

const PERCENT = 100;
const USD_DECIMALS = 2;
const RATE_DECIMALS = 2;
const PENDING = "pending";
const IST = "Asia/Kolkata";
const RESULTS_SOURCE = "evals/results.json";
const REPORT_SOURCE = "catalogue build report (public/data/build-report.json)";
const KENDRA_SOURCE = "Kendra index header (public/data/kendras/index.json)";
const STATE_SOURCE = "build log (.dev/STATE.md)";
const PIN_SOURCE = "PIN directory build (public/data/pins/meta.json), India Post directory (GODL-India)";
/** Whole-percent display for shares read aloud. */
const WHOLE_PERCENT_DECIMALS = 0;
const PENDING_KEYS = ["real_photo_safe_match_precision", "photo_abstention_rate", "cost_per_scan_usd", "extraction_field_accuracy", "model_comparison", "user_correction_rate", "scan_latency_p95"] as const;

/** Integer with international grouping (media is read aloud by an English voice). */
export function grouped(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

/** Percentage with two decimals. */
export function percent(value: number): string {
  return `${(value * PERCENT).toFixed(RATE_DECIMALS)}%`;
}

/** Date in IST, e.g. "4 Oct 2026" (or "4 अक्टूबर 2026" for Hindi). */
export function istDate(utc: string, locale: "en-IN" | "hi-IN" = "en-IN"): string {
  return new Date(utc).toLocaleDateString(locale, { timeZone: IST, day: "numeric", month: locale === "hi-IN" ? "long" : "short", year: "numeric" });
}

/** A measured metric, or throw when it is missing or not measured. */
function measured(results: FactInputs["results"], key: string): ResultMetric & { readonly value: number } {
  const m = results[key];
  if (m?.status !== "measured" || m.value === null) throw new FactInputError(`results.json: ${key} is not measured`);
  return { ...m, value: m.value };
}

/** Rows of the STATE.md build log table: [phase, hours, cost]. */
export function buildLogRows(markdown: string): { readonly phase: string; readonly hours: number | null; readonly cost: number | null }[] {
  const start = markdown.indexOf("## Build log");
  if (start < 0) throw new FactInputError("STATE.md has no build log");
  const num = (cell: string | undefined): number | null => (cell === undefined || cell.trim() === "" || Number.isNaN(Number(cell)) ? null : Number(cell));
  return markdown.slice(start).split("\n").filter((l) => /^\| \d{4}-\d{2}-\d{2} \|/u.test(l)).map((l) => {
    const cells = l.split("|").map((c) => c.trim());
    const [, , phase = "", hours, cost] = cells;
    return { phase, hours: num(hours), cost: num(cost) };
  });
}

/** Facts from results.json. */
function resultFacts(results: FactInputs["results"]): Record<string, Fact> {
  const src = { status: "measured" as const, source: RESULTS_SOURCE };
  const ts = measured(results, "unit_tests_typescript").value;
  const py = measured(results, "unit_tests_python").value;
  const negatives = measured(results, "matcher_false_matches_negative");
  const precision = measured(results, "synthetic_safe_match_precision");
  const facts: Record<string, Fact> = {
    unit_tests_typescript: { ...src, display: grouped(ts) },
    unit_tests_python: { ...src, display: grouped(py) },
    unit_tests_total: { status: "derived", source: `${RESULTS_SOURCE} (TypeScript + Python test counts)`, display: grouped(ts + py) },
    mutation_checks: { ...src, display: grouped(negatives.n ?? 0) },
    mutation_false_matches: { ...src, display: grouped(negatives.value) },
    synthetic_precision: { ...src, display: percent(precision.value) },
    synthetic_precision_ci_low: { ...src, display: percent(precision.ci95?.[0] ?? 0) },
    synthetic_cases: { ...src, display: grouped(precision.n ?? 0) },
    synthetic_negative_false_matches: { ...src, display: grouped(measured(results, "synthetic_negative_false_matches").value) },
    matcher_latency_p95_ms: { ...src, display: `${String(measured(results, "matcher_latency_p95_ms").value)} ms` },
    catalogue_parse_coverage: { ...src, display: percent(measured(results, "catalogue_parse_coverage").value) },
  };
  for (const key of PENDING_KEYS) {
    if (results[key]?.status === "measured") throw new FactInputError(`${key} is now measured: add a display rule before using it`);
    facts[key] = { status: "pending", source: RESULTS_SOURCE, display: PENDING };
  }
  return facts;
}

/** Facts from the PIN directory build (share rounded down, so it never overstates). */
function pinFacts(meta: FactInputs["pinMeta"]): Record<string, Fact> {
  if (meta.pins <= 0 || meta.located > meta.pins) throw new FactInputError("pins/meta.json: bad pins or located count");
  const pin = { status: "measured" as const, source: PIN_SOURCE };
  const share = Math.floor((meta.located / meta.pins) * PERCENT);
  return {
    pins_total: { ...pin, display: grouped(meta.pins) },
    pins_located: { ...pin, display: grouped(meta.located) },
    pins_located_share: { status: "derived", source: `${PIN_SOURCE} (located / pins, rounded down)`, display: `${share.toFixed(WHOLE_PERCENT_DECIMALS)}%` },
  };
}

/** Facts from catalogue meta, Kendra meta and the build report. */
function dataFacts(inputs: FactInputs): Record<string, Fact> {
  const report = { status: "measured" as const, source: REPORT_SOURCE };
  const kendra = { status: "measured" as const, source: KENDRA_SOURCE };
  const count = (key: string): number => {
    const value = inputs.buildReport.counts[key];
    if (value === undefined) throw new FactInputError(`build report has no counts.${key}`);
    return value;
  };
  return {
    catalogue_rows: { ...report, display: grouped(count("rows")) },
    catalogue_medicines: { ...report, display: grouped(count("medicines")) },
    catalogue_parsed: { ...report, display: grouped(inputs.catalogueMeta.products) },
    catalogue_fetched: { ...report, display: istDate(inputs.catalogueMeta.fetched_at_utc) },
    catalogue_fetched_hi: { ...report, display: istDate(inputs.catalogueMeta.fetched_at_utc, "hi-IN") },
    kendra_verified: { ...kendra, display: grouped(inputs.kendraMeta.count) },
    kendra_unverified: { ...kendra, display: grouped(inputs.kendraMeta.unverified_count) },
    kendra_fetched: { ...kendra, display: istDate(inputs.kendraMeta.fetched_at_utc) },
    kendra_fetched_hi: { ...kendra, display: istDate(inputs.kendraMeta.fetched_at_utc, "hi-IN") },
    ...pinFacts(inputs.pinMeta),
  };
}

/**
 * Facts from the build log. Only the API cost is published: summed agent hours are not
 * wall-clock time, and the log has no times of day to compute a wall-clock span from,
 * so no time claim is made.
 */
function buildFacts(markdown: string): Record<string, Fact> {
  const cost = buildLogRows(markdown).reduce((sum, r) => sum + (r.cost ?? 0), 0);
  return { build_api_cost_usd: { status: "measured", source: `${STATE_SOURCE}, API cost of the build itself`, display: `US$${cost.toFixed(USD_DECIMALS)}` } };
}

/** The full fact table. */
export function buildFactTable(inputs: FactInputs): Record<string, Fact> {
  const cited: Record<string, Fact> = {};
  for (const [key, e] of Object.entries(inputs.cited)) {
    const base = { status: "cited" as const, source: e.source, url: e.url, asOf: e.asOf, ...(e.sourceHi === undefined ? {} : { sourceHi: e.sourceHi }), ...(e.asOfHi === undefined ? {} : { asOfHi: e.asOfHi }) };
    cited[key] = { ...base, display: e.value };
    cited[`${key}_asof`] = { ...base, display: e.asOf };
    if (e.asOfHi !== undefined) cited[`${key}_asof_hi`] = { ...base, display: e.asOfHi };
  }
  return { ...resultFacts(inputs.results), ...dataFacts(inputs), ...buildFacts(inputs.stateMarkdown), ...cited };
}
