# DawaSaathi media

Films, clips, captions, graphics and social copy, all made in code from the real app and
measured facts.

**PLACEHOLDER NARRATION: open-source TTS (Piper), to be replaced by the owner's voice.**
Every video carries a small "Placeholder voice" corner label. English uses Piper
`en_GB-alba-medium` (there is no `en_IN` Piper voice); Hindi uses `hi_IN-pratham-medium`
(set `MEDIA_HI_VOICE=hi_IN-priyamvada-medium` to compare; the tester picks by listening).
Hindi narration, subtitles and on-screen text are PENDING NATIVE REVIEW.

## Build

```bash
NEXT_DIST_DIR=.next-media npm run build    # clean media build (prebuild removes its cache)
NEXT_DIST_DIR=.next-media npm run media    # serves it on localhost:3500 with LOCAL_DEMO=1 (stock reports in memory)
```

Steps (`scripts/media-all.ts`): facts, Kendra dots, template filling, app capture
(Playwright, 390 px at DPR 3, counter frames via a fake clock), MCP transcript, TTS
(`pymedia tts`), seeded sound effects (`audio/synth.ts`), mix with ducking and two-pass
loudnorm (`pymedia mix`), captions with faster-whisper word timestamps (`pymedia
captions`), frame grids, final renders (Remotion, system Chrome, concurrency 1, muted, then
muxed with AAC audio), graphics, social copy checks and acceptance checks (`pymedia
verify`).

## Honest numbers

- `src/lib/facts.ts` is the only source of figures in frames. It reads
  `src/generated/facts.json`, written by `scripts/collect-facts.ts` from: `evals/results.json`,
  the catalogue build report, the catalogue and Kendra index headers, the build log in
  `.dev/STATE.md`, and the cited-source table `src/lib/cited-sources.json`. An unknown key
  is a compile error.
- Templates (`narration/*.tmpl.txt`, `graphics/**/*.tmpl.html`, `social/templates/**`)
  use fact placeholders; `scripts/fill-facts.ts` fails the build on any unresolved one.
- Pending metrics render as "pending". Social posts that need a pending metric, a live
  link or an npm release carry `STATUS: BLOCKED (reason)`.
- App captures show prices computed by the app from the catalogue snapshot, with the fetch
  date; demo strips are synthetic and badged "Illustrative demo: synthetic image".

## Outputs (`media/out`, gitignored)

Videos: `hero-1080x1350.mp4`, `hero-1920x1080.mp4`, `teaser-hi-1080x1920.mp4`,
`authority-en-1920x1080.mp4`, `authority-hi-1920x1080.mp4`, `clip-savings-*.mp4`,
`clip-nosafematch-*.mp4`, `clip-mcp-1920x1080.mp4`, `tour-1080x1350.mp4`, `tour-1920x1080.mp4` (typed entry, My list, Kendra areas, user stock reports, report a problem). Captions: `hero.en.srt`,
`hero.hi.srt`, `teaser-hi.hi.srt`, `teaser-hi.en.srt`, `authority-en.en.srt`,
`authority-hi.hi.srt`, `tour.en.srt`, `tour.hi.srt` (plus clip SRTs). Graphics: `carousel.pdf`, `og-1200x630.png`,
`scorecard-1200x1350.png`. Checks: `framegrid-*.png`, `captions-report.json`,
`verify-report.json`.

## Licences

Noto Sans and Noto Sans Devanagari: SIL Open Font License (`public/fonts/OFL.txt`).
Piper voices: see their model cards on Hugging Face (rhasspy/piper-voices); models are
downloaded to `models/` and not committed.

No government logos, emblems, scheme marks or real brand names are used anywhere. Social
posts on LinkedIn put the link in the first comment.
