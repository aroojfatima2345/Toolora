"""Model wrappers: YOLO detection, LaMa / OpenCV inpainting, loading."""
from .boxes import Box
from .detector import Detector
from .inpainters import LamaInpainter, OpenCvInpainter

__all__ = ["Box", "Detector", "LamaInpainter", "OpenCvInpainter"]
