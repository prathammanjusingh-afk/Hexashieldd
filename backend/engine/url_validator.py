import ipaddress
import socket
from urllib.parse import urlparse
from typing import Tuple, Optional

# Disallowed private and special network ranges to prevent SSRF
BLOCKED_IP_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),      # Loopback
    ipaddress.ip_network("10.0.0.0/8"),       # RFC 1918 Private
    ipaddress.ip_network("172.16.0.0/12"),    # RFC 1918 Private
    ipaddress.ip_network("192.168.0.0/16"),   # RFC 1918 Private
    ipaddress.ip_network("169.254.0.0/16"),   # Link-Local (AWS metadata 169.254.169.254)
    ipaddress.ip_network("0.0.0.0/8"),        # Current network
    ipaddress.ip_network("224.0.0.0/4"),      # Multicast
    ipaddress.ip_network("240.0.0.0/4"),      # Reserved
    ipaddress.ip_network("::1/128"),          # IPv6 loopback
    ipaddress.ip_network("fc00::/7"),         # IPv6 unique local
    ipaddress.ip_network("fe80::/10"),        # IPv6 link-local
]

def normalize_target_url(raw_url: str) -> str:
    """Normalize input string to full URL with protocol."""
    cleaned = raw_url.strip()
    if not cleaned.startswith(("http://", "https://")):
        cleaned = "https://" + cleaned
    return cleaned

def validate_and_resolve_target(raw_url: str) -> Tuple[bool, str, Optional[str], Optional[str]]:
    """
    Validates URL syntax, ensures safe non-private IP resolution to prevent SSRF.
    Returns: (is_valid, normalized_url, resolved_ip, error_message)
    """
    normalized = normalize_target_url(raw_url)
    
    try:
        parsed = urlparse(normalized)
    except Exception as e:
        return False, normalized, None, f"Invalid URL syntax: {str(e)}"
    
    if parsed.scheme not in ("http", "https"):
        return False, normalized, None, "Only HTTP and HTTPS protocols are supported."
    
    hostname = parsed.hostname
    if not hostname:
        return False, normalized, None, "Target domain or hostname is missing."
    
    # Strip port if present
    if ":" in hostname:
        hostname = hostname.split(":")[0]
        
    # Resolve domain to IP
    try:
        addr_info = socket.getaddrinfo(hostname, None)
        if not addr_info:
            return False, normalized, None, f"Could not resolve domain: {hostname}"
        
        resolved_ip = addr_info[0][4][0]
    except socket.gaierror:
        return False, normalized, None, f"DNS resolution failed for hostname: {hostname}"
    except Exception as e:
        return False, normalized, None, f"Error resolving hostname: {str(e)}"
    
    # SSRF verification: Check if resolved IP falls into any blocked private ranges
    try:
        ip_obj = ipaddress.ip_address(resolved_ip)
        for net in BLOCKED_IP_NETWORKS:
            if ip_obj in net:
                return False, normalized, resolved_ip, (
                    f"Security restriction: Scanning internal or loopback IP ({resolved_ip}) is strictly forbidden."
                )
    except ValueError:
        return False, normalized, None, "Failed to parse resolved IP address."
    
    return True, normalized, resolved_ip, None
