"""Loads YOLO and LaMa once per process (GPU used automatically when present)."""
import logging

from .. import config
from .detector import Detector
from .inpainters import LamaInpainter, OpenCvInpainter

log = logging.getLogger("watermark")


def load_models():
    """Load YOLO + LaMa exactly once per process. Uses the GPU automatically when present."""
    try:
        import torch

        torch.set_num_threads(config.TORCH_THREADS)
    except Exception:  # torch is a dependency of both models; ignore if missing in tests
        pass

    from ultralytics import YOLO

    if not config.MODEL_PATH.exists():
        raise RuntimeError(f"YOLO model not found at {config.MODEL_PATH}. Copy best.pt there or set MODEL_PATH.")
    model = YOLO(str(config.MODEL_PATH))
    detector = Detector(model)
    log.info("YOLO loaded: %s classes=%s", config.MODEL_PATH.name, detector.names)

    try:
        from simple_lama_inpainting import SimpleLama

        inpainter = LamaInpainter(SimpleLama())
    except Exception as exc:  # pragma: no cover
        log.warning("SimpleLama unavailable (%s) – falling back to OpenCV inpainting (lower quality)", exc)
        inpainter = OpenCvInpainter()
    log.info("inpainter: %s", inpainter.name)
    return detector, inpainter
