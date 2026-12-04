"""Queue, worker threads, progress updates, cancel/timeout and temp-file cleanup."""
from __future__ import annotations

import logging
import shutil
import tempfile
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .. import config
from ..errors import Cancelled, VideoError
from ..video.processor import VideoProcessor
from .models import PHASE_WEIGHTS, Job

log = logging.getLogger("watermark.jobs")


class JobManager:
    def __init__(self, detector_ref, inpainter_ref):
        self._detector_ref = detector_ref
        self._inpainter_ref = inpainter_ref
        self.jobs: dict[str, Job] = {}
        self.lock = threading.Lock()
        self.pool = ThreadPoolExecutor(max_workers=config.MAX_VIDEO_JOBS, thread_name_prefix="video")
        self._stop = threading.Event()
        self.base = Path(tempfile.mkdtemp(prefix="toolora-wm-", dir=config.WORK_DIR))
        self._janitor = threading.Thread(target=self._cleanup_loop, daemon=True)
        self._janitor.start()

    # ---- lifecycle
    def new_workdir(self) -> Path:
        d = self.base / uuid.uuid4().hex
        d.mkdir(parents=True)
        return d

    def active_count(self) -> int:
        with self.lock:
            return sum(j.status in ("queued", "running") for j in self.jobs.values())

    def submit(self, workdir: Path, input_path: Path, name: str, info_public: dict) -> Job:
        job = Job(id=workdir.name, workdir=workdir, input_path=input_path, original_name=name)
        job.meta["input"] = info_public
        job.frames_total = info_public.get("frames", 0)
        with self.lock:
            self.jobs[job.id] = job
        self.pool.submit(self._run, job)
        return job

    def get(self, job_id: str) -> Job | None:
        with self.lock:
            return self.jobs.get(job_id)

    def queue_position(self, job: Job) -> int | None:
        if job.status != "queued":
            return None
        with self.lock:
            waiting = sorted((j for j in self.jobs.values() if j.status == "queued"), key=lambda j: j.created)
        return next((n + 1 for n, j in enumerate(waiting) if j.id == job.id), None)

    def cancel(self, job_id: str) -> bool:
        job = self.get(job_id)
        if not job:
            return False
        job.cancel.set()
        if job.processor:
            job.processor.kill()
        if job.status in ("queued", "running"):
            # Keep the record until it expires so the page can see "cancelled".
            job.status, job.phase, job.finished = "cancelled", "cancelled", time.time()
        else:
            with self.lock:  # finished job deleted by the user: forget it entirely
                self.jobs.pop(job_id, None)
        self._delete(job)
        return True

    def shutdown(self):
        self._stop.set()
        for job in list(self.jobs.values()):
            job.cancel.set()
            if job.processor:
                job.processor.kill()
        self.pool.shutdown(wait=False, cancel_futures=True)
        shutil.rmtree(self.base, ignore_errors=True)

    # ---- worker
    def _progress(self, job: Job):
        def update(phase: str, pct: float, extra: dict):
            job.phase = phase
            job.phase_progress = pct
            lo, hi = PHASE_WEIGHTS.get(phase, (0, 100))
            job.progress = max(job.progress, lo + (hi - lo) * pct / 100)
            if "frames_done" in extra:
                job.frames_done = extra["frames_done"]
            if "frames_total" in extra:
                job.frames_total = extra["frames_total"]
            for k in ("input", "output"):
                if k in extra:
                    job.meta[k] = extra[k]
            if job.started and time.time() - job.started > config.JOB_TIMEOUT_SECONDS:
                job.cancel.set()
                job.meta["timed_out"] = True
        return update

    def _run(self, job: Job):
        if job.cancel.is_set():
            return
        job.status, job.started = "running", time.time()
        job.processor = VideoProcessor(self._detector_ref(), self._inpainter_ref(), self._progress(job), job.cancel)
        try:
            result_path, result = job.processor.run(job.input_path, job.workdir)
            job.result_path = result_path
            job.meta["stats"] = {
                "regions": result.regions,
                "repaired_frames": result.repaired_frames,
                "passes": result.passes,
                "verified_leftovers": result.residual,
                "seconds": result.timings.get("total"),
            }
            job.status, job.phase, job.progress = "done", "done", 100.0
            # Free disk early: the upload and the intermediate pass are no longer needed.
            for p in job.workdir.iterdir():
                if p != result_path:
                    p.unlink(missing_ok=True)
            log.info("job %s done in %.1fs: %s", job.id, result.timings.get("total", 0), job.meta["stats"])
        except Cancelled:
            if job.meta.get("timed_out"):
                job.status, job.error = "error", "Processing took too long and was stopped. Try a shorter clip."
            else:
                job.status = "cancelled"
            self._delete(job)
        except VideoError as exc:
            job.status, job.error = "error", str(exc)
            self._delete(job)
        except Exception:
            if job.cancel.is_set():  # ffmpeg killed by cancel / timeout
                job.status = "cancelled" if not job.meta.get("timed_out") else "error"
                job.error = None if job.status == "cancelled" else "Processing took too long and was stopped. Try a shorter clip."
                self._delete(job)
                return
            log.exception("job %s failed", job.id)
            job.status, job.error = "error", "Something went wrong while processing the video. Please try again."
            self._delete(job)
        finally:
            job.finished = time.time()
            job.processor = None

    # ---- cleanup
    def _delete(self, job: Job):
        shutil.rmtree(job.workdir, ignore_errors=True)
        job.result_path = None

    def cleanup_once(self, now: float | None = None):
        now = now or time.time()
        with self.lock:
            expired = [
                j for j in self.jobs.values()
                if j.finished and now - j.finished > config.RESULT_TTL_SECONDS
            ]
            for j in expired:
                del self.jobs[j.id]
        for j in expired:
            self._delete(j)

    def _cleanup_loop(self):
        while not self._stop.wait(60):
            try:
                self.cleanup_once()
            except Exception:  # pragma: no cover
                log.exception("cleanup failed")
