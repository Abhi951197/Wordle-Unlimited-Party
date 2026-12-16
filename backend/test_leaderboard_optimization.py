"""SQLite fixture-only regression tests for the optimized scoreboard read path."""
import sqlite3
import unittest
from contextlib import contextmanager
from unittest.mock import patch

import leaderboard as ratings


class LeaderboardOptimizationTest(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.row_factory = sqlite3.Row
        self.addCleanup(self.conn.close)

        @contextmanager
        def fixture():
            with self.conn:
                yield self.conn

        p = patch.object(ratings, "_conn", fixture)
        p.start()
        self.addCleanup(p.stop)
        self.addCleanup(self.conn.set_trace_callback, None)
        ratings.init_db()
        self.players = []
        for number in range(120):
            player = ratings.register_player(f"fixture_{number:03}")
            self.players.append(player)
            self.assertTrue(ratings.record_result(
                f"fixture_game_{number}", player["user_id"], player["leaderboard_token"],
                "easy", True, number % 4 + 2, 0, mode="party", shared_board=True,
            ))

    def test_guest_page_has_bounded_queries_and_no_stat_repairs(self):
        for period in ("weekly", "all_time"):
            with self.subTest(period=period):
                statements = []
                self.conn.set_trace_callback(statements.append)
                page = ratings.leaderboard(limit=25, period=period)
                self.conn.set_trace_callback(None)
                self.assertEqual(len(page["entries"]), 25)
                self.assertIsNone(page["current_user"])
                self.assertLessEqual(len(statements), 5)
                self.assertTrue(all(q.lstrip().startswith("SELECT") for q in statements))

    def test_rank_and_badges_for_someone_outside_top_page(self):
        for period in ("weekly", "all_time"):
            with self.subTest(period=period):
                larger = ratings.leaderboard(limit=100, period=period)
                expected = larger["entries"][50]
                smaller = ratings.leaderboard(limit=7, period=period, user_id=expected["user_id"])
                self.assertEqual(smaller["current_user"], expected)
                self.assertEqual(expected["rank"], 51)
                profile = ratings.public_profile(expected["user_id"])
                self.assertEqual(expected["badges"], [a for a in profile["achievements"] if a["unlocked"]][:3])

    def test_repeated_result_is_not_counted_and_next_game_still_counts(self):
        p = self.players[10]
        args = (p["user_id"], p["leaderboard_token"], "easy", True, 2, 0)
        self.assertFalse(ratings.record_result("fixture_game_10", *args))
        self.assertTrue(ratings.record_result("fixture_second_10", *args))
        self.assertEqual(ratings.public_profile(p["user_id"])["all_time"]["overall"]["games_played"], 2)

    def test_invalid_week_falls_back_to_current_period(self):
        for requested in ("2026-W99", "0000-W01", "9999-W52", "definitely-not-a-week"):
            with self.subTest(requested=requested):
                self.assertEqual(ratings.leaderboard(week=requested, limit=1)["period_key"],
                                 ratings.leaderboard(week="current", limit=1)["period_key"])


if __name__ == "__main__":
    unittest.main()
