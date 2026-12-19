"""
The stars on the database. The game sends all the stars it knows and the
server keeps the best of every level, so a request repeated, late or lost
never takes anything away.
"""

import json

from sqlalchemy.orm import Session

from .models import ChainvadersCareer

# As in the game (js/config/Worlds.js).
WORLDS = 5
LEVELS_PER_WORLD = 10
MAX_STARS = 3
LEVELS = frozenset(f"{world}-{level}" for world in range(WORLDS) for level in range(LEVELS_PER_WORLD))


class UnknownLevelError(Exception):
    """The game sent a level that does not exist."""


def load_stars(db: Session, user_id: str) -> dict:
    row = db.get(ChainvadersCareer, user_id)
    return json.loads(row.stars) if row else {}


def add_stars(db: Session, user_id: str, stars: dict, now: float) -> dict:
    """Keeps the best of the stars saved and of these. @returns all of them."""
    if not LEVELS.issuperset(stars):
        raise UnknownLevelError
    row = db.get(ChainvadersCareer, user_id)
    saved = json.loads(row.stars) if row else {}
    best = {level: max(saved.get(level, 0), stars.get(level, 0)) for level in saved.keys() | stars.keys()}
    if best == saved:
        return saved
    if row is None:
        row = ChainvadersCareer(user_id=user_id)
        db.add(row)
    row.stars = json.dumps(best, sort_keys=True)
    row.updated_at = now
    db.commit()
    return best
