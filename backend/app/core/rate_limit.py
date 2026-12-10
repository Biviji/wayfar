"""Limits on the routes a bot would hammer: sign-up, log-in, password reset (per address) and
invites (per account). They stop password guessing across many accounts, and stop Wayfar
being used to send floods of email to people who never asked for it.

Counted in memory, per API process: with WEB_CONCURRENCY=2 a client gets up to twice the
limit, which is fine for this purpose and needs no Redis. On in production only (RATE_LIMITS
turns them on or off anywhere), so tests can make many accounts from one machine.
"""

import threading
import time
from collections import deque
from collections.abc import Callable

from fastapi import Request

from app.core.config import get_settings
from app.core.errors import ApiError

_lock = threading.Lock()
_hits: dict[tuple[str, str], deque[float]] = {}
MAX_KEYS = 100_000  # a flood of addresses can't grow memory without end


def enabled() -> bool:
    s = get_settings()
    return s.rate_limits if s.rate_limits is not None else s.env == "prod"


def hit(name: str, key: str, limit: int, seconds: int) -> None:
    """Count one request for (name, key); refuse with 429 past `limit` within `seconds`."""
    if not enabled():
        return
    now = time.monotonic()
    with _lock:
        if len(_hits) > MAX_KEYS:
            _hits.clear()
        times = _hits.setdefault((name, key), deque())
        while times and times[0] <= now - seconds:
            times.popleft()
        if len(times) >= limit:
            wait = max(1, int(times[0] + seconds - now) + 1)
            minutes = -(-wait // 60)
            raise ApiError(
                429,
                "too_many_requests",
                f"Too many tries. Try again in {minutes} minute{'s' if minutes != 1 else ''}.",
                headers={"Retry-After": str(wait)},
            )
        times.append(now)


def client_ip(request: Request) -> str:
    # behind Caddy and the website, uvicorn (--proxy-headers) puts the visitor's address here
    return request.client.host if request.client else "unknown"


def per_ip(name: str, limit: int, seconds: int) -> Callable[[Request], None]:
    """A route dependency: `dependencies=[Depends(per_ip("login", 20, 900))]`."""

    def dependency(request: Request) -> None:
        hit(name, client_ip(request), limit, seconds)

    return dependency


def reset() -> None:
    """Forget all counts (tests)."""
    with _lock:
        _hits.clear()
