/**
 * @file Hero S4, the moment: the demo strip is photographed (shutter cue), the reading
 * is confirmed, and the real app's savings counter rolls (ticks cue). Badged throughout;
 * the safety line is on the result.
 */
import { useCurrentFrame } from "remotion";
import { DemoBadge, IllustrativeMrpNote, SafetyBar } from "../../components/Labels";
import { Reveal, Split, Title, usePhoneHeight } from "../../components/Layout";
import { CounterPhone, Flash, PhoneShot } from "../../components/Phone";
import { useProgram } from "../../components/Program";
import { StripViewfinder } from "../../components/Visuals";
import { useLayout } from "../../components/scale";
import { STEPS } from "../../lib/copy";
import { COLOR } from "../../lib/theme";
import { cueIn } from "../../lib/timing";

/** Phone stage: strip, then confirm, then the counter. */
function Visual({ shutter, ticks }: { readonly shutter: number; readonly ticks: number }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { u, wide } = useLayout();
  const phoneH = usePhoneHeight();
  if (frame < shutter + 8) return <StripViewfinder src="app/strip-02.webp" width={u(wide ? 720 : 540)} language="en" />;
  if (frame < ticks) return <PhoneShot src="app/en-confirm-02.png" height={phoneH} enterAt={shutter + 8} />;
  return <CounterPhone height={phoneH} start={ticks} />;
}

/** The three steps, the current one highlighted. */
function Steps({ active }: { readonly active: number }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: u(12) }}>
      {[STEPS.photograph, STEPS.confirm, STEPS.exact].map((s, i) => <div key={s.en} style={{ fontSize: u(40), fontWeight: 800, padding: `${String(u(8))}px ${String(u(18))}px`, borderRadius: u(12), color: i === active ? COLOR.paper : COLOR.inkSoft, background: i === active ? COLOR.teal : COLOR.mist, alignSelf: "flex-start" }}>{s.en}</div>)}
    </div>
  );
}

/** The scene. */
export function S4Moment(): React.JSX.Element {
  const frame = useCurrentFrame();
  const { timing } = useProgram();
  const shutter = cueIn(timing, "S4", "shutter") ?? 30;
  const ticks = cueIn(timing, "S4", "ticks") ?? 150;
  return (
    <>
      <Split
        row
        ratio={0.42}
        text={<>
          <Reveal at={0}><Title size={70}>DawaSaathi</Title></Reveal>
          <Reveal at={10}><Steps active={frame < shutter + 8 ? 0 : frame < ticks ? 1 : 2} /></Reveal>
          <Reveal at={0}><DemoBadge language="en" /></Reveal>
          {frame >= ticks ? <Reveal at={ticks}><IllustrativeMrpNote language="en" /></Reveal> : null}
          {frame >= ticks ? <Reveal at={ticks}><SafetyBar language="en" /></Reveal> : null}
        </>}
        visual={<Visual shutter={shutter} ticks={ticks} />}
      />
      <Flash at={shutter} />
    </>
  );
}
