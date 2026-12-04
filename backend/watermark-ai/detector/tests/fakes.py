"""Stand-ins used by every test: a fake YOLO model (no torch / best.pt needed)
and synthetic test images."""
import cv2
import numpy as np


class _Tensor:
    def __init__(self, a):
        self.a = np.array(a, dtype=np.float32)

    def cpu(self):
        return self

    def numpy(self):
        return self.a


class _Boxes:
    def __init__(self, rows):
        rows = rows or []
        self.xyxy = _Tensor([r[:4] for r in rows] or np.zeros((0, 4)))
        self.cls = _Tensor([r[4] for r in rows])
        self.conf = _Tensor([r[5] for r in rows])


class _Res:
    def __init__(self, rows):
        self.boxes = _Boxes(rows)


class FakeYolo:
    """Finds pure-white text-like blobs as 'text' (stand-in for best.pt)."""

    names = {0: "logo", 1: "text"}

    def __init__(self):
        self.calls = 0

    def predict(self, img, **kw):
        self.calls += 1
        white = cv2.inRange(img, (250, 250, 250), (255, 255, 255))
        n, _, stats, _ = cv2.connectedComponentsWithStats(white, 8)
        rows = [[x, y, x + w, y + h, 1, 0.9] for x, y, w, h, a in stats[1:n] if a > 20]
        return [_Res(rows)]


def photo(w=800, h=600, watermark=True):
    rng = np.random.default_rng(0)
    yy, xx = np.mgrid[0:h, 0:w]
    img = np.dstack([(xx * 255 / w), (yy * 255 / h), np.full((h, w), 120)]).astype(np.uint8)
    img = cv2.add(img, rng.integers(0, 12, img.shape, dtype=np.uint8))
    img = np.minimum(img, 240).astype(np.uint8)  # keep photo pixels off pure white
    if watermark:
        cv2.putText(img, "@username", (w // 2 - 120, h // 2), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (255, 255, 255), 3)
        cv2.putText(img, "wm", (w - 70, h - 15), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2)
    return img


def png_bytes(img):
    return cv2.imencode(".png", img)[1].tobytes()
