import pytest
from engine.cookie_inspector import parse_set_cookie_headers
from models.schemas import CookieDetail

def test_parse_set_cookie_headers():
    raw_cookies = [
        "session_id=123; HttpOnly; Secure; SameSite=Strict",
        "user_pref=darkmode; Path=/"
    ]
    cookies = parse_set_cookie_headers(raw_cookies)

    assert len(cookies) == 2

    # Cookie 1
    assert cookies[0].name == "session_id"
    assert cookies[0].secure == True
    assert cookies[0].http_only == True
    assert cookies[0].same_site == "strict"
    assert len(cookies[0].issues) == 0

    # Cookie 2
    assert cookies[1].name == "user_pref"
    assert cookies[1].secure == False
    assert cookies[1].http_only == False
    assert cookies[1].same_site == "unset"
    assert len(cookies[1].issues) > 0
