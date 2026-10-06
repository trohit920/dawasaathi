/**
 * @file Hero S1, cold open: a sketched table with a stack of strips; "Every month, the
 * same strips. The same bill."
 */
import { Reveal, Split, Title } from "../../components/Layout";
import { DrawOn } from "../../components/Sketch";
import { useLayout } from "../../components/scale";
import { sketchCircle, sketchLine, sketchRect } from "../../lib/sketch";
import { COLOR } from "../../lib/theme";

/** Three stacked blister strips on a table line. */
function StripStack({ size }: { readonly size: number }): React.JSX.Element {
  const w = size;
  const h = size * 0.7;
  const strips = [0, 1, 2].flatMap((k) => {
    const y = h * 0.62 - k * h * 0.14;
    const x = w * 0.18 + k * w * 0.04;
    const body = sketchRect(x, y, w * 0.6, h * 0.12, 11 + k, { fill: k === 2 ? COLOR.tealTint : COLOR.mist, fillStyle: "solid" });
    const pills = [0, 1, 2, 3, 4].flatMap((p) => sketchCircle(x + w * (0.08 + p * 0.11), y + h * 0.06, h * 0.07, 30 + k * 10 + p));
    return [...body, ...pills];
  });
  return (
    <svg width={w} height={h}>
      <DrawOn paths={sketchLine(w * 0.04, h * 0.78, w * 0.96, h * 0.78, 3, { strokeWidth: 4 })} from={0} to={14} />
      <DrawOn paths={strips} from={8} to={60} width={2.5} />
    </svg>
  );
}

/** The scene. */
export function S1Table(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <Split
      text={<><Reveal at={6}><Title size={84}>Every month, the same strips.</Title></Reveal><Reveal at={40}><Title size={84}>The same bill.</Title></Reveal></>}
      visual={<StripStack size={u(760)} />}
    />
  );
}
