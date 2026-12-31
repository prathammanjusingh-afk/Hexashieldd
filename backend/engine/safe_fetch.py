"""SSRF-hardened outbound HTTP fetch for the scan engine.

Every request goes through the centralized validator in
``engine.url_validator``:

- scheme / hostname / port allowlists are enforced per hop
- the hostname is resolved and EVERY returned IP is validated
- the TCP+TLS connection is pinned to a validated IP address
  (``sni_hostname`` extension keeps TLS verification against the real
  hostname), closing the DNS-rebinding TOCTOU window
- redirects are followed manually (max ``MAX_REDIRECTS``) and every hop
  is re-validated — a public URL cannot bounce the scanner to an
  internal address
- response bodies are capped at ``MAX_RESPONSE_BYTES``
- one overall deadline bounds the entire redirect chain
"""
import asyncio
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional
from urllib.parse import urljoin, urlparse

import httpx

from engine import url_validator as uv

MAX_REDIRECTS = 5
MAX_RESPONSE_BYTES = 1_048_576  # 1 MiB
USER_AGENT = "HexaShield-Defensive-Scanner/1.0"
REDIRECT_STATUSES = {301, 302, 303, 307, 308}


class FetchError(Exception):
    """Outbound fetch failed (network error, blocked target, timeout)."""


@dataclass
class FetchResult:
    status_code: int
    headers: Dict[str, str]
    body: bytes
    final_url: str
    redirect_count: int
    truncated: bool = False
    # Raw Set-Cookie header values, one per cookie. ``headers`` collapses
    # duplicate keys (last wins), which corrupts cookie analysis — this list
    # preserves every Set-Cookie header exactly as sent.
    set_cookie_headers: List[str] = field(default_factory=list)


def _authority(hostname: str, port: int, scheme: str) -> str:
    host = f"[{hostname}]" if ":" in hostname else hostname
    if port == uv.DEFAULT_PORTS[scheme]:
        return host
    return f"{host}:{port}"


def _pinned_url(parsed, ip: str) -> str:
    """Rewrite the URL to connect to a validated IP literal."""
    scheme = parsed.scheme
    port = parsed.port or uv.DEFAULT_PORTS[scheme]
    ip_host = f"[{ip}]" if ":" in ip else ip
    netloc = ip_host if port == uv.DEFAULT_PORTS[scheme] else f"{ip_host}:{port}"
    url = f"{scheme}://{netloc}{parsed.path or '/'}"
    if parsed.query:
        url += f"?{parsed.query}"
    return url


async def _resolve(hostname: str, port: int) -> List[str]:
    try:
        return await asyncio.to_thread(uv.resolve_validated_ips, hostname, port)
    except uv.SSRFValidationError as exc:
        raise FetchError(str(exc)) from exc


async def _request_hop(
    client: httpx.AsyncClient,
    url: str,
    timeout: float,
) -> FetchResult:
    """Validate ``url`` and issue one GET pinned to a validated IP."""
    target = uv.validate_scan_url(url)
    if not target.ok:
        raise FetchError(target.error or "Target URL failed validation.")

    ips = await _resolve(target.hostname, target.port)
    last_exc: Optional[Exception] = None

    for ip in ips:
        parsed = urlparse(target.url)
        pinned = _pinned_url(parsed, ip)
        headers = {
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Encoding": "identity",
            "Host": _authority(target.hostname, target.port, target.scheme),
        }
        extensions = (
            {"sni_hostname": target.hostname}
            if target.scheme == "https"
            else None
        )
        request_kwargs = {"headers": headers}
        if extensions:
            request_kwargs["extensions"] = extensions

        try:
            async with client.stream(
                "GET", pinned, timeout=httpx.Timeout(timeout), **request_kwargs
            ) as resp:
                chunks: List[bytes] = []
                size = 0
                truncated = False
                async for chunk in resp.aiter_bytes():
                    remaining = MAX_RESPONSE_BYTES - size
                    if remaining <= 0:
                        truncated = True
                        break
                    if len(chunk) > remaining:
                        chunks.append(chunk[:remaining])
                        size += remaining
                        truncated = True
                        break
                    chunks.append(chunk)
                    size += len(chunk)
                body = b"".join(chunks)
                # httpx.Headers supports get_list; plain-dict fakes (tests)
                # fall back to a single-value lookup.
                if hasattr(resp.headers, "get_list"):
                    cookie_headers = resp.headers.get_list("set-cookie")
                else:
                    single = resp.headers.get("set-cookie")
                    cookie_headers = [single] if single else []
                return FetchResult(
                    status_code=resp.status_code,
                    headers={k.lower(): v for k, v in resp.headers.items()},
                    body=body,
                    final_url=target.url,
                    redirect_count=0,
                    truncated=truncated,
                    set_cookie_headers=cookie_headers,
                )
        except httpx.HTTPError as exc:
            last_exc = exc
            continue  # try the next validated IP

    raise FetchError(f"Failed to reach target: {last_exc}")


async def safe_fetch(
    start_url: str,
    timeout_s: float,
    max_redirects: int = MAX_REDIRECTS,
) -> FetchResult:
    """Fetch ``start_url`` with full SSRF validation on every hop.

    Returns the final (non-redirect) response. Raises FetchError on any
    failure including blocked redirect targets and deadline exhaustion.
    """
    deadline = time.monotonic() + timeout_s
    current_url = start_url
    redirects = 0

    async with httpx.AsyncClient(follow_redirects=False, verify=True) as client:
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise FetchError("Scan timed out while fetching target.")

            result = await _request_hop(client, current_url, remaining)

            location = result.headers.get("location")
            is_redirect = (
                result.status_code in REDIRECT_STATUSES and bool(location)
            )
            if not is_redirect:
                result.final_url = result.final_url or current_url
                result.redirect_count = redirects
                return result

            if redirects >= max_redirects:
                raise FetchError(
                    f"Too many redirects (>{max_redirects}) — refusing to follow."
                )

            try:
                current_url = uv.validate_redirect_target(current_url, location)
            except uv.SSRFValidationError as exc:
                raise FetchError(str(exc)) from exc
            redirects += 1
