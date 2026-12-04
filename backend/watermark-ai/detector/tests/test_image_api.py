"""Image endpoints and the image pipeline."""
import cv2
import numpy as np
from fastapi.testclient import TestClient

from api import config
from api.image.inpaint import inpaint_regions
from api.image.masking import build_mask
from api.main import app
from api.ml import Detector, OpenCvInpainter
from api.state import STATE
from fakes import FakeYolo, photo, png_bytes


def test_health(client):
    r = client.get("/health")
    assert r.json()["classes"] == {0: "logo", 1: "text"} or r.json()["classes"] == {"0": "logo", "1": "text"}
    assert r.json()["max_upload_mb"] == 10


def test_detect_finds_center_and_edge(client):
    r = client.post("/api/detect", files={"file": ("a.png", png_bytes(photo()), "image/png")})
    assert r.status_code == 200
    d = r.json()
    assert d["width"] == 800 and len(d["detections"]) >= 2
    xs = sorted(b["x1"] for b in d["detections"])
    assert xs[0] < 400 < xs[-1]  # one near center, one near the right edge


def test_remove_changes_only_masked_area(client):
    img = photo()
    r = client.post("/api/remove-watermark", files={"file": ("a.png", png_bytes(img), "image/png")})
    assert r.status_code == 200, r.text
    assert r.headers["content-type"] == "image/png"
    out = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR)
    assert out.shape == img.shape  # dimensions preserved
    changed = np.any(out != img, axis=2)
    assert changed.sum() > 0  # really restored, not the original
    assert changed.mean() < 0.1  # rest of the photo untouched
    assert (cv2.inRange(out, (250, 250, 250), (255, 255, 255)) > 0).sum() < 20  # watermark pixels gone
    assert int(r.headers["X-Regions"]) >= 1


def test_png_alpha_preserved(client):
    img = photo(300, 200)
    alpha = np.full(img.shape[:2], 200, np.uint8)
    data = cv2.imencode(".png", np.dstack([img, alpha]))[1].tobytes()
    r = client.post("/api/remove-watermark", files={"file": ("a.png", data, "image/png")})
    out = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_UNCHANGED)
    assert out.shape[2] == 4 and (out[:, :, 3] == 200).all()


def test_no_watermark_returns_422(client):
    r = client.post("/api/remove-watermark", files={"file": ("a.jpg", cv2.imencode(".jpg", photo(watermark=False))[1].tobytes(), "image/jpeg")})
    assert r.status_code == 422 and "No watermark" in r.json()["detail"]


def test_rejects_wrong_type(client):
    r = client.post("/api/detect", files={"file": ("a.gif", b"GIF89a....", "image/gif")})
    assert r.status_code == 415


def test_rejects_corrupt_image(client):
    r = client.post("/api/detect", files={"file": ("a.jpg", b"\xff\xd8\xff not really a jpeg", "image/jpeg")})
    assert r.status_code == 400 and "could not be read" in r.json()["detail"]


def test_rejects_too_large(client):
    big = b"\x00" * (config.MAX_UPLOAD_BYTES + 10)
    r = client.post("/api/detect", files={"file": ("a.png", big, "image/png")})
    assert r.status_code == 413


def test_cors_allows_toolora(client):
    r = client.options(
        "/api/detect",
        headers={"Origin": "https://www.toolora.click", "Access-Control-Request-Method": "POST"},
    )
    assert r.headers.get("access-control-allow-origin") == "https://www.toolora.click"
    r = client.options("/api/detect", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    assert r.headers.get("access-control-allow-origin") is None


def test_tiling_used_for_large_images():
    fake = FakeYolo()
    det = Detector(fake)
    det.detect(photo(3000, 2000))
    assert fake.calls > 1


def test_large_image_inpaint_runs_on_crops_quickly():
    import time

    img = photo(4000, 3000)
    det = Detector(FakeYolo())
    boxes = det.detect(img)
    mask = build_mask(img.shape[:2], boxes)
    t = time.perf_counter()
    out, regions = inpaint_regions(img, mask, OpenCvInpainter())
    assert time.perf_counter() - t < 5
    assert out.shape == img.shape and regions >= 1


def test_internal_errors_are_not_leaked(client):
    class Boom:
        name = "boom"

        def __call__(self, *a):
            raise RuntimeError("secret stack detail")

    STATE["inpainter"] = Boom()
    c = TestClient(app, raise_server_exceptions=False)
    r = c.post("/api/remove-watermark", files={"file": ("a.png", png_bytes(photo()), "image/png")})
    assert r.status_code == 500 and "secret" not in r.text
