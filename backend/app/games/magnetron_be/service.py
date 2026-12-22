"""
The missions on the database. The game sends all it knows and the server
keeps the best of both: a mission once won stays won, and the best score of
each mission only grows. A request repeated, late or lost never takes
anything away.
"""

import json

from sqlalchemy.orm import Session

from .models import MagnetronCareer

# As in the game (js/config/Mission.js).
MISSIONS = frozenset({"1", "2"})
# No run of a mission comes near it; a score past it is not a real one.
MAX_SCORE = 10_000_000


class UnknownMissionError(Exception):
    """The game sent a mission that does not exist."""


def _best_of(saved: dict, sent: dict) -> dict:
    return {
        "won": bool(saved.get("won")) or bool(sent.get("won")),
        "best": max(int(saved.get("best", 0)), int(sent.get("best", 0))),
    }


def load_missions(db: Session, user_id: str) -> dict:
    row = db.get(MagnetronCareer, user_id)
    return json.loads(row.missions) if row else {}


def add_missions(db: Session, user_id: str, missions: dict, now: float) -> dict:
    """Keeps the best of the missions saved and of these. @returns all of them."""
    if not MISSIONS.issuperset(missions):
        raise UnknownMissionError
    row = db.get(MagnetronCareer, user_id)
    saved = json.loads(row.missions) if row else {}
    best = {number: _best_of(saved.get(number, {}), missions.get(number, {})) for number in saved.keys() | missions.keys()}
    if best == saved:
        return saved
    if row is None:
        row = MagnetronCareer(user_id=user_id)
        db.add(row)
    row.missions = json.dumps(best, sort_keys=True)
    row.updated_at = now
    db.commit()
    return best
