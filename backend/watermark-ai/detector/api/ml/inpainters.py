"""Inpainters: fill a masked area. Both take an RGB image and a 0/255 mask."""
from __future__ import annotations

import cv2
import numpy as np

from .lock import MODEL_LOCK


class OpenCvInpainter:
    """Fallback used only when SimpleLama is not installed (lower quality)."""

    name = "opencv-telea"

    def __call__(self, rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
        bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        return cv2.cvtColor(cv2.inpaint(bgr, mask, 5, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)


class LamaInpainter:
    name = "simple-lama"

    def __init__(self, lama):
        self.lama = lama

    def __call__(self, rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
        from PIL import Image

        with MODEL_LOCK:
            out = self.lama(Image.fromarray(rgb), Image.fromarray(mask).convert("L"))
        out = np.array(out.convert("RGB"))
        # SimpleLama pads to a multiple of 8 — crop back to the input size.
        return out[: rgb.shape[0], : rgb.shape[1]]
