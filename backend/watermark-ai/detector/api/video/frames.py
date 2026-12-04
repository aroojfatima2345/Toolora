"""Stream frames in and out of ffmpeg; the video never sits in RAM."""
from __future__ import annotations

import logging
import subprocess
from pathlib import Path

import numpy as np

from .. import config
from .probe import VideoInfo

log = logging.getLogger("watermark.video")


class FrameReader:
    """Streams decoded BGR frames from ffmpeg without loading the video into RAM."""

    def __init__(self, path: Path, info: VideoInfo, procs: list):
        self.size = info.width * info.height * 3
        self.shape = (info.height, info.width, 3)
        cmd = [
            "ffmpeg", "-v", "error", "-nostdin", "-i", str(path),
            "-map", "0:v:0", "-fps_mode", "passthrough",
            "-vf", f"scale={info.width}:{info.height}",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "-",
        ]
        self.proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=self.size * 2)
        procs.append(self.proc)

    def __iter__(self):
        while True:
            buf = self.proc.stdout.read(self.size)
            if len(buf) < self.size:
                break
            yield np.frombuffer(buf, np.uint8).reshape(self.shape).copy()

    def close(self):
        try:
            self.proc.stdout.close()
        except Exception:  # pragma: no cover
            pass
        self.proc.kill() if self.proc.poll() is None else None
        self.proc.wait()


class FrameWriter:
    """Encodes frames with ffmpeg (H.264) and muxes the original audio."""

    MP4_AUDIO = {"aac", "mp3", "alac", "ac3", "eac3", "opus", "flac"}

    def __init__(self, out: Path, info: VideoInfo, audio_source: Path, procs: list):
        even_w, even_h = info.width + info.width % 2, info.height + info.height % 2
        cmd = [
            "ffmpeg", "-v", "error", "-nostdin", "-y",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{info.width}x{info.height}",
            "-r", f"{info.fps.numerator}/{info.fps.denominator}", "-i", "-",
        ]
        if info.has_audio:
            cmd += ["-i", str(audio_source), "-map", "0:v:0", "-map", "1:a:0"]
        else:
            cmd += ["-map", "0:v:0"]
        if (even_w, even_h) != (info.width, info.height):
            # H.264 4:2:0 needs even sizes: pad by one pixel, never scale.
            cmd += ["-vf", f"pad={even_w}:{even_h}:0:0"]
        cmd += [
            "-c:v", "libx264", "-preset", config.VIDEO_PRESET, "-crf", str(config.VIDEO_CRF),
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        ]
        if info.has_audio:
            cmd += ["-c:a", "copy"] if info.audio_codec in self.MP4_AUDIO else ["-c:a", "aac", "-b:a", "192k"]
        cmd += [str(out)]
        self.proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
        procs.append(self.proc)
        self.count = 0

    def write(self, frame: np.ndarray):
        self.proc.stdin.write(frame.tobytes())
        self.count += 1

    def close(self):
        self.proc.stdin.close()
        err = self.proc.stderr.read()
        if self.proc.wait() != 0:
            log.error("ffmpeg encode failed: %s", err.decode(errors="replace")[-2000:])
            raise RuntimeError("encoding failed")
