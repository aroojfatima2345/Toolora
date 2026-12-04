"""Synthetic test video mirroring the earlier failing case (576x1024, 29.97 fps)
with audio. Over a moving background it contains:
  * a still white "@username" in the center for the whole clip,
  * a white "LOGO" that moves across the frame,
  * a white "@end_user" that only appears in the LAST second,
  * a DARK "MARK" in the top corner that the fake detector cannot see
    (only the model-free still-overlay detector can find it).
"""
import json
import subprocess
from fractions import Fraction

import cv2
import numpy as np

W, H, FPS = 576, 1024, Fraction(30000, 1001)
SECONDS = 4
N = int(SECONDS * FPS)  # 119 frames
END_FROM = N - int(FPS)  # last second
DARK_BOX = (40, 40, 200, 100)


def background(i):
    yy, xx = np.mgrid[0:H, 0:W]
    shift = i * 9
    b = 120 + 70 * np.sin((xx + shift) / 23.0) * np.cos((yy - shift) / 31.0)
    g = 130 + 60 * np.sin((yy + shift) / 17.0)
    r = 140 + 60 * np.cos((xx - yy + shift) / 29.0)
    img = np.dstack([b, g, r]).clip(70, 225).astype(np.uint8)
    cv2.circle(img, ((i * 13) % W, (i * 7) % H), 80, (90, 200, 110), -1)
    return img


def moving_xy(i):
    return 40 + (i * 4) % (W - 200), 300 + (i * 2) % 300


def clean_frame(i):
    return background(i)


def marked_frame(i):
    img = background(i)
    cv2.putText(img, "@username", (W // 2 - 150, H // 2), cv2.FONT_HERSHEY_SIMPLEX, 1.5, (255, 255, 255), 3, cv2.LINE_AA)
    x, y = moving_xy(i)
    cv2.putText(img, "LOGO", (x, y), cv2.FONT_HERSHEY_DUPLEX, 1.3, (255, 255, 255), 3, cv2.LINE_AA)
    if i >= END_FROM:
        cv2.putText(img, "@end_user", (W - 260, H - 60), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (255, 255, 255), 3, cv2.LINE_AA)
    cv2.putText(img, "MARK", (DARK_BOX[0] + 10, DARK_BOX[3] - 15), cv2.FONT_HERSHEY_DUPLEX, 1.4, (20, 20, 20), 4, cv2.LINE_AA)
    return img


def make_video(path, frame_fn=marked_frame, audio=True):
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30000/1001", "-i", "-"]
    if audio:
        cmd += ["-f", "lavfi", "-i", f"sine=frequency=440:duration={N / float(FPS):.3f}", "-c:a", "aac", "-shortest"]
    cmd += ["-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", "-pix_fmt", "yuv444p", str(path)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(N):
        p.stdin.write(frame_fn(i).tobytes())
    p.stdin.close()
    assert p.wait() == 0


def read_frames(path):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(out, np.uint8).reshape(-1, H, W, 3)


def streams(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", str(path)],
                         capture_output=True, check=True).stdout
    return json.loads(out)["streams"]
