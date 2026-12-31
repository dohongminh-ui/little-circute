"""FastAPI service for Little Circuit hints and versioned session progress (Member 4)."""

from __future__ import annotations

import os
import secrets
from pathlib import Path
from typing import Any

from fastapi import Cookie, FastAPI, HTTPException, Query, Response
from pydantic import BaseModel, Field, ValidationError

from schemas import SCHEMAS
from store import HintService, ProgressStore

DB_PATH = Path(os.environ.get("LITTLE_CIRCUIT_DB", Path(__file__).parent / "progress.sqlite"))
SESSION_COOKIE = "lc_session"
SESSION_MAX_AGE = 60 * 60 * 24 * 365  # one year
SECURE_COOKIE = os.environ.get("LITTLE_CIRCUIT_SECURE_COOKIE") == "1"  # enable on HTTPS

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
    sid = session_id or secrets.token_urlsafe(18)
    # Re-issued on every progress call, so the expiry counts from the last visit.
    response.set_cookie(
        SESSION_COOKIE,
        sid,
        max_age=SESSION_MAX_AGE,
        httponly=True,
        samesite="lax",
        secure=SECURE_COOKIE,
    )
    return sid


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
    schema = SCHEMAS.get((req.projectId, req.version))
    if schema is None:
        raise HTTPException(422, "Unknown project or version.")
    try:
        schema.model_validate(req.state)
    except ValidationError as error:
        details = [{"field": list(e["loc"]), "message": e["msg"]} for e in error.errors()]
        raise HTTPException(422, details) from None
    sid = _ensure_session(lc_session, response)
    return store.save_progress(sid, req.projectId, req.version, req.state, req.revision)