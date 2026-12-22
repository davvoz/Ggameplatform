"""
Magnetron backend: the missions, the API and the ranking.

    cd backend && python -m unittest discover -s app/games/magnetron_be/tests -t .
"""

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import get_db
from app.games.magnetron_be import service
from app.games.magnetron_be.models import MagnetronCareer
from app.games.magnetron_be.router import GAME_ID, limiter, router
from app.leaderboard_repository import LeaderboardRepository
from app.models import Game, User, WeeklyLeaderboard
from app.user_auth import create_session_token

URL = "/api/magnetron/me/missions"
RANKING = "/api/magnetron/ranking"
T0 = 1_800_000_000.0
CREATED = "2026-12-01T00:00:00"


def memory_db():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    for model in (MagnetronCareer, User, Game, WeeklyLeaderboard):
        model.__table__.create(engine)
    return sessionmaker(bind=engine)


class ServiceTest(unittest.TestCase):
    def setUp(self):
        self.db = memory_db()()

    def tearDown(self):
        self.db.close()

    def test_a_mission_won_stays_won_and_the_best_score_only_grows(self):
        self.assertEqual(service.load_missions(self.db, "u1"), {})
        service.add_missions(self.db, "u1", {"1": {"won": True, "best": 900}}, T0)
        service.add_missions(self.db, "u1", {"1": {"won": False, "best": 400}, "2": {"won": False, "best": 50}}, T0 + 1)
        self.assertEqual(service.load_missions(self.db, "u1"),
                         {"1": {"won": True, "best": 900}, "2": {"won": False, "best": 50}})

    def test_players_do_not_share_missions(self):
        service.add_missions(self.db, "u1", {"1": {"won": True, "best": 1}}, T0)
        self.assertEqual(service.load_missions(self.db, "u2"), {})

    def test_nothing_new_writes_nothing(self):
        service.add_missions(self.db, "u1", {"1": {"won": True, "best": 10}}, T0)
        service.add_missions(self.db, "u1", {"1": {"won": False, "best": 5}}, T0 + 9)
        self.assertEqual(self.db.get(MagnetronCareer, "u1").updated_at, T0)

    def test_a_mission_that_does_not_exist_is_refused(self):
        with self.assertRaises(service.UnknownMissionError):
            service.add_missions(self.db, "u1", {"1": {"won": True, "best": 1}, "9": {"won": True, "best": 1}}, T0)
        self.assertEqual(service.load_missions(self.db, "u1"), {})


class ApiTest(unittest.TestCase):
    def setUp(self):
        self.sessions = memory_db()

        def database():
            with self.sessions() as db:
                yield db

        app = FastAPI()
        app.state.limiter = limiter
        app.include_router(router)
        app.dependency_overrides[get_db] = database
        self.client = TestClient(app)

    def sign_in(self, user_id="u1"):
        self.client.cookies.set("session_token", create_session_token(user_id))

    def test_missions_come_back_on_the_next_visit(self):
        self.sign_in()
        self.assertEqual(self.client.get(URL).json(), {"missions": {}})
        sent = {"missions": {"1": {"won": True, "best": 4200}}}
        self.assertEqual(self.client.put(URL, json=sent).json(), sent)
        self.assertEqual(self.client.get(URL).json(), sent)

    def test_wrong_requests_are_refused(self):
        self.assertEqual(self.client.get(URL).status_code, 401)
        self.sign_in()
        wrong = (({"1": {"best": -1}}, 422), ({"1": {"best": service.MAX_SCORE + 1}}, 422), ({"3": {"won": True}}, 400))
        for missions, code in wrong:
            self.assertEqual(self.client.put(URL, json={"missions": missions}).status_code, code)

    def test_the_ranking_is_this_game_s_weekly_leaderboard(self):
        start, end = LeaderboardRepository.get_current_week()
        with self.sessions() as db:
            for game_id in (GAME_ID, "chainvaders"):
                db.add(Game(game_id=game_id, title=game_id, entry_point="index.html", created_at=CREATED, updated_at=CREATED))
            db.add(User(user_id="u1", username="first", steem_username="luciojolly",
                        is_anonymous=0, banned=0, created_at=CREATED))
            db.add(User(user_id="u2", username="second", is_anonymous=0, banned=0, created_at=CREATED))
            for user_id, game_id, score in (("u1", GAME_ID, 900), ("u2", GAME_ID, 1200), ("u1", "chainvaders", 99999)):
                db.add(WeeklyLeaderboard(entry_id=f"{user_id}-{game_id}", week_start=start, week_end=end, user_id=user_id,
                                         game_id=game_id, score=score, created_at=CREATED, updated_at=CREATED))
            db.commit()
        self.sign_in()
        board = self.client.get(RANKING).json()
        self.assertEqual([(entry["name"], entry["score"]) for entry in board["entries"]], [("second", 1200), ("luciojolly", 900)])
        self.assertEqual(board["me"]["rank"], 2)
        self.assertTrue(board["ranked"])
        self.assertEqual(board["players"], 2)


if __name__ == "__main__":
    unittest.main()
