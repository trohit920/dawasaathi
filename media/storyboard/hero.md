# Hero film storyboard (hero-1080x1350, hero-1920x1080)

Narration: `narration/hero-en.tmpl.txt` (English master, voiced) and
`narration/hero-hi.tmpl.txt` (Hindi subtitles, PENDING NATIVE REVIEW). Scene lengths come
from the TTS step (`src/generated/timing/hero.json`); the window is 60 to 75 seconds.
Every figure comes from `src/lib/facts.ts`; cited figures carry their source on screen.

| Scene | Visual | On-screen requirements |
| --- | --- | --- |
| S1 Table | Sketched table line with a stack of strips drawing on (seeded roughjs) | Illustration only, no figures |
| S2 Problem | Cited out-of-pocket bars (2013-14 vs 2022-23) and the medicines line | Source lines: NHA 2022-23 via Dataful; Prinja et al. 2022 |
| S3 Map | Kendra dots from our fetched list (no outline), cited Kendra count, cited price gap | Sources: Indian Pharma Post; our count with fetch date |
| S4 Moment | Narration also names typing the medicine (shown in the tour film). Demo strip in a viewfinder, shutter flash, real confirm screen, real counter roll (45 captured frames) | "Illustrative demo: synthetic image"; safety line on the result |
| S5 Safety | Real NO_SAFE_MATCH result for the trap strip (demo 08) | Badge; safety line |
| S6 Proof | Tiles from results.json: tests, wrong matches in synthetic checks, pending chips | Source: evals/results.json, structured inputs, not photos |
| S7 Close | Real slip (demo marker), Hindi read-aloud line in the placeholder voice, "My list" line, end card | Badge; "Not deployed yet: awaiting data permission"; disclaimer |

Changes from the playbook: S2 shows the cited (falling) share instead of an uncited
"rising rupee line"; S6 shows synthetic, structured results and pending chips instead of
real-photo precision; S7 does not show a live link (none exists yet).
