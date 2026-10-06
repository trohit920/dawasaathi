"""Tests for SRT splitting, formatting, parsing, coverage and CER."""

import pytest
from pymedia.errors import CaptionError
from pymedia.srt import MAX_CHARS, Cue, cer, chunks, coverage, format_srt, parse_srt, split_cues

LONG = (
    "The app then shows the exact Jan Aushadhi generic, its price per unit, and nearby"
    " Kendras, in English, Hindi and other Indian languages."
)


def test_chunks_fit_two_rows() -> None:
    parts = chunks(LONG)
    assert " ".join(parts) == LONG
    for part in parts:
        assert len(part) <= MAX_CHARS * 2 + 1


def test_round_trip_and_proportional_split() -> None:
    cues = split_cues(LONG, 10.0, 20.0)
    assert cues[0].start == 10.0
    assert cues[-1].end == pytest.approx(20.0)
    parsed = parse_srt(format_srt(cues))
    assert [round(c.start, 3) for c in parsed] == [round(c.start, 3) for c in cues]


@pytest.mark.parametrize(
    "bad",
    [
        "1\n00:00:01,000 --> 00:00:00,500\nx",
        "x\n00:00:01,000 --> 00:00:02,000\ny",
        "1\n0:1 --> 0:2\nz",
    ],
)
def test_parse_rejects(bad: str) -> None:
    with pytest.raises(CaptionError):
        parse_srt(bad)


def test_coverage() -> None:
    cues = [Cue(0.0, 1.0, "a"), Cue(2.0, 3.0, "b")]
    assert coverage([(0.0, 1.0), (2.0, 4.0)], cues) == pytest.approx(2.0 / 3.0)
    assert coverage([], cues) == 1.0


@pytest.mark.parametrize(
    ("ref", "hyp", "expected"),
    [
        ("Hello, world", "hello world", 0.0),
        ("abcd", "abxd", 0.25),
        ("दवा", "दवा", 0.0),
        ("", "", 0.0),
    ],
)
def test_cer(ref: str, hyp: str, expected: float) -> None:
    assert cer(ref, hyp) == pytest.approx(expected)
