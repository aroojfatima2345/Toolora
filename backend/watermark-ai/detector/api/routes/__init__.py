"""HTTP routes, one file per area."""
from . import health, image, video

routers = [health.router, image.router, video.router]
