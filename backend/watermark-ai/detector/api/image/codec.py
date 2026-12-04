"""Read uploaded image bytes and write the PNG result (alpha channel kept)."""
from __future__ import annotations

import cv2
import numpy as np

from .. import config
from ..errors import InvalidImage


def decode_image(data: bytes) -> tuple[np.ndarray, np.ndarray | None]:
    """Return (BGR image, alpha or None). Raises InvalidImage."""
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise InvalidImage("This file could not be read as an image. It may be corrupted.")
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
    alpha = None
    if img.shape[2] == 4:
        alpha = img[:, :, 3].copy()
        img = img[:, :, :3]
    if img.dtype != np.uint8:  # 16-bit PNG etc.
        img = cv2.convertScaleAbs(img, alpha=255.0 / max(1, int(img.max())))
    h, w = img.shape[:2]
    if h * w > config.MAX_PIXELS:
        raise InvalidImage("This image has too many pixels. Please resize it and try again.")
    if min(h, w) < 16:
        raise InvalidImage("This image is too small.")
    return np.ascontiguousarray(img), alpha


def encode_png(img: np.ndarray, alpha: np.ndarray | None) -> bytes:
    out = np.dstack([img, alpha]) if alpha is not None else img
    ok, buf = cv2.imencode(".png", out, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    if not ok:
        raise RuntimeError("PNG encoding failed")
    return buf.tobytes()
