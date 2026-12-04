"""Read video facts with ffprobe and check them against the upload limits."""
from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path

from .. import config
from ..errors import VideoError


@dataclass
class VideoInfo:
    width: int
    height: int
    fps: Fraction
    duration: float
    frames: int
    has_audio: bool
    audio_codec: str | None
    video_codec: str

    def public(self) -> dict:
        return {
            "width": self.width,
            "height": self.height,
            "fps": round(float(self.fps), 3),
            "duration": round(self.duration, 3),
            "frames": self.frames,
            "has_audio": self.has_audio,
        }


def ffmpeg_available() -> bool:
    return bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))


def _fraction(text: str | None) -> Fraction | None:
    try:
        f = Fraction(text or "0")
        return f if f > 0 else None
    except (ValueError, ZeroDivisionError):
        return None


def probe(path: Path) -> VideoInfo:
    cmd = ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", str(path)]
    try:
        out = subprocess.run(cmd, capture_output=True, timeout=60, check=True).stdout
        data = json.loads(out or b"{}")
    except (subprocess.SubprocessError, json.JSONDecodeError):
        raise VideoError("This file could not be read as a video. It may be corrupted.") from None

    streams = data.get("streams", [])
    v = next((s for s in streams if s.get("codec_type") == "video" and not s.get("disposition", {}).get("attached_pic")), None)
    if not v:
        raise VideoError("No video track was found in this file.")
    a = next((s for s in streams if s.get("codec_type") == "audio"), None)

    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    rotation = 0
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd:
            rotation = int(float(sd["rotation"]))
    rotation = int(float((v.get("tags") or {}).get("rotate", rotation)))
    if abs(rotation) % 180 == 90:  # ffmpeg auto-rotates while decoding
        w, h = h, w

    fps = _fraction(v.get("avg_frame_rate")) or _fraction(v.get("r_frame_rate"))
    if not fps or fps > 240:
        fps = _fraction(v.get("r_frame_rate")) or Fraction(30)
    duration = float(v.get("duration") or data.get("format", {}).get("duration") or 0)
    frames = int(v.get("nb_frames") or 0) or int(round(duration * float(fps)))

    if w < 16 or h < 16 or duration <= 0:
        raise VideoError("This file could not be read as a video. It may be corrupted.")
    return VideoInfo(w, h, fps, duration, max(1, frames), bool(a), (a or {}).get("codec_name"), v.get("codec_name", ""))


def validate(info: VideoInfo) -> None:
    if info.duration > config.MAX_VIDEO_SECONDS + 0.5:
        raise VideoError(f"The video must be {int(config.MAX_VIDEO_SECONDS)} seconds or shorter.")
    if max(info.width, info.height) > config.MAX_VIDEO_SIDE:
        raise VideoError(
            f"The video resolution must be {config.MAX_VIDEO_SIDE}px or less on the long side (1080p). "
            "Please export a smaller version and try again."
        )
