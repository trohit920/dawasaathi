"""Tests for narration parsing, spoken forms and timing layout."""

import pytest
from pymedia.errors import NarrationError, TimingError
from pymedia.narration import check_parallel, parse_narration, spoken
from pymedia.timing import GAP_S, LEAD_S, TAIL_S, Window, layout, nth_line

SAMPLE = "# comment\nS1 | Hello there.\nS2@hi | नमस्ते।\n\nS2 | Bye.\n"


def test_parse_lines_and_voice() -> None:
    lines = parse_narration(SAMPLE, "en")
    assert [(x.scene, x.language) for x in lines] == [("S1", "en"), ("S2", "hi"), ("S2", "en")]


@pytest.mark.parametrize("bad", ["S1 no separator", "S1 | {{fact:x}}", " | text", ""])
def test_parse_rejects(bad: str) -> None:
    with pytest.raises(NarrationError):
        parse_narration(bad, "en")


@pytest.mark.parametrize(
    ("text", "language", "expected"),
    [
        (
            "In 2022-23, it was 43.4%.",
            "en",
            "In twenty twenty-two to twenty-three, it was forty-three point four percent.",
        ),
        (
            "21,123 Kendras, 1,152 tests, 0 wrong",
            "en",
            "twenty-one thousand one hundred and twenty-three Kendras,"
            " one thousand one hundred and fifty-two tests, zero wrong",
        ),
        ("PIN 175037: Cholthra", "en", "PIN one seven five zero three seven: Cholthra"),
        ("about 4.7 km", "en", "about four point seven kilometres"),
        ("in 2005 and 1900", "en", "in two thousand and five and nineteen hundred"),
        ("पिन 175037", "hi", "पिन एक सात पाँच शून्य तीन सात"),
        ("DawaSaathi and PMBI", "en", "Dawa Saathi and P M B I"),
        ("237,667 जाँचें, 43.4%", "hi", "दो लाख सैंतीस हज़ार छह सौ सड़सठ जाँचें, तैंतालीस दशमलव चार प्रतिशत"),
        ("वर्ष 2022-23 में", "hi", "वर्ष दो हज़ार बाईस से तेईस में"),
        ("1,152 टेस्ट, 0 ग़लत", "hi", "एक हज़ार एक सौ बावन टेस्ट, शून्य ग़लत"),
    ],
)
def test_spoken(text: str, language: str, expected: str) -> None:
    assert spoken(text, language) == expected


def test_parallel_check() -> None:
    a = parse_narration("S1 | a\nS2 | b", "en")
    with pytest.raises(NarrationError):
        check_parallel(a, parse_narration("S1 | a\nS1 | b", "hi"))


def test_layout_fills_to_ideal_and_keeps_lines_inside_scenes() -> None:
    result = layout(["A", "B"], ["A", "B", "B"], [2.0, 1.0, 1.0], {"A": 5.0}, Window(8, 10, 12))
    assert result.total == pytest.approx(10.0)
    a, b = result.scenes
    assert a.duration == pytest.approx(5.0 + (10.0 - (5.0 + LEAD_S + 2 + GAP_S + TAIL_S)) / 2)
    for line in result.lines:
        span = a if line.scene == "A" else b
        assert span.start <= line.start < line.end <= span.start + span.duration


@pytest.mark.parametrize(
    ("scenes", "durations"),
    [(["A"], [30.0]), (["B", "A"], [1.0, 1.0]), (["A"], [1.0, 2.0])],
)
def test_layout_errors(scenes: list[str], durations: list[float]) -> None:
    with pytest.raises(TimingError):
        layout(["A", "B"], scenes, durations, {}, Window(1, 5, 10))


def test_nth_line_anchors_to_scene_not_global_index() -> None:
    plan = layout(["A", "B"], ["A", "A", "B"], [1.0, 1.0, 1.0], {}, Window(1, 5, 10))
    assert nth_line(plan, "B", 0).index == 2
    with pytest.raises(TimingError):
        nth_line(plan, "B", 1)


@pytest.mark.parametrize(
    ("n", "words"),
    [
        (0, "शून्य"),
        (99, "निन्यानवे"),
        (100, "एक सौ"),
        (2022, "दो हज़ार बाईस"),
        (20149, "बीस हज़ार एक सौ उनचास"),
        (237667, "दो लाख सैंतीस हज़ार छह सौ सड़सठ"),
        (10_000_000, "एक करोड़"),
    ],
)
def test_hindi_integer_words(n: int, words: str) -> None:
    from pymedia.hindi_numbers import integer_words

    assert integer_words(n) == words


@pytest.mark.parametrize(
    ("text", "count"),
    [
        ("दवा", 2),
        ("कम", 1),
        ("स्वतंत्र", 2),
        ("दवासाथी", 4),
        ("आँख", 1),
        ("मरीज़", 2),
        ("AI", 1),
        ("एक हज़ार", 3),
    ],
)
def test_hindi_syllables(text: str, count: int) -> None:
    from pymedia.syllables import syllables

    assert syllables(text) == count
