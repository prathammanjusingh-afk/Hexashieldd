"""SQLite persistence for scan history.

Single-file database (stdlib ``sqlite3``, no new dependencies), path
configured via ``HEXASHIELD_DB_PATH`` (default ``backend/hexashield.db``,
already covered by ``*.db`` in .gitignore).

The full ``ScanResult`` JSON is stored verbatim in ``payload``; summary
columns are duplicated for cheap list queries. All access is serialized
through a module-level lock — safe for FastAPI's threadpool workers.
"""
import json
import os
import sqlite3
import threading
from typing import Any, Dict, List, Optional

_DEFAULT_DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "hexashield.db")

_lock = threading.Lock()
_conn: Optional[sqlite3.Connection] = None


def _db_path() -> str:
    return os.environ.get("HEXASHIELD_DB_PATH") or _DEFAULT_DB


def _connect() -> sqlite3.Connection:
    global _conn
    if _conn is None:
        _conn = sqlite3.connect(_db_path(), check_same_thread=False)
        _conn.row_factory = sqlite3.Row
        _conn.execute("PRAGMA journal_mode=WAL")
        _conn.execute("PRAGMA foreign_keys=ON")
        _conn.execute(
            """CREATE TABLE IF NOT EXISTS scans (
                id            TEXT PRIMARY KEY,
                target_url    TEXT NOT NULL,
                domain        TEXT,
                timestamp     TEXT,
                overall_score INTEGER,
                overall_grade TEXT,
                payload       TEXT NOT NULL
            )"""
        )
        _conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_scans_timestamp ON scans(timestamp DESC)"
        )
        _conn.commit()
    return _conn


def save_scan(scan: Dict[str, Any]) -> None:
    """Persist a serialized ScanResult dict. Idempotent on ``scan_id``."""
    scan_id = scan.get("scan_id")
    if not scan_id:
        raise ValueError("scan payload missing scan_id")
    with _lock:
        conn = _connect()
        conn.execute(
            """INSERT OR REPLACE INTO scans
               (id, target_url, domain, timestamp, overall_score, overall_grade, payload)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                scan_id,
                scan.get("target_url", ""),
                scan.get("domain", ""),
                scan.get("timestamp", ""),
                scan.get("overall_score"),
                scan.get("overall_grade"),
                json.dumps(scan),
            ),
        )
        conn.commit()


def list_scans(limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
    """Return scan summaries, newest first."""
    limit = max(1, min(int(limit), 200))
    offset = max(0, int(offset))
    with _lock:
        rows = _connect().execute(
            """SELECT id, target_url, domain, timestamp, overall_score, overall_grade
               FROM scans ORDER BY timestamp DESC, rowid DESC LIMIT ? OFFSET ?""",
            (limit, offset),
        ).fetchall()
    return [dict(r) for r in rows]


def get_scan(scan_id: str) -> Optional[Dict[str, Any]]:
    with _lock:
        row = _connect().execute(
            "SELECT payload FROM scans WHERE id = ?", (scan_id,)
        ).fetchone()
    if row is None:
        return None
    try:
        return json.loads(row["payload"])
    except (ValueError, TypeError):
        return None


def delete_scan(scan_id: str) -> bool:
    with _lock:
        cur = _connect().execute("DELETE FROM scans WHERE id = ?", (scan_id,))
        _connect().commit()
        return cur.rowcount > 0


def count_scans() -> int:
    with _lock:
        return int(_connect().execute("SELECT COUNT(*) FROM scans").fetchone()[0])


def reset_store() -> None:
    """Test hook: close and forget the cached connection so a new
    HEXASHIELD_DB_PATH takes effect."""
    global _conn
    with _lock:
        if _conn is not None:
            _conn.close()
        _conn = None
