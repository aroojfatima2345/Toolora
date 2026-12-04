"""Detection boxes and box helpers (non-max suppression, image tiling)."""
from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np

from .. import config


@dataclass
class Box:
    x1: int
    y1: int
    x2: int
    y2: int
    cls: int
    label: str
    conf: float

    @property
    def w(self) -> int:
        return self.x2 - self.x1

    @property
    def h(self) -> int:
        return self.y2 - self.y1


def nms(boxes: list[Box], iou: float) -> list[Box]:
    if not boxes:
        return []
    rects = [[b.x1, b.y1, b.w, b.h] for b in boxes]
    scores = [b.conf for b in boxes]
    keep = cv2.dnn.NMSBoxes(rects, scores, 0.0, iou)
    keep = np.array(keep).flatten().tolist() if len(keep) else []
    return [boxes[i] for i in keep]


def tiles(w: int, h: int) -> list[tuple[int, int, int, int]]:
    size = config.TILE_SIZE
    step = int(size * (1 - config.TILE_OVERLAP))
    xs = list(range(0, max(1, w - size), step)) + [max(0, w - size)]
    ys = list(range(0, max(1, h - size), step)) + [max(0, h - size)]
    return sorted({(x, y, min(w, x + size), min(h, y + size)) for x in xs for y in ys})
