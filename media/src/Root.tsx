/**
 * @file Every composition: hero (two sizes), Hindi teaser, authority clip (English and
 * Hindi), and the short clips. Lengths come from the TTS timing files.
 */
import { Composition } from "remotion";
import { loadFonts } from "./Fonts";
import { FPS } from "./lib/theme";
import { programTiming } from "./lib/timing";
import { McpLookup } from "./clips/McpLookup";
import { NoSafeMatch } from "./clips/NoSafeMatch";
import { SavingsMoment } from "./clips/SavingsMoment";
import { AuthorityEn, AuthorityHi } from "./scenes/authority/Authority";
import { Hero } from "./scenes/hero/Hero";
import { LinkedInHero } from "./scenes/hero/LinkedInHero";
import { TeaserHi } from "./scenes/teaser/TeaserHi";
import { Tour } from "./scenes/tour/Tour";

loadFonts();

/** Size presets. */
const PORTRAIT = { width: 1080, height: 1350 };
const LANDSCAPE = { width: 1920, height: 1080 };
const VERTICAL = { width: 1080, height: 1920 };

/** Frames of a program. */
function frames(program: string): number {
  return programTiming(program).totalFrames;
}

/** All compositions. */
export function RemotionRoot(): React.JSX.Element {
  return (
    <>
      <Composition id="hero-1080x1350" component={Hero} durationInFrames={frames("hero")} fps={FPS} {...PORTRAIT} />
      <Composition id="hero-1920x1080" component={Hero} durationInFrames={frames("hero")} fps={FPS} {...LANDSCAPE} />
      <Composition id="teaser-hi-1080x1920" component={TeaserHi} durationInFrames={frames("teaser-hi")} fps={FPS} {...VERTICAL} />
      <Composition id="authority-en-1920x1080" component={AuthorityEn} durationInFrames={frames("authority-en")} fps={FPS} {...LANDSCAPE} />
      <Composition id="authority-hi-1920x1080" component={AuthorityHi} durationInFrames={frames("authority-hi")} fps={FPS} {...LANDSCAPE} />
      <Composition id="clip-savings-1080x1350" component={SavingsMoment} durationInFrames={frames("clip-savings")} fps={FPS} {...PORTRAIT} />
      <Composition id="clip-savings-1920x1080" component={SavingsMoment} durationInFrames={frames("clip-savings")} fps={FPS} {...LANDSCAPE} />
      <Composition id="clip-nosafematch-1080x1350" component={NoSafeMatch} durationInFrames={frames("clip-nosafematch")} fps={FPS} {...PORTRAIT} />
      <Composition id="clip-nosafematch-1920x1080" component={NoSafeMatch} durationInFrames={frames("clip-nosafematch")} fps={FPS} {...LANDSCAPE} />
      <Composition id="clip-mcp-1920x1080" component={McpLookup} durationInFrames={frames("clip-mcp")} fps={FPS} {...LANDSCAPE} />
      <Composition id="linkedin-hero-1080x1350" component={LinkedInHero} durationInFrames={frames("linkedin-hero")} fps={FPS} {...PORTRAIT} />
      <Composition id="tour-1080x1350" component={Tour} durationInFrames={frames("tour")} fps={FPS} {...PORTRAIT} />
      <Composition id="tour-1920x1080" component={Tour} durationInFrames={frames("tour")} fps={FPS} {...LANDSCAPE} />
    </>
  );
}
