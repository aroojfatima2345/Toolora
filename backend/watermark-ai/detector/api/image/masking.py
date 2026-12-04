"""Turn detection boxes into a padded mask, and the mask into regions to repair."""
from __future__ import annotations

import cv2
import numpy as np

from .. import config
from ..ml.boxes import Box


def build_mask(shape: tuple[int, int], boxes: list[Box]) -> np.ndarray:
    h, w = shape
    mask = np.zeros((h, w), np.uint8)
    for b in boxes:
        pad_frac = config.PAD_TEXT if b.label == "text" else config.PAD_LOGO
        px = max(config.PAD_MIN_PX, int(b.w * pad_frac))
        py = max(config.PAD_MIN_PX, int(b.h * pad_frac))
        cv2.rectangle(mask, (max(0, b.x1 - px), max(0, b.y1 - py)), (min(w - 1, b.x2 + px), min(h - 1, b.y2 + py)), 255, -1)
    # Small dilation closes gaps between neighbouring letters/boxes.
    k = max(3, int(round(min(h, w) * 0.004)) | 1)
    return cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))


def mask_regions(mask: np.ndarray) -> list[tuple[int, int, int, int]]:
    n, _, stats, _ = cv2.connectedComponentsWithStats((mask > 0).astype(np.uint8), 8)
    return [(int(x), int(y), int(x + bw), int(y + bh)) for x, y, bw, bh, _ in stats[1:n]]


def merge_close(regions, w, h, gap_frac=0.02):
    """Merge regions closer than ~2% of the image so one LaMa call covers them."""
    gap = int(max(w, h) * gap_frac)
    regions = [list(r) for r in regions]
    merged = True
    while merged:
        merged = False
        for i in range(len(regions)):
            for j in range(i + 1, len(regions)):
                a, b = regions[i], regions[j]
                if a[0] - gap <= b[2] and b[0] - gap <= a[2] and a[1] - gap <= b[3] and b[1] - gap <= a[3]:
                    regions[i] = [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]
                    regions.pop(j)
                    merged = True
                    break
            if merged:
                break
    return [tuple(r) for r in regions]
