"""
Chainvaders backend: the stars of the levels and the API.

    cd backend && python -m unittest discover -s app/games/chainvaders_be/tests -t .
"""

import unittest

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import get_db
from app.games.chainvaders_be import service
from app.games.chainvaders_be.models import ChainvadersCareer
from app.games.chainvaders_be.router import limiter, router
from app.user_auth import create_session_token

URL = "/api/chainvaders/me/stars"
T0 = 1_800_000_000.0


def memory_db():
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    ChainvadersCareer.__table__.create(engine)
    return sessionmaker(bind=engine)


class ServiceTest(unittest.TestCase):
    def setUp(self):
        self.db = memory_db()()

    def tearDown(self):
        self.db.close()

    def test_the_best_result_of_every_level_stays(self):
        self.assertEqual(service.load_stars(self.db, "u1"), {})
        service.add_stars(self.db, "u1", {"0-0": 3, "0-1": 1}, T0)
        service.add_stars(self.db, "u1", {"0-0": 1, "0-1": 2, "0-2": 1}, T0 + 1)
        self.assertEqual(service.load_stars(self.db, "u1"), {"0-0": 3, "0-1": 2, "0-2": 1})

    def test_players_do_not_share_stars(self):
        service.add_stars(self.db, "u1", {"0-0": 3}, T0)
        self.assertEqual(service.load_stars(self.db, "u2"), {})

    def test_nothing_new_writes_nothing(self):
        service.add_stars(self.db, "u1", {"0-0": 3}, T0)
        service.add_stars(self.db, "u1", {"0-0": 2}, T0 + 9)
        self.assertEqual(self.db.get(ChainvadersCareer, "u1").updated_at, T0)

    def test_a_level_that_does_not_exist_is_refused(self):
        with self.assertRaises(service.UnknownLevelError):
            service.add_stars(self.db, "u1", {"0-0": 3, "5-0": 3}, T0)
        self.assertEqual(service.load_stars(self.db, "u1"), {})


class ApiTest(unittest.TestCase):
    def setUp(self):
        sessions = memory_db()

        def database():
            with sessions() as db:
                yield db

        app = FastAPI()
        app.state.limiter = limiter
        app.include_router(router)
        app.dependency_overrides[get_db] = database
        self.client = TestClient(app)

    def sign_in(self):
        self.client.cookies.set("session_token", create_session_token("u1"))

    def test_stars_come_back_on_the_next_visit(self):
        self.sign_in()
        self.assertEqual(self.client.get(URL).json(), {"stars": {}})
        self.assertEqual(self.client.put(URL, json={"stars": {"0-9": 2}}).json(), {"stars": {"0-9": 2}})
        self.assertEqual(self.client.get(URL).json(), {"stars": {"0-9": 2}})

    def test_wrong_requests_are_refused(self):
        self.assertEqual(self.client.get(URL).status_code, 401)
        self.sign_in()
        for stars, code in (({"0-0": 4}, 422), ({"0-0": 0}, 422), ({"9-9": 1}, 400)):
            self.assertEqual(self.client.put(URL, json={"stars": stars}).status_code, code)


if __name__ == "__main__":
    unittest.main()
