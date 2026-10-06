/**
 * @file S4 desktop aside: when the reading came from a demo strip, show that strip next
 * to the composition sheet so the two can be compared line by line. The drawn strip
 * carries its own "illustrative demo" badge. Hidden on phones.
 */
import Image from "next/image";

/** Demo image pixel size (rendered by scripts/render-demo.ts). */
const DEMO_WIDTH = 1200;
const DEMO_HEIGHT = 800;

/** Props for ConfirmAside. */
export interface ConfirmAsideProps {
  readonly demoId: string | null;
}

/** The aside (renders nothing without a demo strip). */
export function ConfirmAside({ demoId }: ConfirmAsideProps): React.JSX.Element | null {
  if (demoId === null) {
    return null;
  }
  return (
    <aside className="hidden md:block">
      <div className="sticky top-6 space-y-3">
        <Image src={`/demo/strip-${demoId}.webp`} width={DEMO_WIDTH} height={DEMO_HEIGHT} unoptimized alt="" className="h-auto w-full rounded-sheet border border-foil-edge" />
      </div>
    </aside>
  );
}
