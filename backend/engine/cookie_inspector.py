from typing import List
from models.schemas import CookieDetail

def parse_set_cookie_headers(set_cookie_headers: List[str]) -> List[CookieDetail]:
    cookies = []
    for raw in set_cookie_headers:
        parts = [p.strip() for p in raw.split(";")]
        name_value = parts[0].split("=", 1)
        name = name_value[0]

        attrs = [p.lower() for p in parts[1:]]
        secure = "secure" in attrs
        http_only = "httponly" in attrs

        same_site = "unset"
        for p in attrs:
            if p.startswith("samesite="):
                same_site = p.split("=")[1]

        path = "/"
        for p in attrs:
            if p.startswith("path="):
                path = p.split("=")[1]

        issues = []
        if not secure: issues.append("Missing Secure attribute")
        if not http_only: issues.append("Missing HttpOnly attribute")
        if same_site == "unset": issues.append("Missing SameSite policy")

        cookies.append(CookieDetail(
            name=name, secure=secure, http_only=http_only,
            same_site=same_site, path=path, issues=issues
        ))
    return cookies
