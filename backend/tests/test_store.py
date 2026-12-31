"""Tests for SQLite scan-history persistence (engine/store.py + /api/scans)."""
import pytest
from fastapi.testclient import TestClient

import main
from engine import store
from engine.rate_limiter import TokenBucketLimiter
from models.schemas import (
    ScanResult, ScanSummary, CookieDetail, CategoryScore, Finding,
)


@pytest.fixture
def temp_db(tmp_path, monkeypatch):
    monkeypatch.setenv("HEXASHIELD_DB_PATH", str(tmp_path / "test.db"))
    store.reset_store()
    yield tmp_path / "test.db"
    store.reset_store()


def _scan(scan_id="scan-1", score=90, url="https://example.com"):
    return ScanResult(
        scan_id=scan_id,
        target_url=url,
        normalized_url=url,
        domain="example.com",
        timestamp="2026-12-07T00:00:00+00:00",
        duration_ms=123,
        overall_score=score,
        overall_grade="A",
        summary=ScanSummary(
            total_checks=10, passed_checks=9, failed_checks=1,
            critical_count=0, high_count=0, medium_count=1,
            low_count=0, info_count=0,
        ),
        categories={
            "HTTP Security Headers": CategoryScore(
                name="HTTP Security Headers", score=90, grade="A",
                passed=5, failed=0, findings=[],
            )
        },
        findings=[
            Finding(
                id="f1", category="HTTP Security Headers", severity="LOW",
                title="t", description="d", impact="i", remediation="r",
            )
        ],
        cookies_detected=[
            CookieDetail(name="sid", secure=True, http_only=True,
                         same_site="Lax", path="/", issues=[])
        ],
    )


# ---------------------------------------------------------------------------
# store unit tests
# ---------------------------------------------------------------------------

def test_save_get_roundtrip(temp_db):
    scan = _scan().model_dump(mode="json", by_alias=True)
    store.save_scan(scan)
    got = store.get_scan("scan-1")
    assert got is not None
    assert got["scan_id"] == "scan-1"
    assert got["overall_score"] == 90
    # camelCase aliases preserved (httpOnly, not http_only)
    assert got["cookies_detected"][0]["httpOnly"] is True


def test_list_scans_newest_first_and_pagination(temp_db):
    for i, sid in enumerate(["a", "b", "c"]):
        s = _scan(scan_id=sid)
        s.timestamp = f"2026-12-07T00:00:0{i}+00:00"
        store.save_scan(s.model_dump(mode="json", by_alias=True))
    scans = store.list_scans()
    assert [s["id"] for s in scans] == ["c", "b", "a"]
    assert all("payload" not in s for s in scans)  # summaries only
    page = store.list_scans(limit=1, offset=1)
    assert [s["id"] for s in page] == ["b"]


def test_get_and_delete_missing(temp_db):
    assert store.get_scan("nope") is None
    assert store.delete_scan("nope") is False


def test_save_requires_scan_id(temp_db):
    with pytest.raises(ValueError):
        store.save_scan({"target_url": "https://x"})


def test_count_scans(temp_db):
    store.save_scan(_scan("x").model_dump(mode="json", by_alias=True))
    store.save_scan(_scan("y").model_dump(mode="json", by_alias=True))
    assert store.count_scans() == 2


# ---------------------------------------------------------------------------
# endpoint tests
# ---------------------------------------------------------------------------

@pytest.fixture
def client(monkeypatch):
    # Keep the store-write limiter out of the way.
    monkeypatch.setattr(main, "scan_rate_limiter",
                        TokenBucketLimiter(rate_per_minute=100000, burst=100000))
    return TestClient(main.app)


def test_endpoint_store_get_list_delete(temp_db, client):
    payload = _scan().model_dump(mode="json", by_alias=True)
    r = client.post("/api/scans", json=payload)
    assert r.status_code == 201
    assert r.json()["id"] == "scan-1"

    r = client.get("/api/scans")
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == 1
    assert body["scans"][0]["id"] == "scan-1"
    assert body["scans"][0]["overall_score"] == 90

    r = client.get("/api/scans/scan-1")
    assert r.status_code == 200
    assert r.json()["cookies_detected"][0]["httpOnly"] is True

    r = client.delete("/api/scans/scan-1")
    assert r.status_code == 200
    assert client.get("/api/scans/scan-1").status_code == 404
    assert client.get("/api/scans").json()["count"] == 0


def test_endpoint_get_missing_404(temp_db, client):
    assert client.get("/api/scans/missing").status_code == 404
    assert client.delete("/api/scans/missing").status_code == 404


def test_endpoint_rejects_invalid_payload(temp_db, client):
    r = client.post("/api/scans", json={"scan_id": "only-id"})
    assert r.status_code == 422


def test_endpoint_store_rate_limited(temp_db, client, monkeypatch):
    monkeypatch.setattr(main, "scan_rate_limiter",
                        TokenBucketLimiter(rate_per_minute=60, burst=1))
    payload = _scan().model_dump(mode="json", by_alias=True)
    assert client.post("/api/scans", json=payload).status_code == 201
    r = client.post("/api/scans", json=payload)
    assert r.status_code == 429
    assert "retry-after" in {k.lower() for k in r.headers}
    # GETs are not throttled
    assert client.get("/api/scans").status_code == 200
