/**
 * @file Scene layout and type: a text column beside (wide) or above (portrait) a visual,
 * with title, body and big-number styles.
 */
import { interpolate, useCurrentFrame } from "remotion";
import { COLOR } from "../lib/theme";
import { useLayout } from "./scale";

/** Type scale in portrait frames (narrower text column). */
const PORTRAIT_TYPE = 0.8;
/** Vertical space kept free for captions and labels in portrait (design px). */
const PORTRAIT_RESERVE = 360;

/** Phone height that fits the frame with captions below. */
export function usePhoneHeight(): number {
  const { u, wide, height } = useLayout();
  return wide ? Math.min(u(1100), height * 0.8) : height - u(PORTRAIT_RESERVE);
}

/** Text and visual side by side (wide) or stacked (portrait). */
export function Split({ text, visual, ratio = 0.5, row }: { readonly text: React.ReactNode; readonly visual: React.ReactNode; readonly ratio?: number; readonly row?: boolean }): React.JSX.Element {
  const { u, wide: isWide } = useLayout();
  const wide = row ?? isWide;
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: wide ? "row" : "column", alignItems: "center", justifyContent: "center", gap: u(48), padding: wide ? `${String(u(90))}px ${String(u(110))}px ${String(u(160))}px` : `${String(u(110))}px ${String(u(70))}px ${String(u(190))}px` }}>
      <div style={{ flex: wide ? ratio : "0 0 auto", display: "flex", flexDirection: "column", gap: u(18), width: wide ? undefined : "100%", minWidth: 0 }}>{text}</div>
      <div style={{ flex: wide ? 1 - ratio : 1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 0 }}>{visual}</div>
    </div>
  );
}

/** Fade and rise in from a scene-relative frame. */
export function Reveal({ at, children }: { readonly at: number; readonly children: React.ReactNode }): React.JSX.Element {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const t = interpolate(frame, [at, at + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <div style={{ opacity: t, transform: `translateY(${String((1 - t) * u(24))}px)` }}>{children}</div>;
}

/** Scene title. */
export function Title({ children, size = 64 }: { readonly children: React.ReactNode; readonly size?: number }): React.JSX.Element {
  const { u, wide } = useLayout();
  return <div style={{ fontSize: u(wide ? size : size * PORTRAIT_TYPE), fontWeight: 800, lineHeight: 1.15, color: COLOR.ink }}>{children}</div>;
}

/** Body text. */
export function Body({ children, size = 36, color = COLOR.inkSoft }: { readonly children: React.ReactNode; readonly size?: number; readonly color?: string }): React.JSX.Element {
  const { u, wide } = useLayout();
  return <div style={{ fontSize: u(wide ? size : size * PORTRAIT_TYPE), fontWeight: 500, lineHeight: 1.35, color }}>{children}</div>;
}

/** A large figure with its label. */
export function Figure({ value, label, color = COLOR.teal, size = 150 }: { readonly value: string; readonly label: string; readonly color?: string; readonly size?: number }): React.JSX.Element {
  const { u } = useLayout();
  return (
    <div>
      <div style={{ fontSize: u(size), fontWeight: 800, color, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{value}</div>
      <div style={{ fontSize: u(34), fontWeight: 600, color: COLOR.ink, marginTop: u(10), lineHeight: 1.3 }}>{label}</div>
    </div>
  );
}
