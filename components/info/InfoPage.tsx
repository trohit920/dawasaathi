/**
 * @file Layout for the plain information pages (terms, accessibility, contact, about):
 * a title, an optional status marker, then short sections in one readable column.
 */

/** One section: a heading and its paragraphs (or custom content). */
export interface InfoSection {
  readonly title: string;
  readonly body: React.ReactNode;
}

/** Props for InfoPage. */
export interface InfoPageProps {
  readonly title: string;
  readonly lede?: string;
  /** Status marker such as "PENDING OWNER SIGN-OFF", shown verbatim. */
  readonly status?: string;
  readonly sections: readonly InfoSection[];
  readonly children?: React.ReactNode;
}

/** The page body. */
export function InfoPage({ title, lede, status, sections, children }: InfoPageProps): React.JSX.Element {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-8 md:px-8">
      <h1 className="text-h2 font-extrabold">{title}</h1>
      {lede === undefined ? null : <p className="mt-2 max-w-[38em] text-lead text-ink-soft">{lede}</p>}
      {status === undefined ? null : <p className="mt-4 inline-flex rounded-full border-2 border-dashed border-ink px-3.5 py-0.5 font-semibold" lang="en" data-testid="status-marker">{status}</p>}
      <div className="mt-6 max-w-[38em] divide-y divide-foil-edge/50">
        {sections.map((s) => (
          <section key={s.title} className="py-5">
            <h2 className="text-h3 font-bold">{s.title}</h2>
            <div className="mt-2 space-y-2 text-lead">{s.body}</div>
          </section>
        ))}
      </div>
      {children}
    </article>
  );
}
