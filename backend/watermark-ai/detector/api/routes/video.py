"""Video job endpoints: submit, status, result download, cancel."""
import re

from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse

from .. import config
from ..jobs import JobManager
from ..security import rate_limit
from ..state import STATE
from ..uploads import check_video_type, save_video
from ..video import ffmpeg_available

router = APIRouter()
JOB_ID = re.compile(r"^[0-9a-f]{32}$")


def get_job_or_404(job_id: str):
    job = STATE["jobs"].get(job_id) if JOB_ID.match(job_id or "") else None
    if not job:
        raise HTTPException(404, "This job was not found. Results are deleted 30 minutes after processing.")
    return job


@router.post("/api/watermark/video", status_code=202)
async def video_submit(request: Request, file: UploadFile = File(...)):
    if not ffmpeg_available():
        raise HTTPException(503, "Video processing is not available on this server right now.")
    check_video_type(file)
    manager: JobManager = STATE["jobs"]
    if manager.active_count() >= config.MAX_QUEUED_JOBS:
        raise HTTPException(503, "The video queue is full right now. Please try again in a few minutes.", headers={"Retry-After": "120"})
    rate_limit(request, "video", config.RATE_LIMIT_VIDEOS)
    path, info = await save_video(request, file, manager.new_workdir())
    job = manager.submit(path.parent, path, file.filename or "video", info.public())
    return job.public(manager.queue_position(job))


@router.get("/api/watermark/jobs/{job_id}")
async def job_status(job_id: str):
    job = get_job_or_404(job_id)
    return JSONResponse(job.public(STATE["jobs"].queue_position(job)), headers={"Cache-Control": "no-store"})


@router.get("/api/watermark/jobs/{job_id}/result")
async def job_result(job_id: str, download: int = 0):
    job = get_job_or_404(job_id)
    if job.status != "done" or not job.result_path or not job.result_path.exists():
        raise HTTPException(409 if job.status in ("queued", "running") else 410, "The result is not available.")
    stem = re.sub(r"[^\w.-]+", "-", job.original_name.rsplit(".", 1)[0])[:60] or "video"
    return FileResponse(
        job.result_path,
        media_type="video/mp4",
        filename=f"{stem}-no-watermark.mp4",
        content_disposition_type="attachment" if download else "inline",
        headers={"Cache-Control": "no-store"},
    )


@router.delete("/api/watermark/jobs/{job_id}")
async def job_cancel(job_id: str):
    get_job_or_404(job_id)
    STATE["jobs"].cancel(job_id)
    return {"job_id": job_id, "status": "cancelled"}
