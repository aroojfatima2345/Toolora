"""In-process background jobs for video processing.

* unique, unguessable job ids (uuid4);
* a fixed number of workers (MAX_VIDEO_JOBS); the rest wait in a queue;
* progress by phase (uploading → queued → analyzing → rendering → verifying
  → repairing → done) with frame counts;
* cancellation (kills ffmpeg), per-job timeout;
* every job has its own temp folder, deleted when the job is cancelled,
  fails, or RESULT_TTL_SECONDS after it finishes. Nothing is kept forever.
"""
from .manager import JobManager
from .models import Job

__all__ = ["Job", "JobManager"]
