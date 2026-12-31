"""SQLite progress store and staged hint service for Little Circuit (Member 4)."""

from __future__ import annotations

import json
import sqlite3
import threading
from pathlib import Path
from typing import Any, Callable

HINTS_PATH = Path(__file__).resolve().parent / "hints.json"


class ProgressStore:
    """Persists collection awards separately from editable attempts per (session, project, version)."""

    def __init__(self, db_path: str | Path = ":memory:") -> None:
        # isolation_level=None: transactions are opened explicitly with BEGIN IMMEDIATE.
        self._conn = sqlite3.connect(str(db_path), check_same_thread=False, isolation_level=None)
        # One connection is shared by FastAPI's worker threads.
        self._lock = threading.RLock()
        self._conn.row_factory = sqlite3.Row
        with self._conn:
            self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS progress (
                    session_id TEXT NOT NULL,
                    project_id TEXT NOT NULL,
                    version INTEGER NOT NULL,
                    earned INTEGER NOT NULL DEFAULT 0,
                    revision INTEGER NOT NULL DEFAULT 0,
                    attempt_json TEXT,
                    PRIMARY KEY (session_id, project_id, version)
                )
                """
            )

    def close(self) -> None:
        self._conn.close()

    def get_progress(self, session_id: str, project_id: str, version: int) -> dict[str, Any]:
        with self._lock:
            return self._read(session_id, project_id, version)

    def _read(self, session_id: str, project_id: str, version: int) -> dict[str, Any]:
        row = self._conn.execute(
            """
            SELECT earned, revision, attempt_json
            FROM progress
            WHERE session_id = ? AND project_id = ? AND version = ?
            """,
            (session_id, project_id, int(version)),
        ).fetchone()
        if row is None:
            return {
                "projectId": project_id,
                "version": int(version),
                "revision": 0,
                "state": {"collection": {"earned": False}, "attempt": None},
            }
        return {
            "projectId": project_id,
            "version": int(version),
            "revision": int(row["revision"]),
            "state": {
                "collection": {"earned": bool(row["earned"])},
                "attempt": json.loads(row["attempt_json"]) if row["attempt_json"] else None,
            },
        }

    def save_progress(
        self,
        session_id: str,
        project_id: str,
        version: int,
        state: dict[str, Any],
        revision: int | None = None,
    ) -> dict[str, Any]:
        """Save attempt and monotonically merge collection.earned inside one transaction."""
        incoming_earned = bool((state.get("collection") or {}).get("earned", False))
        incoming_attempt = state.get("attempt")

        with self._lock:
            # Takes the write lock before reading, so no other writer can slip in.
            self._conn.execute("BEGIN IMMEDIATE")
            try:
                row = self._conn.execute(
                    """
                    SELECT earned, revision, attempt_json
                    FROM progress
                    WHERE session_id = ? AND project_id = ? AND version = ?
                    """,
                    (session_id, project_id, int(version)),
                ).fetchone()

                existing_earned = bool(row["earned"]) if row else False
                existing_rev = int(row["revision"]) if row else 0
                merged_earned = existing_earned or incoming_earned

                # Reject stale attempt writes while still preserving monotonic earned flag.
                if revision is not None and revision < existing_rev:
                    if merged_earned != existing_earned:
                        self._conn.execute(
                            """
                            UPDATE progress SET earned = ?
                            WHERE session_id = ? AND project_id = ? AND version = ?
                            """,
                            (1, session_id, project_id, int(version)),
                        )
                    self._conn.execute("COMMIT")
                    return {
                        "stale": True,
                        **self.get_progress(session_id, project_id, version),
                    }

                next_rev = (revision if revision is not None else existing_rev + 1)
                if next_rev <= existing_rev:
                    next_rev = existing_rev + 1

                attempt_blob = json.dumps(incoming_attempt) if incoming_attempt is not None else None
                self._conn.execute(
                    """
                    INSERT INTO progress (session_id, project_id, version, earned, revision, attempt_json)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(session_id, project_id, version) DO UPDATE SET
                        earned = MAX(progress.earned, excluded.earned),
                        revision = excluded.revision,
                        attempt_json = excluded.attempt_json
                    """,
                    (session_id, project_id, int(version), int(merged_earned), next_rev, attempt_blob),
                )
                self._conn.execute("COMMIT")
            except BaseException:
                self._conn.execute("ROLLBACK")
                raise

            return {
                "stale": False,
                **self.get_progress(session_id, project_id, version),
            }


class HintService:
    """Serves authored staged hints with optional AI rephrasing and strict offline/timeout fallback."""

    def __init__(
        self,
        hints_path: Path = HINTS_PATH,
        rephraser: Callable[[str, dict[str, Any]], str] | None = None,
    ) -> None:
        self._hints = json.loads(hints_path.read_text(encoding="utf-8"))
        self._rephraser = rephraser

    def get_hint(self, payload: dict[str, Any]) -> dict[str, str]:
        project_id = str(payload.get("projectId") or "")
        version = str(payload.get("version") or "1")
        fault = str(payload.get("fault") or "")
        level = max(1, int(payload.get("level") or 1))

        table = self._hints.get(project_id, {}).get(version, {})
        stages = table.get(fault) or self._hints.get("_fallback", ["Check your wiring and sketch."])
        authored = stages[min(level - 1, len(stages) - 1)]

        if self._rephraser is not None:
            try:
                rewritten = self._rephraser(authored, payload)
                if isinstance(rewritten, str) and rewritten.strip():
                    return {"text": rewritten.strip(), "source": "ai"}
            except Exception:
                pass

        return {"text": authored, "source": "authored"}