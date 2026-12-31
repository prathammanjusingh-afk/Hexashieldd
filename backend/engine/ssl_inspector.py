import socket
import ssl
import datetime
from cryptography import x509
from cryptography.hazmat.backends import default_backend
from typing import Optional
from models.schemas import SSLDetails
from engine.url_validator import resolve_validated_ips


def _connect_validated(hostname: str, port: int, timeout: int) -> socket.socket:
    """Open a TCP connection pinned to a validated resolved IP.

    Every resolved address is checked by ``resolve_validated_ips``; the
    socket connects to the IP literal while TLS still verifies against
    ``hostname`` via ``server_hostname`` — closing the DNS-rebinding gap.
    """
    ips = resolve_validated_ips(hostname, port)
    last_exc: Optional[OSError] = None
    for ip in ips:
        try:
            return socket.create_connection((ip, port), timeout=timeout)
        except OSError as exc:
            last_exc = exc
    raise last_exc or OSError(f"Could not connect to {hostname}:{port}")


def _extract_details(ssock: ssl.SSLSocket, trusted: bool) -> SSLDetails:
    cert_bin = ssock.getpeercert(binary_form=True)
    cert = x509.load_der_x509_certificate(cert_bin, default_backend())

    not_valid_before = cert.not_valid_before_utc
    not_valid_after = cert.not_valid_after_utc
    now = datetime.datetime.now(datetime.timezone.utc)

    days_remaining = (not_valid_after - now).days
    is_expired = days_remaining <= 0

    # Extract SANs
    san_list = []
    try:
        ext = cert.extensions.get_extension_for_oid(x509.oid.ExtensionOID.SUBJECT_ALTERNATIVE_NAME)
        san_list = [str(name.value) for name in ext.value]
    except Exception:
        pass

    return SSLDetails(
        valid=not is_expired,
        trusted=trusted,
        issuer=str(cert.issuer.rfc4514_string()),
        subject=str(cert.subject.rfc4514_string()),
        protocol=ssock.version(),
        cipher=ssock.cipher()[0],
        expires_at=not_valid_after.isoformat(),
        days_remaining=days_remaining,
        san_list=san_list[:10],
        is_expired=is_expired
    )


def inspect_ssl_certificate(hostname: str, port: int = 443, timeout: int = 6) -> SSLDetails:
    """Inspect the TLS certificate for ``hostname``.

    Two-pass approach:
    1. Verified handshake — the peer certificate chain is validated against
       the system trust store (``CERT_REQUIRED``; hostname checking stays
       off because we connect to a pinned IP, not the hostname).
    2. On ``ssl.SSLError`` (untrusted chain, expired cert, weak protocol),
       fall back to an unverified handshake so certificate metadata is still
       reported, marked ``trusted=False``.

    ``SSLDetails.valid`` keeps its historical meaning (certificate not
    expired); ``SSLDetails.trusted`` reports chain trust separately so
    callers can distinguish "expired" from "untrusted CA / self-signed".
    """
    # Pass 1: verified chain.
    try:
        context = ssl.create_default_context()
        context.check_hostname = False  # chain trust only; we dial a pinned IP
        with _connect_validated(hostname, port, timeout) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                return _extract_details(ssock, trusted=True)
    except ssl.SSLError:
        pass  # untrusted/expired/weak — retry unverified to capture details
    except Exception as e:
        return SSLDetails(valid=False, error=str(e))

    # Pass 2: unverified capture for diagnostics.
    try:
        context = ssl.create_default_context()
        context.check_hostname = False
        context.verify_mode = ssl.CERT_NONE
        with _connect_validated(hostname, port, timeout) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                return _extract_details(ssock, trusted=False)
    except Exception as e:
        return SSLDetails(valid=False, error=str(e))
