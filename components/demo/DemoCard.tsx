"use client";
/**
 * @file S8 card: one demo strip image with the synthetic badge and a try button that
 * loads its derived reading (no API call) and opens the confirm screen.
 */
import Image from "next/image";
import { useRouter } from "next/navigation";
import { deriveExtraction } from "@/lib/demo/derive-extraction";
import { readingFromExtraction } from "@/lib/match/reading";
import { type DemoSpec, demoLabel } from "@/lib/demo/gallery";
import { useFlow } from "@/lib/client/use-flow";
import { useT } from "@/lib/client/use-t";
import type { Messages } from "@/lib/i18n/t";
import { DemoBadge } from "../common/DemoBadge";
import { BUTTON_SECONDARY } from "../common/ui";

/** Demo image pixel size (rendered by scripts/render-demo.ts). */
const DEMO_WIDTH = 1200;
const DEMO_HEIGHT = 800;

/** Props for DemoCard. */
export interface DemoCardProps {
  readonly spec: DemoSpec;
  readonly locale: string;
  readonly messages: Messages;
  readonly priority: boolean;
}

/** One demo card. */
export function DemoCard({ spec, locale, messages, priority }: DemoCardProps): React.JSX.Element {
  const t = useT(messages);
  const router = useRouter();
  const { dispatch } = useFlow();
  const tryStrip = (): void => {
    const { reading, hintFields } = readingFromExtraction(deriveExtraction(spec));
    dispatch({ type: "EXTRACTED", source: { kind: "demo", demoId: spec.id }, reading, hintFields });
    router.push(`/${locale}/confirm?demo=${spec.id}`);
  };
  return (
    <article className="grid grid-cols-1 gap-4 border-t border-foil-edge py-6 md:grid-cols-[22rem_1fr] md:gap-8">
      <Image src={`/demo/strip-${spec.id}.webp`} width={DEMO_WIDTH} height={DEMO_HEIGHT} unoptimized priority={priority} alt={`${demoLabel(spec.id)}: ${spec.components.map((c) => c.printed).join(", ")}`} className="h-auto w-full rounded-sheet border border-foil-edge" />
      <div className="flex flex-col items-start gap-2">
        <DemoBadge text={t("demo.badge")} />
        <h2 className="text-lead font-extrabold">{demoLabel(spec.id)}</h2>
        <ul className="text-lead font-semibold" lang="en">
          {spec.components.map((c) => <li key={c.printed}>{c.printed}</li>)}
        </ul>
        <p className="text-body" lang="en">{spec.dosagePrinted}</p>
        {spec.mrp === null ? <p className="rule rule-turmeric font-semibold">{t("demo.noMrp")}</p> : null}
        <button type="button" onClick={tryStrip} className={`${BUTTON_SECONDARY} mt-2 md:mt-auto md:self-start`}>{t("demo.try")}</button>
      </div>
    </article>
  );
}
