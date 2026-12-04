"""Runs a video job: analyse → repair every frame → verify → encode with audio."""
from __future__ import annotations

import logging
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

import cv2
import numpy as np

from .. import config
from ..errors import Cancelled, VideoError
from ..image.inpaint import inpaint_regions
from .frames import FrameReader, FrameWriter
from .masks import mask_for_frame
from .probe import VideoInfo, probe, validate
from .regions import Region, build_tracks
from .static_overlay import StaticOverlayFinder, merge_static

log = logging.getLogger("watermark.video")


Progress = Callable[[str, float, dict], None]


@dataclass
class VideoResult:
    info: VideoInfo
    regions: int
    repaired_frames: int
    passes: int
    residual: int
    timings: dict = field(default_factory=dict)


class VideoProcessor:
    def __init__(self, detector, inpainter, progress: Progress, cancel: threading.Event):
        self.detector = detector
        self.inpainter = inpainter
        self.progress = progress
        self.cancel = cancel
        self.procs: list = []

    def _check(self):
        if self.cancel.is_set():
            raise Cancelled()

    def kill(self):
        for p in self.procs:
            if p.poll() is None:
                p.kill()

    # pass 1 / verification pass
    def analyse(self, path: Path, info: VideoInfo, phase: str, static: bool, conf=None) -> tuple[list[Region], int]:
        step = max(1, int(round(float(info.fps) / config.VIDEO_SAMPLE_FPS)))
        finder = StaticOverlayFinder(info, step) if static and config.VIDEO_STATIC_OVERLAY else None
        samples, last = [], -1
        reader = FrameReader(path, info, self.procs)
        try:
            for i, frame in enumerate(reader):
                self._check()
                last = i
                if i % step == 0:
                    # tta=False: the flip pass doubles detection time and the
                    # temporal tracking already removes single-frame misses.
                    samples.append((i, self.detector.detect(frame, conf=conf, tta=False)))
                    if finder:
                        finder.add(i, frame)
                if i % 10 == 0:
                    self.progress(phase, min(99.0, 100 * (i + 1) / info.frames), {"frames_done": i + 1})
        finally:
            reader.close()
        if last < 0:
            raise VideoError("No frames could be decoded from this video.")
        total = last + 1
        regions = build_tracks(samples, step, total)
        if finder:
            finder.finish(last)
            regions += merge_static(finder.regions)
        return regions, total

    # pass 2: repair every frame
    def render(self, src: Path, out: Path, info: VideoInfo, regions: list[Region], audio_source: Path, phase: str) -> int:
        reader = FrameReader(src, info, self.procs)
        writer = FrameWriter(out, info, audio_source, self.procs)
        repaired = 0
        prev_orig = prev_out = prev_mask = None
        try:
            for i, frame in enumerate(reader):
                self._check()
                mask = mask_for_frame(i, regions, info.width, info.height)
                if mask is None:
                    result = frame
                    prev_orig = prev_out = prev_mask = None
                else:
                    result = self._repair(frame, mask, prev_orig, prev_out, prev_mask)
                    prev_orig, prev_out, prev_mask = frame, result, mask
                    repaired += 1
                writer.write(result)
                if i % 5 == 0:
                    self.progress(phase, min(99.0, 100 * (i + 1) / info.frames), {"frames_done": i + 1})
        except BrokenPipeError:
            raise RuntimeError("encoder stopped") from None
        finally:
            reader.close()
        writer.close()
        if writer.count == 0:
            raise VideoError("No frames could be decoded from this video.")
        return repaired

    def _repair(self, frame, mask, prev_orig, prev_out, prev_mask) -> np.ndarray:
        if prev_out is not None and prev_mask is not None and np.array_equal(mask, prev_mask):
            # Compare the picture just around the watermark with the previous frame.
            ring = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_RECT, (25, 25))) & ~mask
            if ring.any():
                diff = float(np.abs(frame.astype(np.int16) - prev_orig.astype(np.int16))[ring > 0].mean())
                m = mask > 0
                if diff < config.TEMPORAL_REUSE_DIFF:
                    # Surroundings unchanged → reuse the previous fill (identical pixels, no flicker).
                    out = frame.copy()
                    out[m] = prev_out[m]
                    return out
                filled, _ = inpaint_regions(frame, mask, self.inpainter)
                if diff < config.TEMPORAL_BLEND_DIFF:
                    a = config.TEMPORAL_BLEND
                    filled[m] = (prev_out[m].astype(np.float32) * a + filled[m].astype(np.float32) * (1 - a)).astype(np.uint8)
                return filled
        filled, _ = inpaint_regions(frame, mask, self.inpainter)
        return filled

    def run(self, src: Path, workdir: Path) -> tuple[Path, VideoResult]:
        t0 = time.perf_counter()
        timings = {}
        info = probe(src)
        validate(info)
        self.progress("analyzing", 0, {"frames_total": info.frames, "input": info.public()})

        t = time.perf_counter()
        regions, total = self.analyse(src, info, "analyzing", static=True)
        info.frames = total
        timings["analyze"] = time.perf_counter() - t
        self.progress("analyzing", 100, {"frames_total": total, "regions": len(regions)})
        if not regions:
            raise VideoError("No watermark was detected anywhere in this video.")
        covered = max(r.end for r in regions) - min(r.start for r in regions) + 1
        log.info("video %dx%d %d frames: %d regions (%s), covering %d frames", info.width, info.height, total,
                 len(regions), {s: sum(r.source == s for r in regions) for s in ("model", "static")}, covered)

        t = time.perf_counter()
        out1 = workdir / "pass1.mp4"
        repaired = self.render(src, out1, info, regions, src, "rendering")
        timings["render"] = time.perf_counter() - t
        final, passes, residual = out1, 1, 0

        if config.VIDEO_VERIFY:
            t = time.perf_counter()
            self.progress("verifying", 0, {})
            leftover, _ = self.analyse(out1, info, "verifying", static=False, conf=config.VERIFY_CONF)
            timings["verify"] = time.perf_counter() - t
            residual = len(leftover)
            if leftover:
                t = time.perf_counter()
                out2 = workdir / "pass2.mp4"
                repaired += self.render(out1, out2, info, leftover, src, "repairing")
                timings["repair"] = time.perf_counter() - t
                final, passes = out2, 2
                regions += leftover

        out_info = probe(final)
        timings["total"] = time.perf_counter() - t0
        self.progress("done", 100, {"output": out_info.public()})
        return final, VideoResult(out_info, len(regions), repaired, passes, residual,
                                  {k: round(v, 1) for k, v in timings.items()})
