/**
 * @file Loads the bundled Noto fonts (OFL, public/fonts) before any frame renders.
 */
import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";
import { FONT } from "./lib/theme";

/** Start loading both families (Remotion waits for them through delayRender). */
export function loadFonts(): void {
  void loadFont({ family: FONT.latin, url: staticFile("fonts/NotoSans.ttf"), weight: "100 900" });
  void loadFont({ family: FONT.devanagari, url: staticFile("fonts/NotoSansDevanagari.ttf"), weight: "100 900" });
}
