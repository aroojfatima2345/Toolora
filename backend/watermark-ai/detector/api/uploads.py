"""Validate and read uploads. Images are small and read into memory; videos
are streamed to disk in 1 MB chunks so a large file never sits in RAM."""
import shutil
from pathlib import Path

from fastapi import HTTPException, Request, UploadFile
from starlette.concurrency import run_in_threadpool

from . import config
from .errors import VideoError
from .video import VideoInfo, probe, validate


async def read_image(request: Request, file: UploadFile) -> bytes:
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > config.MAX_UPLOAD_BYTES + 64 * 1024:
        raise HTTPException(413, f"The image must be smaller than {config.MAX_UPLOAD_MB} MB.")
    ctype = (file.content_type or "").lower()
    if ctype not in config.ALLOWED_MIME:
        raise HTTPException(415, "Please upload a JPG, PNG or WebP image.")
    name = (file.filename or "").lower()
    if name and not name.endswith((".jpg", ".jpeg", ".png", ".webp")):
        raise HTTPException(415, "Please upload a JPG, PNG or WebP image.")
    data = await file.read(config.MAX_UPLOAD_BYTES + 1)
    await file.close()
    if len(data) > config.MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"The image must be smaller than {config.MAX_UPLOAD_MB} MB.")
    if not data:
        raise HTTPException(400, "The uploaded file is empty.")
    return data


def check_video_type(file: UploadFile) -> None:
    """Cheap name/content-type check, done before rate limiting and before saving."""
    name = (file.filename or "video.mp4").lower()
    ctype = (file.content_type or "").lower()
    if not name.endswith(config.VIDEO_EXTENSIONS) or not (ctype.startswith("video/") or ctype in ("application/octet-stream", "")):
        raise HTTPException(415, "Please upload an MP4, MOV, WebM or AVI video.")


async def save_video(request: Request, file: UploadFile, workdir: Path) -> tuple[Path, VideoInfo]:
    """Check type and size, stream the upload into `workdir`, probe it.
    `workdir` is deleted on any failure, so rejected uploads leave nothing behind."""
    try:
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > config.MAX_VIDEO_BYTES + 256 * 1024:
            raise HTTPException(413, f"The video must be smaller than {config.MAX_VIDEO_MB} MB.")
        check_video_type(file)
        name = (file.filename or "video.mp4").lower()
        path = workdir / f"input{name[name.rfind('.'):]}"
        size = 0
        with open(path, "wb") as fh:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > config.MAX_VIDEO_BYTES:
                    raise HTTPException(413, f"The video must be smaller than {config.MAX_VIDEO_MB} MB.")
                fh.write(chunk)
        await file.close()
        if size == 0:
            raise HTTPException(400, "The uploaded file is empty.")
        info = await run_in_threadpool(probe, path)
        validate(info)
        return path, info
    except VideoError as exc:
        shutil.rmtree(workdir, ignore_errors=True)
        raise HTTPException(400, str(exc)) from None
    except BaseException:
        shutil.rmtree(workdir, ignore_errors=True)
        raise
