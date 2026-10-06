/**
 * @file S6 page shell: heading, count line with fetch date, and the client finder.
 */
import { CONTAINER_WIDE, PAGE_TITLE } from "@/components/common/ui";
import { KendraFinder } from "@/components/kendra/KendraFinder";
import { dataMeta } from "@/lib/server/data-meta";
import { pageContext } from "@/lib/server/page-context";
import { formatIstDate } from "@/lib/time/ist";

/** Longest generic name accepted from the address (the catalogue's longest is well under). */
const MAX_NAME = 160;

/** The medicine context from ?drug=N&name=..., or null when absent or malformed. */
function medicineFrom(q: Record<string, string | string[] | undefined>): { drugCode: number; generic: string } | null {
  const drug = typeof q.drug === "string" && /^\d{1,9}$/u.test(q.drug) ? Number(q.drug) : null;
  const name = typeof q.name === "string" ? q.name.trim().slice(0, MAX_NAME) : "";
  return drug === null || name === "" ? null : { drugCode: drug, generic: name };
}

/** Kendras page. */
export default async function KendrasPage({ params, searchParams }: { readonly params: Promise<{ locale: string }>; readonly searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<React.JSX.Element> {
  const { locale, t, tag, messages } = pageContext((await params).locale);
  const meta = dataMeta();
  const countLine = meta.kendraCount === null || meta.unverifiedKendraCount === null || meta.kendraFetchedUtc === null ? null : t("kendra.count", { n: meta.kendraCount.toLocaleString(tag), u: meta.unverifiedKendraCount.toLocaleString(tag), date: formatIstDate(meta.kendraFetchedUtc, tag) });
  return (
    <div className={`${CONTAINER_WIDE} py-8`}>
      <h1 className={`${PAGE_TITLE} mb-6`}>{t("kendra.title")}</h1>
      <KendraFinder messages={messages} locale={locale} countLine={countLine} tag={tag} medicine={medicineFrom(await searchParams)} />
    </div>
  );
}
