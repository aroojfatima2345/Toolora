"""YOLO watermark detector: full image, mirrored copy and tiles for large images."""
from __future__ import annotations

import numpy as np

from .. import config
from .boxes import Box, nms, tiles
from .lock import MODEL_LOCK


class Detector:
    def __init__(self, model):
        self.model = model
        names = getattr(model, "names", None) or {}
        self.names = {int(k): str(v) for k, v in dict(names).items()} or config.CLASS_NAMES

    def _predict(self, img: np.ndarray, ox: int = 0, oy: int = 0, conf: float | None = None) -> list[Box]:
        with MODEL_LOCK:
            results = self.model.predict(
                img, conf=conf or config.CONF_THRESHOLD, iou=config.IOU_THRESHOLD, imgsz=config.DETECT_IMGSZ, verbose=False
            )
        out: list[Box] = []
        for r in results:
            if r.boxes is None:
                continue
            xyxy = r.boxes.xyxy.cpu().numpy()
            cls = r.boxes.cls.cpu().numpy().astype(int)
            conf = r.boxes.conf.cpu().numpy()
            for (x1, y1, x2, y2), c, s in zip(xyxy, cls, conf):
                out.append(
                    Box(int(x1) + ox, int(y1) + oy, int(round(x2)) + ox, int(round(y2)) + oy, int(c),
                        self.names.get(int(c), str(c)), float(s))
                )
        return out

    def detect(self, img: np.ndarray, conf: float | None = None, tta: bool | None = None) -> list[Box]:
        h, w = img.shape[:2]
        boxes = self._predict(img, conf=conf)
        if config.DETECT_FLIP_TTA if tta is None else tta:
            # Second look at a mirrored copy: catches marks the model half-sees,
            # boxes are mapped back to the original coordinates.
            for b in self._predict(np.ascontiguousarray(img[:, ::-1]), conf=conf):
                boxes.append(Box(w - b.x2, b.y1, w - b.x1, b.y2, b.cls, b.label, b.conf))
        if max(h, w) > config.TILE_THRESHOLD:
            for x1, y1, x2, y2 in tiles(w, h):
                boxes += self._predict(img[y1:y2, x1:x2], x1, y1, conf=conf)
        boxes = [Box(max(0, b.x1), max(0, b.y1), min(w, b.x2), min(h, b.y2), b.cls, b.label, b.conf) for b in boxes]
        boxes = [b for b in boxes if b.w > 1 and b.h > 1]
        return nms(boxes, config.IOU_THRESHOLD)
