"""SQLite persistence layer for ScamRakshak AI safety checks and incident history."""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Iterator

from config import settings
from models.schemas import HistoryItem


def _init_schema(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS safety_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            check_type TEXT NOT NULL,
            scam_category TEXT NOT NULL,
            verdict TEXT NOT NULL,
            risk_level TEXT NOT NULL,
            short_description TEXT NOT NULL,
            summary TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS fraud_reports (
            report_id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            report_json TEXT NOT NULL
        )
        """
    )
    conn.commit()


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(settings.database_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        _init_schema(conn)
        yield conn
    finally:
        conn.close()


def init_db() -> bool:
    with get_connection() as conn:
        conn.execute("SELECT 1")
    return True


def add_history_entry(
    check_type: str,
    scam_category: str,
    verdict: str,
    risk_level: str,
    short_description: str,
    summary: str,
) -> int:
    created_at = datetime.now(timezone.utc).isoformat()
    safe_desc = (short_description or "")[:220].strip()
    safe_summary = (summary or "")[:500].strip()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO safety_history (
                created_at,
                check_type,
                scam_category,
                verdict,
                risk_level,
                short_description,
                summary
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                created_at,
                check_type,
                scam_category,
                verdict,
                risk_level,
                safe_desc,
                safe_summary,
            ),
        )
        conn.commit()
        return int(cursor.lastrowid)


def get_history_entries(limit: int = 50) -> list[HistoryItem]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, created_at, check_type, scam_category, verdict, risk_level, short_description, summary
            FROM safety_history
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    return [
        HistoryItem(
            id=row["id"],
            created_at=row["created_at"],
            check_type=row["check_type"],
            scam_category=row["scam_category"],
            verdict=row["verdict"],
            risk_level=row["risk_level"],
            short_description=row["short_description"],
            summary=row["summary"],
        )
        for row in rows
    ]


def clear_history_entries() -> int:
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM safety_history")
        conn.commit()
        return int(cursor.rowcount)


def save_fraud_report(report_id: str, created_at: str, report_json: str) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO fraud_reports (report_id, created_at, report_json)
            VALUES (?, ?, ?)
            ON CONFLICT(report_id) DO UPDATE SET
                created_at = excluded.created_at,
                report_json = excluded.report_json
            """,
            (report_id, created_at, report_json),
        )
        conn.commit()


def get_fraud_report(report_id: str) -> str | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT report_json FROM fraud_reports WHERE report_id = ?",
            (report_id,),
        ).fetchone()
    return str(row["report_json"]) if row else None
