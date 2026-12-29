"""FastAPI service for Little Circuit hints and versioned session progress (Member 4)."""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from typing import Any

from fastapi import Cookie, FastAPI, Query, Response
from pydantic import BaseModel, Field

from store import HintService, ProgressStore

DB_PATH = Path(os.environ.get("LITTLE_CIRCUIT_DB", Path(__file__).parent / "progress.sqlite"))
SESSION_COOKIE = "lc_session"

app = FastAPI(title="Little Circuit Backend", version="1.0.0")
store = ProgressStore(DB_PATH)
hints = HintService()


class HintRequest(BaseModel):
    projectId: str
    version: int = 1
    level: int = Field(default=1, ge=1, le=2)
    fault: str
    wirePin: str | None = None
    inputPin: str | None = None


class ProgressRequest(BaseModel):
    projectId: str
    version: int = 1
    revision: int | None = None
    state: dict[str, Any]


def _ensure_session(session_id: str | None, response: Response) -> str:
    if session_id:
        return session_id
    fresh = secrets.token_urlsafe(18)
    response.set_cookie(SESSION_COOKIE, fresh, httponly=True, samesite="lax")
    return fresh


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"ok": True, "service": "little-circuit-backend"}


@app.post("/api/ai/hint")
def ai_hint(req: HintRequest) -> dict[str, str]:
    return hints.get_hint(req.model_dump())


@app.get("/api/progress")
def read_progress(
    response: Response,
    projectId: str = Query(...),
    version: int = Query(1),
    lc_session: str | None = Cookie(default=None),
) -> dict[str, Any]:
    sid = _ensure_session(lc_session, response)
    return store.get_progress(sid, projectId, version)


@app.post("/api/progress")
def write_progress(
    req: ProgressRequest,
    response: Response,
    lc_session: str | None = Cookie(default=None),
) -> dict[str, Any]:
    sid = _ensure_session(lc_session, response)
    return store.save_progress(sid, req.projectId, req.version, req.state, req.revision)
