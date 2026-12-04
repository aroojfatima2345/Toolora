"""Video job HTTP API: submit, progress, result, cancel, cleanup, limits."""
import json
import time

import pytest

from api import config
from api.state import STATE
from api.video import ffmpeg_available
from fakes import photo, png_bytes
from video_fixtures import N, W, make_video

pytestmark = pytest.mark.skipif(not ffmpeg_available(), reason="ffmpeg not installed")


def wait(client, job_id, timeout=180):
    end = time.time() + timeout
    while time.time() < end:
        s = client.get(f"/api/watermark/jobs/{job_id}").json()
        if s["status"] not in ("queued", "running"):
            return s
        time.sleep(0.3)
    raise AssertionError("job did not finish")


def test_api_video_job_end_to_end(client, tmp_path):
    src = tmp_path / "in.mp4"
    make_video(src)
    r = client.post("/api/watermark/video", files={"file": ("my clip.mp4", src.read_bytes(), "video/mp4")})
    assert r.status_code == 202, r.text
    job = r.json()
    assert len(job["job_id"]) == 32 and job["input"]["width"] == W and job["input"]["frames"] == N
    s = wait(client, job["job_id"])
    assert s["status"] == "done" and s["progress"] == 100, s
    assert s["output"]["width"] == W and s["output"]["has_audio"] and s["stats"]["repaired_frames"] == N
    assert "path" not in json.dumps(s) and str(tmp_path) not in json.dumps(s)
    res = client.get(f"/api/watermark/jobs/{job['job_id']}/result?download=1")
    assert res.status_code == 200 and res.headers["content-type"] == "video/mp4"
    assert "my-clip-no-watermark.mp4" in res.headers["content-disposition"]
    workdir = STATE["jobs"].get(job["job_id"]).workdir
    assert workdir.exists()
    assert client.delete(f"/api/watermark/jobs/{job['job_id']}").status_code == 200
    assert not workdir.exists()  # temp files cleaned up
    assert client.get(f"/api/watermark/jobs/{job['job_id']}").status_code == 404


def test_api_cancel_running_job(client, tmp_path):
    src = tmp_path / "in.mp4"
    make_video(src)
    job = client.post("/api/watermark/video", files={"file": ("a.mp4", src.read_bytes(), "video/mp4")}).json()
    time.sleep(0.5)
    assert client.delete(f"/api/watermark/jobs/{job['job_id']}").json()["status"] == "cancelled"
    s = wait(client, job["job_id"])
    assert s["status"] == "cancelled"
    assert not STATE["jobs"].get(job["job_id"]).workdir.exists()


def test_api_expired_results_are_deleted(client, tmp_path):
    src = tmp_path / "in.mp4"
    make_video(src, audio=False)
    job = client.post("/api/watermark/video", files={"file": ("a.mp4", src.read_bytes(), "video/mp4")}).json()
    wait(client, job["job_id"])
    mgr = STATE["jobs"]
    workdir = mgr.get(job["job_id"]).workdir
    mgr.cleanup_once(now=time.time() + config.RESULT_TTL_SECONDS + 5)
    assert not workdir.exists()
    assert client.get(f"/api/watermark/jobs/{job['job_id']}").status_code == 404


def test_api_rejects_bad_videos(client, tmp_path, monkeypatch):
    r = client.post("/api/watermark/video", files={"file": ("a.gif", b"GIF89a", "image/gif")})
    assert r.status_code == 415
    r = client.post("/api/watermark/video", files={"file": ("a.mp4", b"not a video at all", "video/mp4")})
    assert r.status_code == 400 and "could not be read" in r.json()["detail"]
    src = tmp_path / "in.mp4"
    make_video(src, audio=False)
    monkeypatch.setattr(config, "MAX_VIDEO_SECONDS", 2)
    r = client.post("/api/watermark/video", files={"file": ("a.mp4", src.read_bytes(), "video/mp4")})
    assert r.status_code == 400 and "2 seconds" in r.json()["detail"]
    monkeypatch.setattr(config, "MAX_VIDEO_BYTES", 1000)
    r = client.post("/api/watermark/video", files={"file": ("a.mp4", src.read_bytes(), "video/mp4")})
    assert r.status_code == 413
    assert list(STATE["jobs"].base.iterdir()) == []  # rejected uploads leave no files


def test_api_unknown_job_and_bad_ids(client):
    assert client.get("/api/watermark/jobs/" + "0" * 32).status_code == 404
    assert client.get("/api/watermark/jobs/../../etc/passwd").status_code == 404
    assert client.get("/api/watermark/jobs/abc/result").status_code == 404


def test_rate_limit(client, monkeypatch):
    monkeypatch.setattr(config, "RATE_LIMIT_IMAGES", 2)
    codes = [client.post("/api/watermark/image", files={"file": ("a.png", png_bytes(photo()), "image/png")}).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
