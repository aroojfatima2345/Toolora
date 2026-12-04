"""Detection → mask → crop-based inpainting.

Why the old pipeline was slow
-----------------------------
The reported run (576x1024 image, 47.3 s, "1379 frames at 29.15 fps") means
something iterated 1379 times for ONE image (1379 / 29.15 = 47.3 s). A single
photo needs one detection pass and one inpainting call per watermark region.
This module:
  * loads YOLO and LaMa once at startup (not per request),
  * runs LaMa only on padded crops around detected regions, resized to at most
    INPAINT_MAX_SIDE, instead of the full image,
  * pastes back only masked pixels with a feathered edge, so the rest of the
    photo is bit-for-bit identical to the original.
"""
from __future__ import annotations

import logging
import time
from dataclasses import asdict, dataclass

import numpy as np

from .. import config
from ..errors import MaskTooLarge, NoWatermarkFound
from ..ml.boxes import Box
from ..ml.detector import Detector
from .codec import decode_image, encode_png
from .inpaint import inpaint_regions
from .masking import build_mask

log = logging.getLogger("watermark")


@dataclass
class Result:
    png: bytes
    boxes: list[Box]
    regions: int
    passes: int
    timings_ms: dict
    changed_pixels: int


def run_detect(detector: Detector, data: bytes) -> dict:
    img, _ = decode_image(data)
    t = time.perf_counter()
    boxes = detector.detect(img)
    return {
        "width": img.shape[1],
        "height": img.shape[0],
        "detections": [asdict(b) for b in boxes],
        "ms": round((time.perf_counter() - t) * 1000),
    }


def run_remove(detector: Detector, inpainter, data: bytes) -> Result:
    timings = {}
    t0 = time.perf_counter()
    img, alpha = decode_image(data)
    timings["decode"] = (time.perf_counter() - t0) * 1000

    t = time.perf_counter()
    boxes = detector.detect(img)
    timings["detect"] = (time.perf_counter() - t) * 1000
    if not boxes:
        raise NoWatermarkFound()

    t = time.perf_counter()
    mask = build_mask(img.shape[:2], boxes)
    if (mask > 0).mean() > config.MAX_MASK_FRACTION:
        raise MaskTooLarge()
    timings["mask"] = (time.perf_counter() - t) * 1000

    t = time.perf_counter()
    restored, regions = inpaint_regions(img, mask, inpainter)
    timings["inpaint"] = (time.perf_counter() - t) * 1000

    # Verify: look for watermarks again in the result (traces, or marks that
    # were hidden next to a stronger one) and repair them, up to MAX_PASSES.
    t = time.perf_counter()
    passes = 1
    while passes < config.MAX_PASSES:
        leftover = detector.detect(restored, conf=config.VERIFY_CONF)
        if not leftover:
            break
        extra = build_mask(img.shape[:2], leftover)
        if ((mask | extra) > 0).mean() > config.MAX_MASK_FRACTION:
            break
        mask |= extra
        restored, more = inpaint_regions(restored, extra, inpainter)
        boxes += leftover
        regions += more
        passes += 1
    timings["verify"] = (time.perf_counter() - t) * 1000

    changed = int(np.any(restored != img, axis=2).sum())
    if changed == 0:
        # Never return the original while claiming it was restored.
        raise RuntimeError("Inpainting produced no change")

    t = time.perf_counter()
    png = encode_png(restored, alpha)
    timings["encode"] = (time.perf_counter() - t) * 1000
    timings["total"] = (time.perf_counter() - t0) * 1000
    log.info("removed %d boxes in %d regions: %s", len(boxes), regions, {k: round(v) for k, v in timings.items()})
    return Result(png, boxes, regions, passes, {k: round(v) for k, v in timings.items()}, changed)
