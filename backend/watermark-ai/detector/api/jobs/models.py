"""A video job record and the progress labels shown to users."""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field
from pathlib import Path

from .. import config
from ..video.processor import VideoProcessor

PHASE_LABELS = {
    "queued": "Waiting in queue",
    "analyzing": "Scanning every part of the video for watermarks",
    "rendering": "Removing watermarks frame by frame",
    "verifying": "Checking the result for anything left",
    "repairing": "Cleaning up remaining traces",
    "done": "Done",
}
# Share of the overall progress bar each phase occupies.
PHASE_WEIGHTS = {"analyzing": (0, 30), "rendering": (30, 80), "verifying": (80, 92), "repairing": (92, 99), "done": (100, 100)}


@dataclass
class Job:
    id: str
    workdir: Path
    input_path: Path
    original_name: str
    status: str = "queued"  # queued | running | done | error | cancelled
    phase: str = "queued"
    phase_progress: float = 0.0
    progress: float = 0.0
    frames_done: int = 0
    frames_total: int = 0
    error: str | None = None
    meta: dict = field(default_factory=dict)
    result_path: Path | None = None
    created: float = field(default_factory=time.time)
    started: float | None = None
    finished: float | None = None
    cancel: threading.Event = field(default_factory=threading.Event)
    processor: VideoProcessor | None = None

    def public(self, queue_position: int | None = None) -> dict:
        return {
            "job_id": self.id,
            "status": self.status,
            "phase": self.phase,
            "phase_label": PHASE_LABELS.get(self.phase, self.phase),
            "phase_progress": round(self.phase_progress, 1),
            "progress": round(self.progress, 1),
            "frames_done": self.frames_done,
            "frames_total": self.frames_total,
            "queue_position": queue_position,
            "error": self.error,
            "input": self.meta.get("input"),
            "output": self.meta.get("output") if self.status == "done" else None,
            "stats": self.meta.get("stats") if self.status == "done" else None,
            "elapsed": round((self.finished or time.time()) - (self.started or self.created), 1),
            "expires_in": max(0, int(self.finished + config.RESULT_TTL_SECONDS - time.time())) if self.finished else None,
        }
