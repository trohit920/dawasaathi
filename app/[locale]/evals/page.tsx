/**
 * @file S9: how we test. Renders evals/results.json; every metric that needs real
 * photos or the API is shown as Pending until it is measured.
 */
import { CONTAINER_WIDE, LEDE, PAGE_TITLE } from "@/components/common/ui";
import { evalMetrics, type Metric } from "@/lib/server/data-meta";
import { pageContext } from "@/lib/server/page-context";
import { formatCount, formatInterval, formatMetricValue } from "@/lib/evals/format";
import type { Translate } from "@/lib/i18n/t";

/** Real-photo and API metrics that are pending until measured (WP5 writes them). */
const PENDING_KEYS = ["extraction_field_accuracy", "real_photo_safe_match_precision", "photo_abstention_rate", "user_correction_rate", "scan_latency_p95", "cost_per_scan_usd"];

/** One metric row. */
function MetricRow({ m, t }: { readonly m: Metric; readonly t: Translate }): React.JSX.Element {
  const measured = m.status === "measured";
  const invariant = m.status === "structural_invariant";
  const chip = measured ? t("evals.measured") : invariant ? t("evals.invariant") : t("evals.pending");
  const chipClass = measured ? "border-leaf text-leaf-deep" : invariant ? "border-foil-edge text-ink" : "border-turmeric bg-turmeric-tint text-ink";
  return (
    <li className="border-t border-foil-edge py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold break-all" lang="en">{m.key}</h2>
        <span className={`inline-flex min-h-8 items-center rounded-full border-2 px-3 text-meta font-semibold ${chipClass}`} data-testid={measured ? "chip-measured" : invariant ? "chip-invariant" : "chip-pending"}>{chip}</span>
      </div>
      {m.value === null ? null : <p className="mt-1 text-h2 font-extrabold">{formatMetricValue(m.key, m.value)}</p>}
      {m.ci95 === null ? null : <p className="text-ink-soft" lang="en">{t("evals.ci", { ci: formatInterval(m.key, m.ci95) })}</p>}
      {m.n === null ? null : <p className="text-ink-soft">{t("evals.n", { n: formatCount(m.n) })}</p>}
      {m.dataset === "" ? null : <p className="text-meta text-ink-soft" lang="en">{m.dataset}</p>}
      {m.method === "" ? null : <p className="text-meta text-ink-soft" lang="en">{m.method}</p>}
    </li>
  );
}

/** Evals page. */
export default async function EvalsPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { t } = pageContext((await params).locale);
  const metrics = evalMetrics();
  const known = new Set(metrics.map((m) => m.key));
  const pending: Metric[] = PENDING_KEYS.filter((k) => !known.has(k)).map((key) => ({ key, status: "pending", value: null, n: null, method: "", dataset: "", ci95: null }));
  return (
    <div className={`${CONTAINER_WIDE} py-8`}>
      <h1 className={PAGE_TITLE}>{t("evals.title")}</h1>
      <p className={LEDE}>{t("evals.lede")}</p>
      <p className="rule rule-turmeric mt-4 font-semibold">{t("evals.structured")}</p>
      <ul className="mt-6 border-b border-foil-edge md:grid md:grid-cols-2 md:gap-x-10">{[...metrics, ...pending].map((m) => <MetricRow key={m.key} m={m} t={t} />)}</ul>
    </div>
  );
}
