"""Runtime settings (override with environment variables)."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

APP_VERSION = "7.0.0"

# Must match MAX_UPLOAD_MB in src/pages/WatermarkRemover.jsx (frontend).
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "10"))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
MAX_PIXELS = int(os.getenv("MAX_PIXELS", str(40_000_000)))  # ~ 7300 x 5500
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp"}

MODEL_PATH = Path(os.getenv("MODEL_PATH", BASE_DIR / "best.pt"))
# YOLO classes from the trained model: 0 = logo, 1 = text
CLASS_NAMES = {0: "logo", 1: "text"}

# Lower than the Ultralytics default (0.25) so faint usernames / small text are kept.
CONF_THRESHOLD = float(os.getenv("CONF_THRESHOLD", "0.15"))
IOU_THRESHOLD = float(os.getenv("IOU_THRESHOLD", "0.5"))
DETECT_IMGSZ = int(os.getenv("DETECT_IMGSZ", "1024"))
# Images whose long side exceeds this are also scanned in overlapping tiles,
# which finds small watermarks near edges that a single downscaled pass misses.
TILE_THRESHOLD = int(os.getenv("TILE_THRESHOLD", "1400"))
TILE_SIZE = int(os.getenv("TILE_SIZE", "1024"))
TILE_OVERLAP = float(os.getenv("TILE_OVERLAP", "0.25"))

# Also run detection on a mirrored copy and merge the boxes (slower, finds more).
DETECT_FLIP_TTA = os.getenv("DETECT_FLIP_TTA", "1") == "1"
# After removal the result is scanned again; anything still found is repaired.
MAX_PASSES = int(os.getenv("MAX_PASSES", "2"))
VERIFY_CONF = float(os.getenv("VERIFY_CONF", "0.25"))

# Mask padding around each box (fraction of box size + minimum pixels).
PAD_TEXT = float(os.getenv("PAD_TEXT", "0.12"))
PAD_LOGO = float(os.getenv("PAD_LOGO", "0.08"))
PAD_MIN_PX = int(os.getenv("PAD_MIN_PX", "6"))
# Refuse masks that would repaint most of the photo.
MAX_MASK_FRACTION = float(os.getenv("MAX_MASK_FRACTION", "0.45"))

# Inpainting runs on crops around each region, never the whole image.
CROP_CONTEXT = float(os.getenv("CROP_CONTEXT", "1.0"))  # context added around region (x region size)
CROP_MIN = int(os.getenv("CROP_MIN", "256"))
INPAINT_MAX_SIDE = int(os.getenv("INPAINT_MAX_SIDE", "768"))

TORCH_THREADS = int(os.getenv("TORCH_THREADS", str(max(1, (os.cpu_count() or 2)))))
# One inference at a time per process: the models are shared and CPU-bound.
MAX_CONCURRENT_JOBS = int(os.getenv("MAX_CONCURRENT_JOBS", "1"))

ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "ALLOWED_ORIGINS",
        "https://www.toolora.click,https://toolora.click,http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if o.strip()
]

# ---------------------------------------------------------------- video
MAX_VIDEO_MB = int(os.getenv("MAX_VIDEO_MB", "200"))
MAX_VIDEO_BYTES = MAX_VIDEO_MB * 1024 * 1024
MAX_VIDEO_SECONDS = float(os.getenv("MAX_VIDEO_SECONDS", "180"))
MAX_VIDEO_SIDE = int(os.getenv("MAX_VIDEO_SIDE", "1920"))  # long side in pixels
VIDEO_EXTENSIONS = (".mp4", ".mov", ".webm", ".avi", ".m4v", ".mkv")
# Frames per second sent to the detector. Every frame is still repaired:
# regions found in samples are tracked and applied to all frames between them.
VIDEO_SAMPLE_FPS = float(os.getenv("VIDEO_SAMPLE_FPS", "6"))
# Model-free detector for overlays that stay still while the video moves.
VIDEO_STATIC_OVERLAY = os.getenv("VIDEO_STATIC_OVERLAY", "1") == "1"
STATIC_WINDOW_SECONDS = float(os.getenv("STATIC_WINDOW_SECONDS", "3"))
STATIC_PERSISTENCE = float(os.getenv("STATIC_PERSISTENCE", "0.9"))
STATIC_MAX_AREA = float(os.getenv("STATIC_MAX_AREA", "0.06"))
# Temporal smoothing: reuse / blend the previous repaired pixels when the
# area around the watermark has not changed (stops flicker, saves time).
TEMPORAL_REUSE_DIFF = float(os.getenv("TEMPORAL_REUSE_DIFF", "2.0"))
TEMPORAL_BLEND_DIFF = float(os.getenv("TEMPORAL_BLEND_DIFF", "8.0"))
TEMPORAL_BLEND = float(os.getenv("TEMPORAL_BLEND", "0.6"))
VIDEO_VERIFY = os.getenv("VIDEO_VERIFY", "1") == "1"
VIDEO_CRF = int(os.getenv("VIDEO_CRF", "18"))
VIDEO_PRESET = os.getenv("VIDEO_PRESET", "veryfast")
MAX_VIDEO_JOBS = int(os.getenv("MAX_VIDEO_JOBS", "1"))  # processed at the same time; others wait in a queue
MAX_QUEUED_JOBS = int(os.getenv("MAX_QUEUED_JOBS", "10"))
JOB_TIMEOUT_SECONDS = int(os.getenv("JOB_TIMEOUT_SECONDS", "3600"))
RESULT_TTL_SECONDS = int(os.getenv("RESULT_TTL_SECONDS", "1800"))
WORK_DIR = Path(os.getenv("WORK_DIR", "")) if os.getenv("WORK_DIR") else None  # default: system temp

# ---------------------------------------------------------------- abuse protection
RATE_LIMIT_IMAGES = int(os.getenv("RATE_LIMIT_IMAGES", "40"))  # per IP per window
RATE_LIMIT_VIDEOS = int(os.getenv("RATE_LIMIT_VIDEOS", "6"))
RATE_LIMIT_WINDOW = int(os.getenv("RATE_LIMIT_WINDOW", "3600"))
TRUST_PROXY = os.getenv("TRUST_PROXY", "1") == "1"  # read X-Forwarded-For (behind HF/Render/Caddy)
