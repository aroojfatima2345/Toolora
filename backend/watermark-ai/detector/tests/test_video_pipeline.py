"""Video pipeline on a real encoded video (needs ffmpeg + ffprobe)."""
import threading
import time

import cv2
import numpy as np
import pytest

from api.ml import Box, Detector, OpenCvInpainter
from api.video import VideoProcessor, ffmpeg_available, probe
from api.video.regions import Region, build_tracks
from fakes import FakeYolo
from video_fixtures import DARK_BOX, END_FROM, FPS, H, N, W, clean_frame, make_video, read_frames, streams

pytestmark = pytest.mark.skipif(not ffmpeg_available(), reason="ffmpeg not installed")


@pytest.fixture(scope="module")
def processed(tmp_path_factory):
    d = tmp_path_factory.mktemp("vid")
    src = d / "in.mp4"
    make_video(src)
    events = []
    proc = VideoProcessor(Detector(FakeYolo()), OpenCvInpainter(), lambda ph, pct, ex: events.append((ph, pct)), threading.Event())
    t = time.perf_counter()
    out, result = proc.run(src, d)
    return src, out, result, events, time.perf_counter() - t


def test_output_keeps_resolution_fps_frames_duration_and_audio(processed):
    src, out, result, _, _ = processed
    a, b = probe(src), probe(out)
    assert (b.width, b.height) == (W, H)
    assert b.fps == FPS
    assert b.frames == a.frames == N
    assert abs(b.duration - a.duration) < 0.1
    audio = [s for s in streams(out) if s["codec_type"] == "audio"]
    assert audio and abs(float(audio[0]["duration"]) - N / float(FPS)) < 0.15


def test_white_watermarks_gone_in_every_frame_including_the_end(processed):
    _, out, _, _, _ = processed
    frames = read_frames(out)
    assert len(frames) == N
    white = [(cv2.inRange(f, (245, 245, 245), (255, 255, 255)) > 0).sum() for f in frames]
    worst = int(np.argmax(white))
    assert max(white) < 40, f"frame {worst} still has {white[worst]} white pixels"
    # specifically the last second, where @end_user appears
    assert max(white[END_FROM:]) < 40


def test_dark_mark_missed_by_model_is_found_by_static_overlay_detector(processed):
    src, out, result, _, _ = processed
    frames = read_frames(out)
    x1, y1, x2, y2 = DARK_BOX
    dark = [(f[y1:y2, x1:x2].max(axis=2) < 45).sum() for f in frames]
    src_dark = [(f[y1:y2, x1:x2].max(axis=2) < 45).sum() for f in read_frames(src)]
    assert min(src_dark) > 300  # it really is there in the input
    assert max(dark) < 30, f"dark mark still visible: {max(dark)} px"


def test_rest_of_picture_untouched(processed):
    src, out, _, _, _ = processed
    a, b = read_frames(src), read_frames(out)
    # bottom-left quarter has no watermark at any time
    region = (slice(H * 3 // 4, H - 120), slice(0, W // 3))
    diff = np.abs(a[:, region[0], region[1]].astype(int) - b[:, region[0], region[1]].astype(int)).mean()
    assert diff < 3.0, diff


def test_no_flicker_on_still_marks(processed):
    """Repaired pixels of the still center mark must change smoothly between frames,
    no more than the background itself changes."""
    src, out, _, _, _ = processed
    a, b = read_frames(src).astype(int), read_frames(out).astype(int)
    ys, xs = slice(H // 2 - 45, H // 2 + 15), slice(W // 2 - 150, W // 2 + 150)
    bg_change = np.abs(np.diff(a[:, ys, xs], axis=0)).mean()
    out_change = np.abs(np.diff(b[:, ys, xs], axis=0)).mean()
    assert out_change < bg_change * 1.5 + 2, (out_change, bg_change)


def test_progress_reports_all_phases(processed):
    _, _, result, events, _ = processed
    phases = [p for p, _ in events]
    for ph in ("analyzing", "rendering", "done"):
        assert ph in phases
    assert result.repaired_frames == N  # the still center mark is in every frame


def test_clean_video_reports_no_watermark(tmp_path):
    src = tmp_path / "clean.mp4"
    make_video(src, clean_frame, audio=False)
    proc = VideoProcessor(Detector(FakeYolo()), OpenCvInpainter(), lambda *a: None, threading.Event())
    with pytest.raises(Exception, match="No watermark"):
        proc.run(src, tmp_path)


def test_moving_marks_covered_on_every_frame_even_with_missed_samples():
    pos = lambda f: 10 + f * 5  # moves 25 px between samples
    samples = [(f, [Box(pos(f), 100, pos(f) + 50, 130, 1, "text", 0.9)]) for f in range(0, 60, 5)]
    samples[4] = (20, [])  # detector missed one sample
    regions = build_tracks(samples, 5, 70)
    for f in range(0, 61):  # every frame, including around the missed sample
        covered = any(
            (b := r.box_at(f)) and b[0] <= pos(f) and b[2] >= pos(f) + 50 and b[1] <= 100 and b[3] >= 130
            for r in regions
        )
        assert covered, f


def test_still_mark_with_flicker_becomes_one_region():
    samples = [(f, [Box(100, 100, 200, 140, 1, "text", 0.9)] if f % 15 else []) for f in range(0, 90, 5)]
    regions = build_tracks(samples, 5, 100)
    assert len(regions) == 1 and regions[0].start == 0 and regions[0].end == 90


def test_region_static_box():
    r = Region(1, 2, 3, 4, 10, 20)
    assert r.box_at(9) is None and r.box_at(10) == (1, 2, 3, 4) and r.box_at(21) is None
