"""Build the repair mask for one frame from all regions active at that frame."""
from __future__ import annotations

import cv2
import numpy as np

from .. import config
from .regions import Region


def mask_for_frame(i: int, regions: list[Region], w: int, h: int) -> np.ndarray | None:
    boxes = []
    for r in regions:
        b = r.box_at(i)
        if b:
            x1, y1, x2, y2 = max(0, b[0]), max(0, b[1]), min(w, b[2]), min(h, b[3])
            if x2 > x1 and y2 > y1:
                boxes.append((x1, y1, x2, y2, r.label))
    if not boxes:
        return None
    mask = np.zeros((h, w), np.uint8)
    for x1, y1, x2, y2, label in boxes:
        frac = config.PAD_TEXT if label == "text" else config.PAD_LOGO
        px = max(config.PAD_MIN_PX, int((x2 - x1) * frac))
        py = max(config.PAD_MIN_PX, int((y2 - y1) * frac))
        cv2.rectangle(mask, (max(0, x1 - px), max(0, y1 - py)), (min(w - 1, x2 + px), min(h - 1, y2 + py)), 255, -1)
    return mask
