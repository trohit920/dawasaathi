/**
 * @file Shaped marks drawn as inline SVG: the brand blister and one mark per verdict, so
 * a verdict is never told by colour alone (tick, bar, question, empty pocket).
 */

/** Which verdict mark to draw. */
export type MarkKind = "match" | "stop" | "unsure" | "empty";

/** Pixel size of a verdict mark. */
const MARK_PX = 36;

/** Stroke paths per mark, on a 20 x 20 grid. */
const PATHS: Readonly<Record<MarkKind, string>> = {
  match: "M4 10.5l4 4L16 6",
  stop: "M5 10h10",
  unsure: "M7.5 7.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.7M10 14.6v.1",
  empty: "",
};

/** Fill and stroke per mark (stroke on the fill keeps at least 4.5:1). */
const COLOURS: Readonly<Record<MarkKind, { readonly fill: string; readonly stroke: string; readonly border: string }>> = {
  match: { fill: "var(--color-leaf)", stroke: "var(--color-paper)", border: "var(--color-leaf)" },
  stop: { fill: "var(--color-redline)", stroke: "var(--color-paper)", border: "var(--color-redline)" },
  unsure: { fill: "var(--color-turmeric)", stroke: "var(--color-ink)", border: "var(--color-turmeric)" },
  empty: { fill: "var(--color-paper)", stroke: "var(--color-ink)", border: "var(--color-foil-edge)" },
};

/** A verdict mark: a rounded pocket with a symbol. Decorative (the title carries the meaning). */
export function VerdictMark({ kind }: { readonly kind: MarkKind }): React.JSX.Element {
  const c = COLOURS[kind];
  return (
    <svg aria-hidden="true" width={MARK_PX} height={MARK_PX} viewBox="0 0 20 20" className="shrink-0">
      <rect x="1" y="1" width="18" height="18" rx="5" fill={c.fill} stroke={c.border} strokeWidth="1.5" strokeDasharray={kind === "empty" ? "3 2" : undefined} />
      {PATHS[kind] === "" ? null : <path d={PATHS[kind]} fill="none" stroke={c.stroke} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** The DawaSaathi mark: an ink blister with two foil pockets (no logos, no scheme colours). */
export function BrandMark(): React.JSX.Element {
  return (
    <span aria-hidden="true" className="inline-flex h-[22px] w-[34px] items-center justify-center gap-1 rounded-[7px] bg-ink">
      <span className="h-3 w-[9px] rounded-[4px] bg-foil" />
      <span className="h-3 w-[9px] rounded-[4px] bg-foil" />
    </span>
  );
}
