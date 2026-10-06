/**
 * @file Font families (self-hosted at build by next/font). Latin is Atkinson
 * Hyperlegible Next (designed for low vision; separates 1/l/I and 0/O), preloaded.
 * Indic scripts use the Noto Sans families, loaded on demand through unicode-range,
 * so a page only downloads the script it actually shows.
 */
import {
  Atkinson_Hyperlegible_Next,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
} from "next/font/google";
import localFont from "next/font/local";

/**
 * Plain digits 0-9 from Noto Sans (subset, about 2 kB per weight, OFL, see lib/fonts/OFL.txt).
 * Atkinson Hyperlegible Next has only a slashed zero (no "zero" or stylistic alternate in
 * its GSUB), so digits come from this face via unicode-range for prices, PINs and codes.
 */
const digits = localFont({
  src: [
    { path: "./fonts/noto-sans-digits-400.woff2", weight: "400" },
    { path: "./fonts/noto-sans-digits-600.woff2", weight: "600" },
    { path: "./fonts/noto-sans-digits-800.woff2", weight: "800" },
  ],
  variable: "--font-digits",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+0030-0039" }],
  adjustFontFallback: false,
});
const latin = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-latin", display: "swap", weight: "variable", adjustFontFallback: false });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-deva", display: "swap", preload: false, weight: "variable" });
const taml = Noto_Sans_Tamil({ subsets: ["tamil"], variable: "--font-taml", display: "swap", preload: false, weight: "variable" });
const beng = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-beng", display: "swap", preload: false, weight: "variable" });
const telu = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--font-telu", display: "swap", preload: false, weight: "variable" });
const knda = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-knda", display: "swap", preload: false, weight: "variable" });
const mlym = Noto_Sans_Malayalam({ subsets: ["malayalam"], variable: "--font-mlym", display: "swap", preload: false, weight: "variable" });
const gujr = Noto_Sans_Gujarati({ subsets: ["gujarati"], variable: "--font-gujr", display: "swap", preload: false, weight: "variable" });

/** Class names that define every font CSS variable used in globals.css. */
export const FONT_VARIABLES = [digits, latin, deva, taml, beng, telu, knda, mlym, gujr].map((f) => f.variable).join(" ");
