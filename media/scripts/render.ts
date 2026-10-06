/**
 * @file Renders frame grids (--grids) or final MP4s (--final) one composition at a time,
 * concurrency 1, system Chrome. Final videos are rendered muted, re-encoded to
 * limited-range yuv420p (BT.709) and muxed with the mixed program audio (AAC). --only <id> limits the run to one video.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { createLogger } from "../../lib/observe/logger";
import { programTiming } from "../src/lib/timing";
import { gridFrames, VIDEOS, type VideoSpec } from "../src/lib/videos";

const GRID_DIGITS = 2;

const MEDIA = join(import.meta.dirname, "..");
const OUT = join(MEDIA, "out");
const BUILD = join(OUT, "build");
const CHROME = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const GRID_COLUMNS = 4;
const GRID_TILE_WIDTH = 640;
const CRF = 20;
const logger = createLogger({ component: "render" });
/** Re-encode to limited-range (TV) yuv420p, BT.709, which social players expect. */
const LIMITED_RANGE = ["-vf", "scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
const [, , ...args] = process.argv;
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;
const common = { browserExecutable: CHROME, chromeMode: "chrome-for-testing" as const, logLevel: "error" as const };

/** Run ffmpeg quietly. */
function ffmpeg(argv: string[]): void {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...argv]);
}

/** Stills at the grid frames, tiled into out/framegrid-<id>.png. */
async function grid(serveUrl: string, video: VideoSpec): Promise<void> {
  const composition = await selectComposition({ serveUrl, id: video.id, ...common });
  const dir = join(BUILD, "grid", video.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const frames = gridFrames(programTiming(video.program), video.ends);
  for (const [i, frame] of frames.entries()) {
    await renderStill({ serveUrl, composition, frame, output: join(dir, `${String(i).padStart(GRID_DIGITS, "0")}.png`), ...common });
  }
  const columns = Math.min(GRID_COLUMNS, frames.length);
  const rows = Math.ceil(frames.length / columns);
  ffmpeg(["-i", join(dir, "%02d.png"), "-vf", `scale=${String(GRID_TILE_WIDTH)}:-2,tile=${String(columns)}x${String(rows)}:padding=8:color=white`, "-frames:v", "1", join(OUT, `framegrid-${video.id}.png`)]);
  logger.info({ video: video.id, frames }, "frame grid written");
}

/** Muted render, then mux with the program mix as AAC. */
async function final(serveUrl: string, video: VideoSpec): Promise<void> {
  const composition = await selectComposition({ serveUrl, id: video.id, ...common });
  const silent = join(BUILD, `${video.id}.video.mp4`);
  await renderMedia({ serveUrl, composition, codec: "h264", crf: CRF, pixelFormat: "yuv420p", muted: true, concurrency: 1, outputLocation: silent, ...common });
  const mix = join(BUILD, video.program, "mix.wav");
  ffmpeg(["-i", silent, "-i", mix, "-map", "0:v:0", "-map", "1:a:0", ...LIMITED_RANGE, "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", join(OUT, `${video.id}.mp4`)]);
  rmSync(silent, { force: true });
  logger.info({ video: video.id }, "video written");
}

const mode = args.includes("--final") ? "final" : "grids";
mkdirSync(BUILD, { recursive: true });
const serveUrl = await bundle({ entryPoint: join(MEDIA, "src", "index.ts"), publicDir: join(MEDIA, "public") });
for (const video of VIDEOS.filter((v) => only === undefined || v.id === only)) {
  await (mode === "final" ? final(serveUrl, video) : grid(serveUrl, video));
}
logger.info({ mode, only: only ?? "all" }, "render finished");
