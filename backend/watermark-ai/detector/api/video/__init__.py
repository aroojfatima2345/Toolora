"""Video watermark removal: probe → analyse every part of the video → repair
every frame → verify → encode with the original audio.

Why earlier attempts left watermarks visible (e.g. a center mark and a
username near the end of a 1,379-frame clip):
  * detection ran on one or a few frames, so marks that appear later, move,
    or are faint in the first frame were never in the mask;
  * the image model alone misses some overlays.

This module:
  1. streams the whole video once (ffmpeg → raw frames, never all in RAM) and
     runs YOLO on VIDEO_SAMPLE_FPS frames per second across the entire clip;
  2. links detections into tracks: still marks become fixed regions for the
     span they are visible, moving marks are interpolated frame by frame;
  3. adds a model-free detector for overlays that stay still while the
     picture moves (edges present in ≥90 % of frames in a few-second window),
     which catches text the model was never trained on;
  4. repairs EVERY frame whose time falls inside a region's span, reusing or
     blending the previous repaired pixels when the surrounding area has not
     changed (no flicker, much faster);
  5. scans the finished video again and repairs anything still detected;
  6. encodes H.264 at the original size and frame rate and copies the
     original audio track (re-encoded to AAC only if MP4 cannot hold it).
"""
from .probe import VideoInfo, ffmpeg_available, probe, validate
from .processor import VideoProcessor, VideoResult

__all__ = ["VideoInfo", "VideoProcessor", "VideoResult", "ffmpeg_available", "probe", "validate"]
