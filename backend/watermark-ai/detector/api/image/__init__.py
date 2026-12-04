"""Image watermark removal: decode → detect → mask → inpaint → verify → encode."""
from .service import Result, run_detect, run_remove

__all__ = ["Result", "run_detect", "run_remove"]
