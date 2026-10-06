/**
 * @file S10: privacy, design notes on data protection (not a compliance claim), data
 * source and permission status, limits, and review statuses.
 */
import { DATA_PERMISSION_STATUS, permissionMessageKey } from "@/lib/config/permission";
import Link from "next/link";
import { LINK } from "@/components/common/ui";
import { InfoPage } from "@/components/info/InfoPage";
import { VOCAB } from "@/lib/match/vocab";
import { dataMeta } from "@/lib/server/data-meta";
import { pageContext } from "@/lib/server/page-context";
import { formatIst } from "@/lib/time/ist";

/** Group vocabulary files by their review status. */
function groupByStatus(statuses: Readonly<Record<string, string>>): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const [file, status] of Object.entries(statuses)) groups.set(status, [...(groups.get(status) ?? []), file]);
  return [...groups.entries()];
}

/** About page. */
export default async function AboutPage({ params }: { readonly params: Promise<{ locale: string }> }): Promise<React.JSX.Element> {
  const { locale, tag, t } = pageContext((await params).locale);
  const meta = dataMeta();
  const sections: [string, string][] = [
    [t("about.sugam.title"), t("about.sugam.body")],
    [t("about.status.title"), t("about.status.body")],
    [t("about.privacy.title"), t("about.privacy.body")],
    [t("about.dpdp.title"), t("about.dpdp.body")],
    [t("about.data.title"), `${t("about.data.body")} ${t(permissionMessageKey(DATA_PERMISSION_STATUS))}`],
    [t("about.limits.title"), t("about.limits.body")],
    [t("about.review.title"), t("about.review.body")],
  ];
  return (
    <InfoPage title={t("about.title")} sections={sections.map(([title, body]) => ({ title, body: <p>{body}</p> }))}>
      <div className="mt-2 max-w-[38em] space-y-4">
        <ul className="space-y-1 text-body" lang="en">
          {meta.catalogueFetchedUtc === null ? null : <li>Catalogue fetched: {formatIst(meta.catalogueFetchedUtc, "en-IN")} IST ({meta.parsedProducts ?? 0} of {meta.medicines ?? 0} medicines parsed for exact matching)</li>}
          <li>Build: {process.env.NEXT_PUBLIC_BUILD_ID ?? "local"}{meta.catalogueFetchedUtc === null ? "" : `, data snapshot of ${formatIst(meta.catalogueFetchedUtc, "en-IN")} IST`}</li>
          {groupByStatus(VOCAB.reviewStatuses).map(([status, files]) => <li key={status}>Matching vocabulary ({files.join(", ")}): {status}</li>)}
        </ul>
        <div className="flex flex-wrap gap-x-6"><Link href={`/${locale}/evals`} className={LINK}>{t("evals.title")}</Link><Link href={`/${locale}/accessibility`} className={LINK}>{t("nav.accessibility")}</Link><Link href={`/${locale}/terms`} className={LINK}>{t("nav.terms")}</Link></div>
        <p className="rule text-lead font-semibold" lang={tag}>{t("safety.line")}</p>
      </div>
    </InfoPage>
  );
}
