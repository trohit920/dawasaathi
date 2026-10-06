"use client";
/**
 * @file S5 controller: only a confirmed reading is matched (otherwise redirect to
 * confirm). Loads the catalogue, runs the deterministic matcher and shows exactly one
 * outcome card, always with the safety line.
 */
import { CorruptFlow } from "../common/CorruptFlow";
import { basisOf, type Reading } from "@/lib/match/reading";
import type { ParsedProduct } from "@/lib/match/types";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { matchInBackground } from "@/lib/client/matcher-client";
import { useFlow } from "@/lib/client/use-flow";
import { useT } from "@/lib/client/use-t";
import { demoIdOf, entrySourceOf, matchableReading } from "@/lib/flow/scan-state";
import type { MatchResult } from "@/lib/match/types";
import type { Messages, Translate } from "@/lib/i18n/t";
import { formatIst } from "@/lib/time/ist";
import { showsSavingPercent } from "@/lib/data/freshness";
import { DataAgeBanner, dataLine } from "../common/DataAgeBanner";
import { DemoBadge } from "../common/DemoBadge";
import { type DataAge, useDataVersion } from "../common/use-data-version";
import { SafetyLine } from "../common/SafetyLine";
import { DOSAGE_CHOICES, dosageLabel } from "../confirm/options";
import { ConfirmedSummary } from "./ConfirmedSummary";
import { ResultActions } from "./ResultActions";
import { MatchCard } from "./MatchCard";
import { outcomeKind } from "./outcome-kind";
import { CannotVerifyCard, InvalidCard, NoSafeMatchCard, NotInCatalogueCard, TypedUnknownCard } from "./OutcomeCards";
import { unrecognisedIn } from "../type/typed-unrecognised";

/** Props for ResultFlow. */
export interface ResultFlowProps {
  readonly locale: string;
  readonly tag: string;
  readonly messages: Messages;
}

/** Loaded match result with the catalogue fetch time. */
interface Loaded {
  readonly result: MatchResult;
  readonly fetchedAtUtc: string;
  /** Typed names the user kept without a suggestion, when the list did not know them (display only). */
  readonly typedUnknown: readonly string[];
}

/** Run the matcher once the reading is confirmed; redirect when it is not. */
function useResult(locale: string): { loaded: Loaded | null; demoId: string | null; failed: boolean; extraction: ReturnType<typeof matchableReading>; restart: () => void } {
  const router = useRouter();
  const { state, dispatch, ready, corrupt } = useFlow();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const extraction = matchableReading(state);
  const demoId = demoIdOf(state);
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (corrupt) {
      return;
    }
    if (extraction === null) {
      const demo = new URLSearchParams(window.location.search).get("demo");
      router.replace(`/${locale}/confirm${demo === null ? "" : `?demo=${encodeURIComponent(demo)}`}`);
      return;
    }
    if (loaded !== null) {
      return;
    }
    matchInBackground(extraction)
      .then((response) => {
        const unknownOutcome = response.result.status === "NOT_IN_CATALOGUE" || response.result.status === "INVALID_INPUT";
        const typedUnknown = entrySourceOf(state) === "typed" && unknownOutcome ? unrecognisedIn(extraction.components.map((c) => c.molecule)) : [];
        setLoaded({ result: response.result, fetchedAtUtc: response.fetchedAtUtc, typedUnknown });
        dispatch({ type: "MATCHED" });
      })
      .catch(() => { setFailed(true); });
  }, [ready, corrupt, extraction, loaded, locale, router, dispatch, state]);
  return { loaded, demoId, failed: failed || corrupt, extraction, restart: () => { dispatch({ type: "RESET" }); } };
}

/** True when a confirmed "eq. to" (base) strength matched a product listed without "eq. to". */
function usesBasisRule(reading: Reading, products: readonly ParsedProduct[]): boolean {
  return reading.components.some((c) => basisOf(c) === "base_eq") && products.some((p) => p.composition.components.some((x) => x.basis === "as_labelled"));
}

/** The outcome card for a result. */
function Outcome({ t, loaded, extraction, demo, fetchedText, confirmHref, typeHref, age, tag }: { readonly t: Translate; readonly loaded: Loaded; readonly extraction: NonNullable<ReturnType<typeof matchableReading>>; readonly demo: boolean; readonly fetchedText: string; readonly confirmHref: string; readonly typeHref: string; readonly age: DataAge | null; readonly tag: string }): React.JSX.Element | null {
  const r = loaded.result;
  if (loaded.typedUnknown.length > 0) return <TypedUnknownCard t={t} names={loaded.typedUnknown} typeHref={typeHref} />;
  switch (outcomeKind(r)) {
    case "match":
      return r.status === "MATCH" ? <MatchCard t={t} products={r.products} price={extraction.price} basisRuleUsed={usesBasisRule(extraction, r.products)} demo={demo} fetchedText={fetchedText} dataLine={dataLine(t, age, tag)} showPercent={age === null || showsSavingPercent(age.state)} /> : null;
    case "noSafeMatch":
      return r.status === "NO_SAFE_MATCH" ? <NoSafeMatchCard t={t} reason={r.reason} /> : null;
    case "notInCatalogue":
      return <NotInCatalogueCard t={t} />;
    case "cannotVerify":
      return <CannotVerifyCard t={t} />;
    case "invalid":
      return r.status === "INVALID_INPUT" ? <InvalidCard t={t} href={confirmHref} typeHref={typeHref} reason={r.reason} /> : null;
  }
}

/** Outcomes that can go on My list: exact matches, and the ones to ask the pharmacist about. */
const LISTABLE: ReadonlySet<string> = new Set(["MATCH", "NO_SAFE_MATCH", "CANNOT_VERIFY"]);

/** Report link for a result: its kind and, for a match, the drug codes. */
function reportHref(locale: string, result: MatchResult): string {
  const kind = result.status === "INVALID_INPUT" ? "MATCH" : result.status;
  const codes = result.status === "MATCH" ? result.products.map((p) => String(p.row.drugCode)).join(",") : "";
  return `/${locale}/report?kind=${kind}${codes === "" ? "" : `&codes=${codes}`}`;
}

/** Kendras link; for an exact match it carries the first generic so rows can show stock. */
function kendrasHref(locale: string, result: MatchResult | null): string {
  const first = result?.status === "MATCH" ? result.products[0] : undefined;
  return first === undefined ? `/${locale}/kendras` : `/${locale}/kendras?drug=${String(first.row.drugCode)}&name=${encodeURIComponent(first.row.genericName)}`;
}

/** Confirmed dosage form label for the summary. */
function dosageText(reading: Reading, t: Translate, locale: string): string {
  const choice = DOSAGE_CHOICES.find((c) => c.form === reading.dosage?.form && c.filmCoated === reading.dosage.filmCoated);
  return choice === undefined ? reading.dosagePrinted : dosageLabel(choice, t, locale);
}

/** The result screen. */
export function ResultFlow({ locale, tag, messages }: ResultFlowProps): React.JSX.Element {
  const t = useT(messages);
  const { loaded, demoId, failed, extraction, restart } = useResult(locale);
  const age = useDataVersion();
  if (failed) {
    return <CorruptFlow t={t} locale={locale} onRestart={restart} />;
  }
  const confirmHref = `/${locale}/confirm${demoId === null ? "" : `?demo=${demoId}`}`;
  return (
    <div className="md:grid md:grid-cols-[5fr_7fr] md:gap-10">
      {extraction === null ? <div /> : <ConfirmedSummary t={t} reading={extraction} dosage={dosageText(extraction, t, locale)} />}
      <div className="space-y-6">
        {demoId === null ? null : <DemoBadge text={t("demo.badge")} />}
        <DataAgeBanner t={t} age={age} tag={tag} />
        {loaded === null || extraction === null
          ? <div className="min-h-[36rem] rounded-sheet bg-foil p-5"><p role="status" className="text-lead">{t("result.loading")}</p></div>
          : <Outcome t={t} loaded={loaded} extraction={extraction} demo={demoId !== null} fetchedText={t("result.fetched", { date: formatIst(loaded.fetchedAtUtc, tag) })} confirmHref={confirmHref} typeHref={`/${locale}/type`} age={age} tag={tag} />}
        <SafetyLine text={t("safety.line")} />
        <ResultActions t={t} locale={locale} confirmHref={confirmHref} matched={loaded?.result.status === "MATCH"} listable={LISTABLE.has(loaded?.result.status ?? "")} item={extraction === null ? null : { reading: extraction, demoId }} reportHref={loaded === null ? null : reportHref(locale, loaded.result)} kendrasHref={kendrasHref(locale, loaded?.result ?? null)} />
      </div>
    </div>
  );
}
