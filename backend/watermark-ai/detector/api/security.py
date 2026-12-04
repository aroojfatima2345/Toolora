"""Abuse protection: client IP (proxy-aware) and a sliding-window rate limit per IP."""
import time

from fastapi import HTTPException, Request

from . import config
from .state import STATE


def client_ip(request: Request) -> str:
    if config.TRUST_PROXY:
        fwd = request.headers.get("x-forwarded-for")
        if fwd:
            return fwd.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(request: Request, kind: str, limit: int):
    """Sliding-window limit per IP and kind (image / video)."""
    if limit <= 0:
        return
    now = time.time()
    q = STATE["hits"][(client_ip(request), kind)]
    while q and now - q[0] > config.RATE_LIMIT_WINDOW:
        q.popleft()
    if len(q) >= limit:
        retry = int(config.RATE_LIMIT_WINDOW - (now - q[0])) + 1
        raise HTTPException(429, "Too many requests. Please wait a while and try again.", headers={"Retry-After": str(retry)})
    q.append(now)
