"""GET /health — status, model classes and upload limits (read by the website)."""
from fastapi import APIRouter

from .. import config
from ..state import STATE
from ..video import ffmpeg_available

router = APIRouter()


@router.get("/health")
async def health():
    det = STATE.get("detector")
    inp = STATE.get("inpainter")
    return {
        "status": "ok" if det else "loading",
        "version": config.APP_VERSION,
        "classes": det.names if det else None,
        "inpainter": getattr(inp, "name", None),
        "max_upload_mb": config.MAX_UPLOAD_MB,
        "video": {
            "enabled": ffmpeg_available(),
            "max_mb": config.MAX_VIDEO_MB,
            "max_seconds": config.MAX_VIDEO_SECONDS,
            "max_side": config.MAX_VIDEO_SIDE,
            "active_jobs": STATE["jobs"].active_count() if "jobs" in STATE else 0,
        },
    }
