"""Command line for the media build: python -m pymedia <step> [program ...].

Steps: tts (narration to voice.wav and timing JSON), mix (bed, sound effects, ducking,
loudness), captions (SRT files, CER and coverage), verify (acceptance checks).
"""

from __future__ import annotations

import argparse
import logging
import sys

from pymedia.config import PROGRAMS, program
from pymedia.errors import MediaError

LOGGER = logging.getLogger("pymedia")
# Captions-only LinkedIn hero: hero timing plus a 1-second end card (src/lib/timing.ts).
LINKEDIN_HERO = "linkedin-hero"
LINKEDIN_SOURCE = "hero"
LINKEDIN_END_CARD_S = 1.0


def _programs(names: list[str]) -> list[str]:
    """Selected program names (all when none given)."""
    return names or [p.name for p in PROGRAMS]


def main(argv: list[str] | None = None) -> int:
    """Run one media build step; returns a process exit code."""
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    parser = argparse.ArgumentParser(prog="pymedia")
    parser.add_argument("step", choices=["tts", "mix", "music", "captions", "verify"])
    parser.add_argument("programs", nargs="*")
    args = parser.parse_args(argv)
    try:
        if args.step == "tts":
            from pymedia.tts import build_voice  # noqa: PLC0415 (heavy import only when used)

            for name in _programs(args.programs):
                build_voice(program(name))
        elif args.step == "mix":
            from pymedia.mix import mix_program  # noqa: PLC0415

            for name in _programs(args.programs):
                mix_program(program(name))
        elif args.step == "music":
            from pymedia.mix import mix_music_only  # noqa: PLC0415

            mix_music_only(LINKEDIN_HERO, LINKEDIN_SOURCE, LINKEDIN_END_CARD_S)
        elif args.step == "captions":
            from faster_whisper import WhisperModel  # noqa: PLC0415

            from pymedia.captions import WHISPER_SIZE, build_captions, write_report  # noqa: PLC0415
            from pymedia.config import MODELS_DIR  # noqa: PLC0415

            model = WhisperModel(
                WHISPER_SIZE,
                device="cpu",
                compute_type="int8",
                download_root=str(MODELS_DIR / "whisper"),
            )
            write_report(
                [build_captions(program(name), model) for name in _programs(args.programs)]
            )
        else:
            from pymedia.verify import verify_all  # noqa: PLC0415

            return verify_all()
    except MediaError as error:
        LOGGER.error("media build failed: %s", error)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
