"""Domain errors for the media tooling.

Every failure in narration parsing, timing layout, audio and caption checks raises one of
these, so the media build stops with a clear message instead of a stack trace.
"""


class MediaError(Exception):
    """Base class for media build failures."""


class NarrationError(MediaError):
    """A narration file is malformed or still contains placeholders."""


class TimingError(MediaError):
    """The narration does not fit the composition's duration window."""


class AudioError(MediaError):
    """An audio step (synthesis, mixing, loudness) failed."""


class CaptionError(MediaError):
    """Caption alignment or coverage failed."""


class ConfigLookupError(MediaError):
    """An unknown program or configuration name was requested."""
