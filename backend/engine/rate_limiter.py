"""Process-local abuse controls: per-client-IP token-bucket rate limiting
and a global scan-concurrency guard.

IMPORTANT: these are in-memory, single-process controls. They protect a
single uvicorn worker; they are NOT distributed rate limiting and will not
coordinate across multiple workers/replicas.
"""
import math
import os
import time
from typing import Dict, Optional, Tuple

DEFAULT_SCAN_RATE_PER_MINUTE = 30
DEFAULT_SCAN_BURST = 10
DEFAULT_MAX_CONCURRENT_SCANS = 4
DEFAULT_MAX_TRACKED_KEYS = 10_000


def _env_int(name: str, fallback: int) -> int:
    try:
        return int(os.environ.get(name, fallback))
    except (TypeError, ValueError):
        return fallback


def _env_float(name: str, fallback: float) -> float:
    try:
        return float(os.environ.get(name, fallback))
    except (TypeError, ValueError):
        return fallback


class TokenBucketLimiter:
    """Classic token bucket: `capacity` burst, refilled at rate_per_second.

    ``allow(key)`` returns (allowed, retry_after_seconds). State is kept in
    a bounded dict; when ``max_keys`` is reached the oldest-touched buckets
    are evicted so memory cannot grow without bound.
    """

    def __init__(
        self,
        rate_per_minute: float,
        burst: Optional[int] = None,
        max_keys: int = DEFAULT_MAX_TRACKED_KEYS,
        clock=None,
    ):
        self.rate_per_second = rate_per_minute / 60.0
        self.capacity = float(burst if burst is not None else rate_per_minute)
        self.max_keys = max_keys
        self._clock = clock or time.monotonic
        self._buckets: Dict[str, Tuple[float, float]] = {}

    def allow(self, key: str) -> Tuple[bool, int]:
        now = self._clock()
        tokens, last = self._buckets.get(key, (self.capacity, now))
        tokens = min(self.capacity, tokens + (now - last) * self.rate_per_second)

        if tokens >= 1.0:
            self._buckets[key] = (tokens - 1.0, now)
            self._evict_if_needed()
            return True, 0

        retry_after = max(1, math.ceil((1.0 - tokens) / self.rate_per_second))
        self._buckets[key] = (tokens, now)
        self._evict_if_needed()
        return False, retry_after

    def _evict_if_needed(self) -> None:
        if len(self._buckets) <= self.max_keys:
            return
        # Drop the least-recently-refreshed quarter of buckets.
        ordered = sorted(self._buckets.items(), key=lambda kv: kv[1][1])
        for key, _ in ordered[: max(1, len(ordered) // 4)]:
            del self._buckets[key]

    @property
    def tracked_keys(self) -> int:
        return len(self._buckets)


class ConcurrencyGuard:
    """Non-blocking global concurrency cap.

    ``try_acquire`` fails immediately when the limit is reached — excess
    requests are rejected rather than queued, so waiting work cannot
    accumulate without bound. Safe without locks because check+increment
    contains no await points (single event loop).
    """

    def __init__(self, limit: int):
        self._limit = max(1, limit)
        self._active = 0

    def try_acquire(self) -> bool:
        if self._active >= self._limit:
            return False
        self._active += 1
        return True

    def release(self) -> None:
        self._active = max(0, self._active - 1)

    @property
    def active(self) -> int:
        return self._active

    @property
    def limit(self) -> int:
        return self._limit


def _trusted_proxies() -> set:
    raw = os.environ.get("HEXASHIELD_TRUSTED_PROXIES", "127.0.0.1,::1")
    return {p.strip() for p in raw.split(",") if p.strip()}


def _trusted_proxy_hops() -> int:
    return max(1, _env_int("HEXASHIELD_TRUSTED_PROXY_HOPS", 1))


def resolve_client_ip(request) -> str:
    """Best-effort client IP for rate-limit keying.

    ``X-Forwarded-For`` is honored ONLY when the direct peer is a configured
    trusted proxy (our Next.js route sets it). Within the header we select
    the entry ``TRUSTED_PROXY_HOPS`` positions from the right — the value the
    nearest trusted proxy actually observed — so client-supplied leftmost
    entries cannot spoof the rate-limit identity. A client hitting the API
    directly cannot inject the header at all.
    """
    peer = request.client.host if request.client else "unknown"
    if peer in _trusted_proxies():
        xff = request.headers.get("x-forwarded-for")
        if xff:
            entries = [e.strip() for e in xff.split(",") if e.strip()]
            idx = len(entries) - _trusted_proxy_hops()
            if 0 <= idx < len(entries):
                return entries[idx][:64]
    return peer


_scan_limiter: Optional[TokenBucketLimiter] = None
_scan_guard: Optional[ConcurrencyGuard] = None


def get_rate_limiter() -> TokenBucketLimiter:
    global _scan_limiter
    if _scan_limiter is None:
        _scan_limiter = TokenBucketLimiter(
            rate_per_minute=_env_float("HEXASHIELD_SCAN_RATE_PER_MINUTE", DEFAULT_SCAN_RATE_PER_MINUTE),
            burst=_env_int("HEXASHIELD_SCAN_RATE_BURST", DEFAULT_SCAN_BURST),
            max_keys=_env_int("HEXASHIELD_RATE_LIMIT_MAX_KEYS", DEFAULT_MAX_TRACKED_KEYS),
        )
    return _scan_limiter


def get_concurrency_guard() -> ConcurrencyGuard:
    global _scan_guard
    if _scan_guard is None:
        _scan_guard = ConcurrencyGuard(
            _env_int("HEXASHIELD_SCAN_MAX_CONCURRENT", DEFAULT_MAX_CONCURRENT_SCANS)
        )
    return _scan_guard


def reset_singletons() -> None:
    """Test hook: clear cached singletons."""
    global _scan_limiter, _scan_guard
    _scan_limiter = None
    _scan_guard = None
