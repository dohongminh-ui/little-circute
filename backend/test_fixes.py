"""Tests for schema validation, cookie lifetime, concurrency and fault hints."""

import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor

os.environ.setdefault("LITTLE_CIRCUIT_DB", ":memory:")

from fastapi.testclient import TestClient

import app
from store import HintService, ProgressStore

FULL_ATTEMPT = {
    "completed": False,
    "buildMode": "irl",
    "links": [["A1", "j9"], None, [{"x": 1.5, "z": 2}, "a26"]],
    "routes": [None, {"x": 0.5, "z": -1}],
    "sketch": {"pin": "A0", "op": "<", "limit": 600},
    "environment": 85,
    "fitted": {"placed": [0, 1], "screws": {}, "wires": {}, "couplings": {}},
    "stage": 0,
    "angle": 0,
    "tested": False,
    "unseated": ["led"],
}


def save(client, state, project="night-light", version=1):
    body = {"projectId": project, "version": version, "state": state}
    return client.post("/api/progress", json=body)


class FixTests(unittest.TestCase):
    def test_game_shaped_state_round_trips_unchanged(self):
        client = TestClient(app.app)
        self.assertEqual(save(client, {"attempt": FULL_ATTEMPT}).status_code, 200)
        read = client.get("/api/progress?projectId=night-light&version=1").json()
        self.assertEqual(read["state"]["attempt"], FULL_ATTEMPT)

    def test_invalid_saves_are_refused(self):
        client = TestClient(app.app)
        self.assertEqual(save(client, {}, project="no-such").status_code, 422)
        self.assertEqual(save(client, {}, version=2).status_code, 422)
        self.assertEqual(save(client, {"junk": 1}).status_code, 422)
        self.assertEqual(save(client, {"collection": {"earned": "false"}}).status_code, 422)
        self.assertEqual(save(client, {"attempt": {"mesh": {}}}).status_code, 422)

    def test_cookie_persists_and_sessions_are_isolated(self):
        first, second = TestClient(app.app), TestClient(app.app)
        response = save(first, {"collection": {"earned": True}})
        self.assertIn("Max-Age=31536000", response.headers["set-cookie"])
        read = second.get("/api/progress?projectId=night-light&version=1").json()
        self.assertFalse(read["state"]["collection"]["earned"])

    def test_concurrent_writers_each_get_a_revision(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "p.sqlite")
            stores = [ProgressStore(path), ProgressStore(path)]
            try:
                with ThreadPoolExecutor(8) as pool:
                    list(pool.map(
                        lambda i: stores[i % 2].save_progress("s", "night-light", 1, {}),
                        range(100),
                    ))
                self.assertEqual(stores[0].get_progress("s", "night-light", 1)["revision"], 100)
            finally:
                for store in stores:
                    store.close()

    def test_invalid_program_has_its_own_hint(self):
        hints = HintService()
        for project in ("night-light", "plant-alert", "smart-bin"):
            text = hints.get_hint({"projectId": project, "fault": "INVALID_PROGRAM"})["text"]
            self.assertIn("invalid", text)


if __name__ == "__main__":
    unittest.main()