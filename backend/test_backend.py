"""Acceptance tests for Member 4 progress persistence and staged/fallback hints."""

import unittest

from store import HintService, ProgressStore


class BackendTests(unittest.TestCase):
    def setUp(self) -> None:
        self.store = ProgressStore(":memory:")
        self.hints = HintService()

    def tearDown(self) -> None:
        self.store.close()

    def test_night_light_and_plant_alert_hints_and_timeout_fallback(self) -> None:
        nl = self.hints.get_hint(
            {"projectId": "night-light", "version": 1, "level": 1, "fault": "PIN_MISMATCH"}
        )
        self.assertEqual(nl["source"], "authored")
        self.assertIn("yellow", nl["text"].lower())

        pa = self.hints.get_hint(
            {"projectId": "plant-alert", "version": 1, "level": 1, "fault": "PIN_MISMATCH"}
        )
        self.assertIn("moisture", pa["text"].lower())

        # Model timeout must fall back cleanly to authored text
        def failing_model(_authored, _payload):
            raise TimeoutError("model timed out")

        fallback_svc = HintService(rephraser=failing_model)
        res = fallback_svc.get_hint(
            {"projectId": "night-light", "version": 1, "level": 2, "fault": "PIN_MISMATCH"}
        )
        self.assertEqual(res["source"], "authored")
        self.assertIn("A0", res["text"])

        # Unknown fault uses safe general fallback
        unknown = self.hints.get_hint(
            {"projectId": "night-light", "version": 1, "level": 1, "fault": "UNKNOWN_FAULT"}
        )
        self.assertEqual(unknown["source"], "authored")
        self.assertTrue(len(unknown["text"]) > 10)

    def test_switch_projects_keeps_each_project_state_isolated(self) -> None:
        self.store.save_progress(
            "sess-1",
            "night-light",
            1,
            {
                "collection": {"earned": False},
                "attempt": {"completed": False, "links": [["A0", "j9"]]},
            },
        )
        self.store.save_progress(
            "sess-1",
            "plant-alert",
            1,
            {
                "collection": {"earned": True},
                "attempt": {"completed": True, "environment": 200},
            },
        )
        nl = self.store.get_progress("sess-1", "night-light", 1)
        pa = self.store.get_progress("sess-1", "plant-alert", 1)
        self.assertEqual(nl["state"]["attempt"]["links"], [["A0", "j9"]])
        self.assertFalse(nl["state"]["collection"]["earned"])
        self.assertTrue(pa["state"]["collection"]["earned"])

    def test_replay_preserves_earned_award_while_resetting_attempt(self) -> None:
        self.store.save_progress(
            "sess-1",
            "night-light",
            1,
            {"collection": {"earned": True}, "attempt": {"completed": True}},
        )
        # Player restarts puzzle (earned sent as False, attempt unfinished)
        saved = self.store.save_progress(
            "sess-1",
            "night-light",
            1,
            {"collection": {"earned": False}, "attempt": {"completed": False}},
        )
        self.assertTrue(saved["state"]["collection"]["earned"])
        self.assertFalse(saved["state"]["attempt"]["completed"])

    def test_isolation_and_stale_save_rejection(self) -> None:
        first = self.store.save_progress(
            "sess-A",
            "plant-alert",
            1,
            {"collection": {"earned": True}, "attempt": {"sketch": {"limit": 300}}},
            revision=2,
        )
        self.assertEqual(first["revision"], 2)

        # Replay an older save (revision 1) — must not overwrite attempt or erase award
        stale = self.store.save_progress(
            "sess-A",
            "plant-alert",
            1,
            {"collection": {"earned": False}, "attempt": {"sketch": {"limit": 600}}},
            revision=1,
        )
        self.assertTrue(stale["stale"])
        self.assertTrue(stale["state"]["collection"]["earned"])
        self.assertEqual(stale["state"]["attempt"]["sketch"]["limit"], 300)

        # Different session and different version start completely fresh
        other_session = self.store.get_progress("sess-B", "plant-alert", 1)
        self.assertFalse(other_session["state"]["collection"]["earned"])
        self.assertIsNone(other_session["state"]["attempt"])

        other_version = self.store.get_progress("sess-A", "plant-alert", 2)
        self.assertFalse(other_version["state"]["collection"]["earned"])
        self.assertIsNone(other_version["state"]["attempt"])


if __name__ == "__main__":
    unittest.main()