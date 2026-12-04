"""Model-free detector for overlays that stay still while the picture moves."""
from __future__ import annotations

import math

import cv2
import numpy as np

from .. import config
from .probe import VideoInfo
from .regions import Region, iou


class StaticOverlayFinder:
    """Finds overlays that stay perfectly still while the picture behind them
    changes: their edges are present in (almost) every frame of a window.

    Works on a downscaled copy; windows of STATIC_WINDOW_SECONDS, so a mark
    that only appears for the last few seconds is still found."""

    def __init__(self, info: VideoInfo, step: int):
        self.scale = min(1.0, 480 / max(info.width, info.height))
        self.w, self.h = info.width, info.height
        self.sw, self.sh = max(16, int(info.width * self.scale)), max(16, int(info.height * self.scale))
        self.step = step
        self.win = max(6, int(round(config.STATIC_WINDOW_SECONDS * float(info.fps) / step)))
        self.buf: list[tuple[int, np.ndarray, np.ndarray]] = []  # (frame, edges, gray)
        self.regions: list[Region] = []
        self.total = info.frames

    def add(self, frame_idx: int, frame: np.ndarray):
        small = cv2.resize(frame, (self.sw, self.sh), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        edges = cv2.Canny(gray, 60, 160)
        self.buf.append((frame_idx, edges, gray))
        if len(self.buf) >= self.win:
            self._window(self.buf)
            self.buf = self.buf[self.win // 2:]  # 50 % overlap

    def finish(self, last_frame: int):
        if len(self.buf) >= max(6, self.win // 2):
            self._window(self.buf)
        self.total = last_frame + 1

    def _window(self, buf):
        grays = np.stack([g for _, _, g in buf]).astype(np.int16)
        # Pixels of the picture that changed during the window. Without enough
        # motion "still" means nothing (tripod shot, static slide) → skip.
        moving = (np.abs(grays - grays[0]).max(axis=0) > 25)
        if moving.mean() < 0.25:
            return
        edges = np.stack([e > 0 for _, e, _ in buf])
        # A watermark edge sits on top of moving content, so in a ring around
        # it the picture must change; "persistent" = edge in ≥ 90 % of frames.
        persistent = (edges.mean(axis=0) >= config.STATIC_PERSISTENCE).astype(np.uint8) * 255
        if not persistent.any():
            return
        k = max(3, int(round(self.sw * 0.012)) | 1)
        blob = cv2.dilate(persistent, cv2.getStructuringElement(cv2.MORPH_RECT, (k * 2 + 1, k)))
        n, _, stats, _ = cv2.connectedComponentsWithStats(blob, 8)
        found = []
        for x, y, bw, bh, area in stats[1:n]:
            if bw > self.sw * 0.6 or bh > self.sh * 0.6:  # letterbox bars / frame borders
                continue
            if bw * bh > self.sw * self.sh * config.STATIC_MAX_AREA:
                continue
            region_edges = persistent[y:y + bh, x:x + bw]
            if (region_edges > 0).sum() < 25:  # noise
                continue
            ring = moving[max(0, y - k):y + bh + k, max(0, x - k):x + bw + k]
            if ring.mean() < 0.3:  # background around it is not moving either
                continue
            found.append((x, y, bw, bh))
        if not found or sum(bw * bh for *_, bw, bh in found) > self.sw * self.sh * config.STATIC_MAX_AREA:
            return
        start = max(0, buf[0][0] - self.step)
        end = min(self.total - 1, buf[-1][0] + self.step)
        s = 1 / self.scale
        for x, y, bw, bh in found:
            self.regions.append(
                Region(int(x * s), int(y * s), int(math.ceil((x + bw) * s)), int(math.ceil((y + bh) * s)),
                       start, end, "text", "static")
            )


def merge_static(regions: list[Region]) -> list[Region]:
    """Merge overlapping static regions from overlapping windows into spans."""
    out: list[Region] = []
    for r in sorted(regions, key=lambda r: r.start):
        for o in out:
            if iou((o.x1, o.y1, o.x2, o.y2), (r.x1, r.y1, r.x2, r.y2)) > 0.3 and r.start <= o.end + 1:
                o.x1, o.y1, o.x2, o.y2 = min(o.x1, r.x1), min(o.y1, r.y1), max(o.x2, r.x2), max(o.y2, r.y2)
                o.end = max(o.end, r.end)
                break
        else:
            out.append(Region(r.x1, r.y1, r.x2, r.y2, r.start, r.end, r.label, r.source))
    return out
