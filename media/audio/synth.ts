/**
 * @file Writes the seeded sound effects and music bed to media/out/build/sfx/*.wav.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createLogger } from "../../lib/observe/logger";
import { chime, pad, shutter, ticks, wavBytes } from "./dsp";

const OUT = join(import.meta.dirname, "..", "out", "build", "sfx");
const logger = createLogger({ component: "synth" });

mkdirSync(OUT, { recursive: true });
const sounds = { shutter: shutter(), ticks: ticks(), chime: chime(), pad: pad() };
for (const [name, samples] of Object.entries(sounds)) writeFileSync(join(OUT, `${name}.wav`), wavBytes(samples));
logger.info({ out: OUT, sounds: Object.keys(sounds) }, "sound effects written");
