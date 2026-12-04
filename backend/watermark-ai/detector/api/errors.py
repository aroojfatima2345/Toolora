"""Errors raised by the pipelines. Their messages are safe to show to users."""


class InvalidImage(ValueError):
    """The upload is not a readable image (or is too small / too large)."""


class NoWatermarkFound(Exception):
    """Detection found nothing to remove."""


class MaskTooLarge(Exception):
    """The detected area covers too much of the picture to rebuild cleanly."""


class VideoError(Exception):
    """User-facing problem with the uploaded video."""


class Cancelled(Exception):
    """A video job was cancelled or timed out."""
