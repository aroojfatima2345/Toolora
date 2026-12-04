"""Regions to repair over time, and linking per-sample detections into them."""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from ..ml.boxes import Box


@dataclass
class Region:
    """A rectangle to repair on frames [start, end] (inclusive).

    keys: optional {frame: (x1, y1, x2, y2)} for moving marks; boxes between
    keys are linearly interpolated."""

    x1: int
    y1: int
    x2: int
    y2: int
    start: int
    end: int
    label: str = "text"
    source: str = "model"
    keys: dict | None = None
    margin: int = 0

    def box_at(self, i: int) -> tuple[int, int, int, int] | None:
        if not (self.start <= i <= self.end):
            return None
        if not self.keys:
            m = self.margin
            return self.x1 - m, self.y1 - m, self.x2 + m, self.y2 + m
        frames = sorted(self.keys)
        if i <= frames[0]:
            b = self.keys[frames[0]]
        elif i >= frames[-1]:
            b = self.keys[frames[-1]]
        else:
            j = next(k for k in range(1, len(frames)) if frames[k] >= i)
            f0, f1 = frames[j - 1], frames[j]
            t = (i - f0) / max(1, f1 - f0)
            a, c = self.keys[f0], self.keys[f1]
            b = tuple(int(round(a[n] + (c[n] - a[n]) * t)) for n in range(4))
        m = self.margin
        return b[0] - m, b[1] - m, b[2] + m, b[3] + m


def iou(a, b) -> float:
    ix = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def center_dist(a, b) -> float:
    return math.hypot((a[0] + a[2] - b[0] - b[2]) / 2, (a[1] + a[3] - b[1] - b[3]) / 2)


def build_tracks(samples: list[tuple[int, list[Box]]], step: int, total: int) -> list[Region]:
    """Link per-sample detections into regions covering every frame they touch."""
    tracks: list[dict] = []  # {label, pts: [(frame, box)], last: frame}
    max_gap = step * 3  # tolerate the detector missing a mark in up to 2 samples
    for frame, boxes in samples:
        used = set()
        for tr in tracks:
            if frame - tr["last"] > max_gap:
                continue
            last_box = tr["pts"][-1][1]
            size = max(last_box[2] - last_box[0], last_box[3] - last_box[1])
            best, best_score = None, 0.0
            for n, b in enumerate(boxes):
                if n in used:
                    continue
                bb = (b.x1, b.y1, b.x2, b.y2)
                score = iou(last_box, bb)
                if score < 0.2 and center_dist(last_box, bb) < size * 0.75 * (frame - tr["last"]) / step:
                    score = 0.2  # moving mark: same size, nearby
                if score > best_score:
                    best, best_score = n, score
            if best is not None:
                b = boxes[best]
                used.add(best)
                tr["pts"].append((frame, (b.x1, b.y1, b.x2, b.y2)))
                tr["last"] = frame
        for n, b in enumerate(boxes):
            if n not in used:
                tracks.append({"label": b.label, "pts": [(frame, (b.x1, b.y1, b.x2, b.y2))], "last": frame})

    by_frame = {f: [(b.x1, b.y1, b.x2, b.y2) for b in bs] for f, bs in samples}
    frames = sorted(by_frame)
    regions = []
    for tr in tracks:
        pts = tr["pts"]
        arr = np.array([p[1] for p in pts], float)
        median = np.median(arr, axis=0)
        still = all(iou(tuple(median), tuple(b)) > 0.5 for b in arr)
        if still:
            # One fixed region for the whole visible span. Extended one sample
            # interval before/after: the mark may appear or vanish anywhere
            # between two samples, and every such frame is repaired.
            start = max(0, pts[0][0] - step)
            end = min(total - 1, pts[-1][0] + step)
            union = (int(arr[:, 0].min()), int(arr[:, 1].min()), int(arr[:, 2].max()), int(arr[:, 3].max()))
            regions.append(Region(*union, start, end, tr["label"], "model"))
            continue
        # Moving (or jumping) mark. Tracking can mix up neighbouring marks, so
        # each detection covers the frames up to the neighbouring samples,
        # grown by how far marks of that size actually moved between samples.
        # Between two samples a mark is then covered from both sides.
        for f, box in pts:
            idx = frames.index(f)
            size = max(box[2] - box[0], box[3] - box[1])
            moves = []
            for nb in (frames[idx - 1] if idx > 0 else None, frames[idx + 1] if idx + 1 < len(frames) else None):
                if nb is None:
                    continue
                cands = [
                    center_dist(box, o) for o in by_frame[nb]
                    if 0.5 <= max(o[2] - o[0], o[3] - o[1]) / max(1, size) <= 2
                ]
                if cands:
                    moves.append(min(cands) * step / max(1, abs(nb - f)))
            margin = int(min(max(moves) if moves else size * 0.5, size * 3, 300)) + 4
            regions.append(Region(*box, max(0, f - step), min(total - 1, f + step), tr["label"], "model", margin=margin))
    return regions
