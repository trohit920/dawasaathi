/**
 * @file S1: language picker. Native names in their own script, large ruled rows
 * (a list, not a card grid), English names as a quiet second label.
 */
import Link from "next/link";
import { BrandMark } from "@/components/common/Mark";
import { CONTAINER_WIDE } from "@/components/common/ui";
import { LOCALE_INFO } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/t";

/** Picker page. */
export default function LanguagePicker(): React.JSX.Element {
  const en = getMessages("en");
  return (
    <div className={`${CONTAINER_WIDE} py-8 md:py-14`}>
      <p className="flex items-center gap-2.5 text-lead font-extrabold"><BrandMark />{en["meta.title"]}</p>
      <h1 className="mt-8 text-h2 font-extrabold md:text-h1">{en["picker.title"]}</h1>
      <p className="mt-2 text-lead text-ink-soft">{en["picker.subtitle"]}</p>
      <ul className="mt-8 grid grid-cols-1 border-t border-foil-edge md:grid-cols-3 md:gap-x-8" aria-label={en["picker.title"]}>
        {LOCALE_INFO.map((info) => (
          <li key={info.code} className="border-b border-foil-edge">
            <Link href={`/${info.code}`} lang={info.tag} hrefLang={info.tag} className="tap flex min-h-16 items-center justify-between gap-4 px-1 py-3 hover:bg-foil">
              <span className="text-h3 font-bold leading-normal">{info.nativeName}</span>
              <span className="text-meta text-ink-soft" lang="en">{info.englishName}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
