"""Repair masked regions on crops (fast) and paste back only the masked pixels."""
from __future__ import annotations

import cv2
import numpy as np

from .. import config
from .masking import mask_regions, merge_close


def inpaint_regions(img: np.ndarray, mask: np.ndarray, inpainter) -> tuple[np.ndarray, int]:
    h, w = img.shape[:2]
    result = img.copy()
    regions = merge_close(mask_regions(mask), w, h)
    for x1, y1, x2, y2 in regions:
        rw, rh = x2 - x1, y2 - y1
        mx = max(config.CROP_MIN // 2, int(rw * config.CROP_CONTEXT / 2))
        my = max(config.CROP_MIN // 2, int(rh * config.CROP_CONTEXT / 2))
        cx1, cy1, cx2, cy2 = max(0, x1 - mx), max(0, y1 - my), min(w, x2 + mx), min(h, y2 + my)

        crop = cv2.cvtColor(result[cy1:cy2, cx1:cx2], cv2.COLOR_BGR2RGB)
        cmask = mask[cy1:cy2, cx1:cx2]
        ch, cw = crop.shape[:2]
        scale = min(1.0, config.INPAINT_MAX_SIDE / max(ch, cw))
        if scale < 1.0:
            sw, sh = max(8, int(cw * scale)), max(8, int(ch * scale))
            small = cv2.resize(crop, (sw, sh), interpolation=cv2.INTER_AREA)
            smask = cv2.resize(cmask, (sw, sh), interpolation=cv2.INTER_NEAREST)
            filled = cv2.resize(inpainter(small, smask), (cw, ch), interpolation=cv2.INTER_CUBIC)
        else:
            filled = inpainter(crop, cmask)
        filled = cv2.cvtColor(filled, cv2.COLOR_RGB2BGR)

        # Feathered paste: only masked pixels change; edges blend smoothly.
        soft = cv2.GaussianBlur(cmask.astype(np.float32) / 255.0, (0, 0), sigmaX=2)
        soft = np.maximum(soft, (cmask > 0).astype(np.float32))[..., None]
        region = result[cy1:cy2, cx1:cx2].astype(np.float32)
        result[cy1:cy2, cx1:cx2] = (filled.astype(np.float32) * soft + region * (1 - soft)).clip(0, 255).astype(np.uint8)
    return result, len(regions)
