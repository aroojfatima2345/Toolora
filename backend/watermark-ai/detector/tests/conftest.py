"""Shared pytest fixtures."""
import pytest
from fastapi.testclient import TestClient

from api import config
from api.main import app
from api.ml import Detector, OpenCvInpainter
from api.state import STATE
from fakes import FakeYolo


@pytest.fixture
def client(monkeypatch):
    """The real app with the fake detector and the OpenCV inpainter injected."""
    monkeypatch.setattr(config, "RATE_LIMIT_VIDEOS", 100)
    STATE.clear()
    STATE["detector"] = Detector(FakeYolo())
    STATE["inpainter"] = OpenCvInpainter()
    with TestClient(app) as c:
        yield c
    STATE.clear()
