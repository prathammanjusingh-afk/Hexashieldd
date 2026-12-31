import pytest
from engine.ssl_inspector import inspect_ssl_certificate

def test_inspect_ssl_certificate():
    # Use a well-known site for integration test
    hostname = "google.com"
    ssl_details = inspect_ssl_certificate(hostname)

    assert ssl_details.valid == True
    assert ssl_details.issuer is not None
    assert ssl_details.days_remaining > 0
