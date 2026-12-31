"""Centralized SSRF protection layer for all outbound scan traffic.

Every hostname the scanner connects to must pass through
``resolve_validated_ips`` / ``validate_scan_url``. ALL resolved addresses
(A and AAAA) are checked — if any single resolved IP falls inside a
prohibited range the entire target is rejected, so a mixed public/private
DNS answer cannot be used to reach internal infrastructure.

IPv6 transition mechanisms that embed an IPv4 address
(IPv4-mapped ::ffff:0:0/96, 6to4 2002::/16, Teredo 2001::/32, NAT64
64:ff9b::/96) are unwrapped and the embedded IPv4 is validated too.
"""
import ipaddress
import socket
from typing import List, NamedTuple, Optional
from urllib.parse import urlparse

ALLOWED_SCHEMES = {"http", "https"}
ALLOWED_PORTS = {80, 443, 8080, 8443}
DEFAULT_PORTS = {"http": 80, "https": 443}

# Hostnames that must never be scanned regardless of resolution.
BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "ip6-localhost",
    "ip6-loopback",
    "broadcasthost",
}
BLOCKED_HOST_SUFFIXES = (
    ".localhost",
    ".local",
    ".internal",
    ".lan",
    ".home",
    ".home.arpa",
    ".corp",
    ".intranet",
    ".localdomain",
    ".test",
    ".example",
    ".invalid",
)

BLOCKED_IPV4_NETWORKS = [
    ipaddress.ip_network("0.0.0.0/8"),        # "this" network / unspecified
    ipaddress.ip_network("10.0.0.0/8"),       # RFC 1918
    ipaddress.ip_network("100.64.0.0/10"),    # CGNAT shared address space
    ipaddress.ip_network("127.0.0.0/8"),      # loopback
    ipaddress.ip_network("169.254.0.0/16"),   # link-local (cloud metadata)
    ipaddress.ip_network("172.16.0.0/12"),    # RFC 1918
    ipaddress.ip_network("192.0.0.0/24", ),   # IETF protocol assignments
    ipaddress.ip_network("192.0.2.0/24"),     # TEST-NET-1 (documentation)
    ipaddress.ip_network("192.88.99.0/24"),   # 6to4 relay anycast (deprecated)
    ipaddress.ip_network("192.168.0.0/16"),   # RFC 1918
    ipaddress.ip_network("198.18.0.0/15"),    # benchmarking
    ipaddress.ip_network("198.51.100.0/24"),  # TEST-NET-2
    ipaddress.ip_network("203.0.113.0/24"),   # TEST-NET-3
    ipaddress.ip_network("224.0.0.0/4"),      # multicast
    ipaddress.ip_network("240.0.0.0/4"),      # reserved (incl. broadcast)
]

BLOCKED_IPV6_NETWORKS = [
    ipaddress.ip_network("::/128"),           # unspecified
    ipaddress.ip_network("::1/128"),          # loopback
    ipaddress.ip_network("64:ff9b:1::/48"),   # NAT64 local-use
    ipaddress.ip_network("100::/64"),         # discard-only
    ipaddress.ip_network("2001:db8::/32"),    # documentation
    ipaddress.ip_network("fc00::/7"),         # unique local
    ipaddress.ip_network("fe80::/10"),        # link-local
    ipaddress.ip_network("fec0::/10"),        # site-local (deprecated)
    ipaddress.ip_network("ff00::/8"),         # multicast
]

NAT64_WELL_KNOWN_PREFIX = ipaddress.ip_network("64:ff9b::/96")


class SSRFValidationError(ValueError):
    """Raised when a target URL/host/IP fails SSRF validation."""


class TargetValidation(NamedTuple):
    ok: bool
    url: str                 # normalized absolute URL (credentials stripped)
    hostname: str            # normalized hostname (lowercase, IDNA, no trailing dot)
    port: int
    scheme: str
    ips: List[str]           # every validated resolved IP, in resolver order
    error: Optional[str] = None


def _embedded_ipv4_addrs(ip: ipaddress.IPv6Address) -> List[ipaddress.IPv4Address]:
    """Return IPv4 addresses embedded in IPv6 transition/translation forms."""
    embedded: List[ipaddress.IPv4Address] = []
    if ip.ipv4_mapped is not None:
        embedded.append(ip.ipv4_mapped)
    if ip.sixtofour is not None:
        embedded.append(ip.sixtofour)
    if ip.teredo is not None:
        embedded.extend(ip.teredo)
    if ip in NAT64_WELL_KNOWN_PREFIX:
        embedded.append(ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF))
    return embedded


def is_blocked_ip(ip_str: str) -> bool:
    """True if the IP literal (v4 or v6) is prohibited for outbound scans."""
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True  # unparseable -> treat as unsafe

    if isinstance(ip, ipaddress.IPv4Address):
        return any(ip in net for net in BLOCKED_IPV4_NETWORKS)

    # IPv6: block the address itself and every embedded IPv4 transition form.
    if any(ip in net for net in BLOCKED_IPV6_NETWORKS):
        return True
    return any(is_blocked_ip(str(v4)) for v4 in _embedded_ipv4_addrs(ip))


def _is_blocked_hostname(hostname: str) -> bool:
    return (
        hostname in BLOCKED_HOSTNAMES
        or hostname.endswith(BLOCKED_HOST_SUFFIXES)
    )


def resolve_validated_ips(hostname: str, port: int = 0) -> List[str]:
    """Resolve ``hostname`` and return ALL validated IP addresses.

    Raises SSRFValidationError if resolution fails or ANY resolved address
    is prohibited. Dedupes while preserving resolver order.
    """
    # Literal IP in the hostname position needs no DNS lookup.
    try:
        ipaddress.ip_address(hostname)
        is_literal_ip = True
    except ValueError:
        is_literal_ip = False

    if is_literal_ip:
        if is_blocked_ip(hostname):
            raise SSRFValidationError(
                f"Security restriction: {hostname} is a prohibited address."
            )
        return [hostname]

    try:
        addr_info = socket.getaddrinfo(hostname, port or None, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise SSRFValidationError(f"DNS resolution failed for hostname: {hostname}") from exc
    except Exception as exc:
        raise SSRFValidationError(f"Error resolving hostname {hostname}: {exc}") from exc

    ips: List[str] = []
    seen = set()
    for info in addr_info:
        candidate = info[4][0]
        if candidate not in seen:
            seen.add(candidate)
            ips.append(candidate)

    if not ips:
        raise SSRFValidationError(f"Could not resolve domain: {hostname}")

    for ip in ips:
        if is_blocked_ip(ip):
            raise SSRFValidationError(
                "Security restriction: target resolves to a prohibited "
                f"address ({ip}). Scanning internal or special-use networks "
                "is strictly forbidden."
            )
    return ips


def _normalize_hostname(raw_hostname: str) -> str:
    """Lowercase, strip trailing dot, convert IDN to A-label (punycode)."""
    host = raw_hostname.strip().lower().rstrip(".")
    try:
        host = host.encode("idna").decode("ascii")
    except Exception as exc:
        raise SSRFValidationError(f"Invalid hostname: {raw_hostname}") from exc
    return host


def validate_scan_url(raw_url: str) -> TargetValidation:
    """Full SSRF validation of a user-supplied scan target.

    Checks scheme, credentials, hostname blocklists, port allowlist, and
    validates EVERY resolved IP address. Returns a TargetValidation; on
    failure ``ok=False`` with a human-readable ``error``.
    """
    cleaned = raw_url.strip()
    if "://" not in cleaned:
        cleaned = "https://" + cleaned

    try:
        parsed = urlparse(cleaned)
    except Exception as exc:
        return TargetValidation(False, cleaned, "", 0, "", [], f"Invalid URL syntax: {exc}")

    scheme = parsed.scheme.lower()
    if scheme not in ALLOWED_SCHEMES:
        return TargetValidation(
            False, cleaned, "", 0, scheme, [],
            f"Unsupported URL scheme '{scheme}'. Only HTTP and HTTPS are allowed.",
        )

    raw_hostname = parsed.hostname
    if not raw_hostname:
        return TargetValidation(False, cleaned, "", 0, scheme, [], "Target domain or hostname is missing.")

    try:
        hostname = _normalize_hostname(raw_hostname)
    except SSRFValidationError as exc:
        return TargetValidation(False, cleaned, "", 0, scheme, [], str(exc))

    if not hostname:
        return TargetValidation(False, cleaned, "", 0, scheme, [], "Target domain or hostname is missing.")

    # Credentials in the URL are never forwarded; reject to avoid ambiguity.
    if parsed.username or parsed.password:
        return TargetValidation(
            False, cleaned, hostname, 0, scheme, [],
            "URLs containing embedded credentials are not allowed.",
        )

    try:
        port = parsed.port or DEFAULT_PORTS[scheme]
    except ValueError:
        return TargetValidation(False, cleaned, hostname, 0, scheme, [], "Invalid port in URL.")

    if port not in ALLOWED_PORTS:
        return TargetValidation(
            False, cleaned, hostname, port, scheme, [],
            f"Port {port} is not permitted. Allowed ports: {sorted(ALLOWED_PORTS)}.",
        )

    if _is_blocked_hostname(hostname):
        return TargetValidation(
            False, cleaned, hostname, port, scheme, [],
            f"Security restriction: '{hostname}' is an internal or reserved hostname.",
        )

    try:
        ips = resolve_validated_ips(hostname, port)
    except SSRFValidationError as exc:
        return TargetValidation(False, cleaned, hostname, port, scheme, [], str(exc))

    # Rebuild a normalized URL without userinfo/fragments; path+query kept.
    host_literal = f"[{hostname}]" if ":" in hostname else hostname
    netloc = host_literal if port == DEFAULT_PORTS[scheme] else f"{host_literal}:{port}"
    normalized = f"{scheme}://{netloc}{parsed.path or '/'}"
    if parsed.query:
        normalized += f"?{parsed.query}"

    return TargetValidation(True, normalized, hostname, port, scheme, ips)


def validate_redirect_target(current_url: str, location: str) -> str:
    """Validate a redirect Location against the current URL.

    Returns the absolute redirect URL. Raises SSRFValidationError for
    unsafe schemes, blocked hosts, or prohibited resolved addresses.
    """
    from urllib.parse import urljoin

    absolute = urljoin(current_url, location)
    target = validate_scan_url(absolute)
    if not target.ok:
        raise SSRFValidationError(
            f"Redirect blocked: {target.error or 'invalid redirect target'}"
        )
    return target.url
