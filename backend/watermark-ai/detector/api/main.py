"""Toolora Watermark Remover API (self-hosted, no third-party services).

Run:  uvicorn api.main:app --host 127.0.0.1 --port 8000
Prod: uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1

Image
  POST   /api/watermark/image/detect     → {width, height, detections:[...]}
  POST   /api/watermark/image            → image/png (X-Processing-Ms, X-Regions, X-Detections, X-Passes)
Video
  POST   /api/watermark/video            → 202 {job_id, ...}   (multipart field: file)
  GET    /api/watermark/jobs/{job_id}    → status + progress
  GET    /api/watermark/jobs/{job_id}/result[?download=1] → video/mp4
  DELETE /api/watermark/jobs/{job_id}    → cancel + delete files
Other
  GET    /health
  POST   /api/detect, /api/remove-watermark  (old names, kept for compatibility)
"""
from __future__ import annotations

import asyncio
import logging
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from . import config
from .jobs import JobManager
from .ml.loader import load_models
from .routes import routers
from .state import STATE
from .video import ffmpeg_available

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("watermark")


@asynccontextmanager
async def lifespan(app: FastAPI):
    if "detector" not in STATE:  # tests may inject fakes
        STATE["detector"], STATE["inpainter"] = await run_in_threadpool(load_models)
    STATE["sem"] = asyncio.Semaphore(config.MAX_CONCURRENT_JOBS)
    STATE["jobs"] = JobManager(lambda: STATE["detector"], lambda: STATE["inpainter"])
    STATE["hits"] = defaultdict(deque)
    if not ffmpeg_available():
        log.warning("ffmpeg/ffprobe not found – video removal is disabled")
    yield
    STATE["jobs"].shutdown()
    STATE.clear()


app = FastAPI(title="Toolora Watermark Remover", version=config.APP_VERSION, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Processing-Ms", "X-Regions", "X-Detections", "X-Passes", "Retry-After"],
    max_age=600,
)


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception):
    log.exception("unhandled error on %s", request.url.path)
    # Never leak internals (paths, stack traces) to the user.
    return JSONResponse({"detail": "Something went wrong while processing the file. Please try again."}, 500)


for r in routers:
    app.include_router(r)
