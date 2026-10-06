/**
 * @file S3 framing guide: ink corner marks on a strip-shaped (3:2) frame and a one-line
 * hint on how to photograph.
 */

/** Props for FramingGuide. */
export interface FramingGuideProps {
  readonly hint: string;
  readonly children?: React.ReactNode;
}

/** Corner marks of the frame, as SVG paths on a 300 x 200 grid. */
const CORNERS = "M20 56V20h36M244 20h36v36M20 144v36h36M244 180h36v-36";

/** The framing guide (wraps the live camera view when present). */
export function FramingGuide({ hint, children }: FramingGuideProps): React.JSX.Element {
  return (
    <figure className="space-y-2">
      <div className="relative flex aspect-[3/2] items-center justify-center overflow-hidden rounded-sheet bg-foil">
        {children}
        <svg aria-hidden="true" viewBox="0 0 300 200" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
          <path d={CORNERS} fill="none" stroke="var(--color-ink)" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <figcaption className="text-body text-ink">{hint}</figcaption>
    </figure>
  );
}
