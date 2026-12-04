"""YOLO and LaMa are shared by image requests and the video worker thread.
Neither is guaranteed thread-safe, so every model call takes this lock."""
import threading

MODEL_LOCK = threading.RLock()
