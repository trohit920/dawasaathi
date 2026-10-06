"""Timing layout (pure): place narration lines in scenes and fit a duration window.

Each scene gets a lead-in, its lines with gaps, and a tail, and at least its visual
minimum. Extra time up to the ideal length is spread evenly over scene tails. If the
natural length exceeds the window, TimingError tells the caller to speak faster.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Final

from pymedia.errors import TimingError

LEAD_S: Final = 0.5
GAP_S: Final = 0.35
TAIL_S: Final = 0.6


@dataclass(frozen=True)
class Window:
    """Allowed duration window in seconds."""

    minimum: float
    ideal: float
    maximum: float


@dataclass(frozen=True)
class PlacedLine:
    """A line with its absolute start and end in seconds."""

    scene: str
    index: int
    start: float
    end: float


@dataclass(frozen=True)
class SceneSpan:
    """A scene with absolute start and duration in seconds."""

    scene: str
    start: float
    duration: float


@dataclass(frozen=True)
class Layout:
    """Scenes and lines on the timeline."""

    scenes: list[SceneSpan]
    lines: list[PlacedLine]
    total: float


def _natural(durations: list[float], minimum: float) -> float:
    """Natural scene duration for its line durations."""
    speech = sum(durations) + GAP_S * max(0, len(durations) - 1)
    return max(minimum, LEAD_S + speech + TAIL_S)


def layout(
    scene_order: list[str],
    line_scenes: list[str],
    durations: list[float],
    minimums: dict[str, float],
    window: Window,
) -> Layout:
    """Lay out lines (given in narration order) into scenes within the window."""
    if len(line_scenes) != len(durations):
        msg = "one duration per line is required"
        raise TimingError(msg)
    if set(line_scenes) - set(scene_order):
        msg = f"lines use unknown scenes: {sorted(set(line_scenes) - set(scene_order))}"
        raise TimingError(msg)
    order = [scene_order.index(s) for s in line_scenes]
    if order != sorted(order):
        msg = "lines must follow the scene order"
        raise TimingError(msg)
    pairs = list(zip(line_scenes, durations, strict=True))
    per_scene = {s: [d for ls, d in pairs if ls == s] for s in scene_order}
    natural = {s: _natural(per_scene[s], minimums.get(s, 0.0)) for s in scene_order}
    total = sum(natural.values())
    if total > window.maximum:
        msg = f"narration needs {total:.2f} s, above the {window.maximum:.2f} s maximum"
        raise TimingError(msg)
    extra = max(0.0, window.ideal - total) / len(scene_order)
    scenes: list[SceneSpan] = []
    lines: list[PlacedLine] = []
    clock = 0.0
    index = 0
    for scene in scene_order:
        cursor = clock + LEAD_S
        for duration in per_scene[scene]:
            lines.append(PlacedLine(scene=scene, index=index, start=cursor, end=cursor + duration))
            cursor += duration + GAP_S
            index += 1
        span = natural[scene] + extra
        scenes.append(SceneSpan(scene=scene, start=clock, duration=span))
        clock += span
    lines.sort(key=lambda line: line.index)
    return Layout(scenes=scenes, lines=lines, total=clock)


def nth_line(plan: Layout, scene: str, nth: int) -> PlacedLine:
    """The n-th placed line of a scene; raises TimingError when it does not exist."""
    lines = [p for p in plan.lines if p.scene == scene]
    if nth >= len(lines):
        msg = f"cue anchored to line {nth} of scene {scene}, which has {len(lines)} lines"
        raise TimingError(msg)
    return lines[nth]
