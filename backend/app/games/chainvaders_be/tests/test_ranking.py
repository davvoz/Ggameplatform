"""The weekly ranking in the game: the platform's order, Steem names, my own place."""

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import get_db
from app.games.chainvaders_be import ranking
from app.games.chainvaders_be.router import limiter, router
from app.leaderboard_repository import LeaderboardRepository
from app.models import Game, User, WeeklyLeaderboard
from app.user_auth import create_session_token

URL = "/api/chainvaders/ranking"
CREATED = "2026-12-01T00:00:00"


def memory_db():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    for model in (User, Game, WeeklyLeaderboard):
        model.__table__.create(engine)
    return sessionmaker(bind=engine)


def add_user(db, user_id, steem=None, anonymous=0, banned=0):
    db.add(User(user_id=user_id, username=f"name_{user_id}", steem_username=steem,
                is_anonymous=anonymous, banned=banned, created_at=CREATED))


def add_game(db, game_id):
    db.add(Game(game_id=game_id, title=game_id, entry_point="index.html", created_at=CREATED, updated_at=CREATED))


def add_score(db, user_id, score, game_id=ranking.GAME_ID, week=None):
    start, end = week or LeaderboardRepository.get_current_week()
    db.add(WeeklyLeaderboard(entry_id=f"{user_id}-{game_id}-{start}", week_start=start, week_end=end, user_id=user_id,
                             game_id=game_id, score=score, created_at=CREATED, updated_at=CREATED))


class RankingTest(unittest.TestCase):
    def setUp(self):
        self.sessions = memory_db()
        with self.sessions() as db:
            add_game(db, ranking.GAME_ID)
            add_game(db, "other")
            add_user(db, "u1", "luciojolly")
            add_user(db, "u2")
            add_user(db, "u3", "slow-mo")
            add_user(db, "g1", anonymous=1)
            add_user(db, "b1", "cheater", banned=1)
            db.commit()

        def database():
            with self.sessions() as db:
                yield db

        app = FastAPI()
        app.state.limiter = limiter
        app.include_router(router)
        app.dependency_overrides[get_db] = database
        self.client = TestClient(app)

    def add_scores(self, *scores, **more):
        with self.sessions() as db:
            for user_id, score in scores:
                add_score(db, user_id, score, **more)
            db.commit()

    def ask(self, user_id=None):
        if user_id:
            self.client.cookies.set("session_token", create_session_token(user_id))
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_best_first_with_steem_names_and_my_own_row(self):
        self.add_scores(("u1", 100), ("u2", 300), ("u3", 200))
        board = self.ask("u3")
        self.assertEqual([(e["rank"], e["name"], e["steem"], e["score"], e["me"]) for e in board["entries"]], [
            (1, "name_u2", None, 300, False), (2, "slow-mo", "slow-mo", 200, True), (3, "luciojolly", "luciojolly", 100, False)])
        self.assertEqual(board["me"], board["entries"][1])
        self.assertEqual((board["players"], board["paid"], board["ranked"]), (3, 10, True))

    def test_only_this_game_and_this_week(self):
        self.add_scores(("u1", 100), game_id="other")
        self.add_scores(("u1", 100), week=LeaderboardRepository.get_previous_week())
        board = self.ask("u1")
        self.assertEqual((board["entries"], board["me"], board["players"], board["ranked"]), ([], None, 0, True))

    def test_my_place_is_known_beyond_the_ones_shown(self):
        with self.sessions() as db:
            for i in range(ranking.SHOWN):
                add_user(db, f"p{i}")
                add_score(db, f"p{i}", 1000 + i)
            db.commit()
        self.add_scores(("u1", 5))
        board = self.ask("u1")
        self.assertEqual(len(board["entries"]), ranking.SHOWN)
        self.assertFalse(any(e["me"] for e in board["entries"]))
        self.assertEqual((board["me"]["rank"], board["players"]), (ranking.SHOWN + 1, ranking.SHOWN + 1))

    def test_who_cannot_be_ranked_can_still_look(self):
        self.add_scores(("u1", 100))
        self.client.cookies.set("session_token", "nonsense")
        self.assertFalse(self.ask()["ranked"])
        for user_id in ("g1", "b1", "nobody"):
            board = self.ask(user_id)
            self.assertEqual((board["ranked"], board["me"], len(board["entries"])), (False, None, 1))


if __name__ == "__main__":
    unittest.main()
