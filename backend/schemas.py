"""Project state schemas. Each (projectId, version) declares what it may save."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    # Unknown fields (for example Three.js objects) and type coercion are rejected.
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Point(Strict):
    x: float
    y: float | None = None
    z: float


class Sketch(Strict):
    pin: str = Field(max_length=8)
    op: Literal["<", ">"]
    limit: float | None = None  # null when the input box is empty


Socket = str | Point


class Fitted(Strict):
    trim: int | None = None
    placed: list[int] = Field(default_factory=list, max_length=100)
    screws: dict[str, Any] = Field(default_factory=dict)
    wires: dict[str, Any] = Field(default_factory=dict)
    couplings: dict[str, Any] = Field(default_factory=dict)


class Attempt(Strict):
    completed: bool | None = None
    buildMode: Literal["irl", "repair"] | None = None
    links: list[list[Socket] | None] | None = Field(default=None, max_length=20)
    routes: list[Point | None] | None = Field(default=None, max_length=20)
    sketch: Sketch | None = None
    environment: float | None = None
    fitted: Fitted | None = None
    stage: int | None = None
    angle: float | None = None
    tested: bool | None = None
    unseated: list[str] | None = Field(default=None, max_length=20)


class Collection(Strict):
    earned: bool = False


class State(Strict):
    collection: Collection | None = None
    attempt: Attempt | None = None


# Preview or unknown projects are absent, so their saves are refused.
# A project that needs different fields can register its own State subclass.
SCHEMAS: dict[tuple[str, int], type[State]] = {
    ("night-light", 1): State,
    ("plant-alert", 1): State,
    ("smart-bin", 1): State,
}