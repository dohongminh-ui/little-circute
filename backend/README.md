# Little Circuit backend

FastAPI service for staged hints and anonymous progress saves (Member 4).

## Start

From the `backend` folder, with your virtual environment active (Python 3.10 or newer):

```
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload
```

Interactive API page: http://127.0.0.1:8000/docs

Tests (they also need `httpx`):

```
python -m pip install httpx
python -m unittest
```

## Environment variables

| Name | Default | Purpose |
|---|---|---|
| `LITTLE_CIRCUIT_DB` | `backend/progress.sqlite` | Database file |
| `LITTLE_CIRCUIT_SECURE_COOKIE` | off | Set to `1` when served over HTTPS |

## Endpoints

### GET /api/health

Returns `{"ok": true, "service": "little-circuit-backend"}`.

### GET /api/progress?projectId=night-light&version=1

First visit (empty state):

```json
{"projectId": "night-light", "version": 1, "revision": 0,
 "state": {"collection": {"earned": false}, "attempt": null}}
```

### POST /api/progress

Request:

```json
{"projectId": "night-light", "version": 1, "revision": 1,
 "state": {"collection": {"earned": true},
           "attempt": {"completed": false,
                       "sketch": {"pin": "A0", "op": "<", "limit": 600}}}}
```

The response is the stored record plus `"stale": false`.

- An older `revision` returns `200` with `"stale": true` and the stored attempt. `earned: true` is still kept.
- Once earned, an invention stays earned.
- Unknown projects, versions, fields or wrong types return `422`. Allowed fields are in `schemas.py`.

### POST /api/ai/hint

Request (`level` is 1 or 2):

```json
{"projectId": "night-light", "version": 1, "level": 1, "fault": "PIN_MISMATCH"}
```

Response:

```json
{"text": "Which pin does the yellow light-sensor lead actually reach on the Uno?",
 "source": "authored"}
```

A hint never decides whether a mission is complete.

## Connecting the game

- The session is an `httpOnly` cookie, `lc_session`. Send requests with `credentials: 'include'` or from the same origin.
- CORS is not configured. Serve the game and API from the same origin (for example through a proxy), or agree the frontend address so it can be allowed.

## Not done yet

- The game does not call these endpoints yet.
- No AI model is connected; all hints are written ones.