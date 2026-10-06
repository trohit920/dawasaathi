/**
 * @file Tour film: typed entry, My list, Kendra areas with straight-line distances,
 * community stock reports (labelled unverified) with the official feed shown as "ready
 * if PMBI agrees" only, and reporting a problem. Every phone screen is a real capture of
 * the app (public/app/en-*.png, written by scripts/capture-app.ts).
 */
import { DemoBadge, Disclaimer } from "../../components/Labels";
import { Body, Reveal, Split, Title, usePhoneHeight } from "../../components/Layout";
import { PhoneShot } from "../../components/Phone";
import { Stage } from "../../components/Stage";
import { useLayout } from "../../components/scale";
import { fact } from "../../lib/facts";
import { TOUR } from "../../lib/copy";
import { programTiming } from "../../lib/timing";
import { COLOR, fontFor } from "../../lib/theme";

/** Captures used by the tour (all English UI). */
export const TOUR_CAPTURES = ["app/en-type.png", "app/en-list.png", "app/en-kendras-area.png", "app/en-kendras-stock.png", "app/en-report.png"] as const;

/** An outlined label pill. */
function Pill({ text, tone = COLOR.ink }: { readonly text: string; readonly tone?: string }): React.JSX.Element {
  const { u } = useLayout();
  return <div style={{ display: "inline-block", alignSelf: "flex-start", padding: `${String(u(8))}px ${String(u(16))}px`, borderRadius: u(10), border: `${String(u(3))}px solid ${tone}`, color: tone, fontFamily: fontFor("en"), fontSize: u(28), fontWeight: 700 }}>{text}</div>;
}

/** K1: typed entry. */
function K1(): React.JSX.Element {
  return <Split row ratio={0.45} text={<><Reveal at={4}><Title size={68}>{TOUR.type.en}</Title></Reveal><Reveal at={30}><Body size={40} color={COLOR.ink}>{TOUR.sameGate.en}</Body></Reveal></>} visual={<PhoneShot src={TOUR_CAPTURES[0]} height={usePhoneHeight()} />} />;
}

/** K2: My list. */
function K2(): React.JSX.Element {
  return <Split row ratio={0.45} text={<><Reveal at={4}><Title size={64}>{TOUR.list.en}</Title></Reveal><Reveal at={10}><DemoBadge language="en" /></Reveal></>} visual={<PhoneShot src={TOUR_CAPTURES[1]} height={usePhoneHeight()} />} />;
}

/** K3: the area of a PIN code and straight-line distances, with the located share from facts. */
function K3(): React.JSX.Element {
  return (
    <Split row ratio={0.45} text={<>
      <Reveal at={4}><Title size={60}>{TOUR.area.en}</Title></Reveal>
      <Reveal at={24}><Pill text={TOUR.straightLine.en} /></Reveal>
      <Reveal at={150}><Body size={36} color={COLOR.ink}>{`${fact("pins_located_share")} of PIN codes located precisely (India Post directory, GODL-India).`}</Body></Reveal>
    </>} visual={<PhoneShot src={TOUR_CAPTURES[2]} height={usePhoneHeight()} />} />
  );
}

/** K4: community stock reports, labelled unverified; the official feed is not live. */
function K4(): React.JSX.Element {
  return (
    <Split row ratio={0.45} text={<>
      <Reveal at={4}><Pill text={TOUR.userReports.en} tone={COLOR.amberText} /></Reveal>
      <Reveal at={12}><DemoBadge language="en" /></Reveal>
      <Reveal at={150}><Body size={36} color={COLOR.ink}>{TOUR.officialReady.en}</Body></Reveal>
    </>} visual={<PhoneShot src={TOUR_CAPTURES[3]} height={usePhoneHeight()} />} />
  );
}

/** K5: report a problem, then the disclaimer. */
function K5(): React.JSX.Element {
  const { u } = useLayout();
  return (
    <>
      <Split row ratio={0.45} text={<><Reveal at={4}><Title size={68}>{TOUR.report.en}</Title></Reveal><Reveal at={24}><Body size={40} color={COLOR.ink}>{TOUR.noPersonal.en}</Body></Reveal></>} visual={<PhoneShot src={TOUR_CAPTURES[4]} height={usePhoneHeight()} />} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: u(40) }}><Disclaimer language="en" /></div>
    </>
  );
}

const SCENES = { K1, K2, K3, K4, K5 };

/** The tour film. */
export function Tour(): React.JSX.Element {
  return <Stage timing={programTiming("tour")} scenes={SCENES} captionLanguage="en" />;
}
