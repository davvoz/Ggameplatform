"""
The weekly ranking of one game, as the game itself shows it. The order is the
platform's own (LeaderboardRepository), so the game and the platform's page
always agree.
"""

from sqlalchemy.orm import Session

from app.leaderboard_repository import LeaderboardRepository
from app.models import User

# Places sent to the game, which scrolls through them.
SHOWN = 50
# Enough to find the place of any player, also far from the top.
EVERYBODY = 100_000


def _is_ranked(user: User | None) -> bool:
    """Guests and banned players are left out of the platform's leaderboards."""
    return user is not None and not user.is_anonymous and not user.banned


def weekly(db: Session, game_id: str, user_id: str | None) -> dict:
    """
    This week's first places, how many of them win (`paid`), how many players
    there are, and the place of who asks (`me`, None without a score yet).
    """
    def entry(row: dict) -> dict:
        steem = row["steem_username"] or None
        return {"rank": row["rank"], "name": steem or row["username"], "steem": steem,
                "score": row["score"], "me": row["user_id"] == user_id}

    rows = LeaderboardRepository(db).get_weekly_leaderboard(game_id, limit=EVERYBODY)
    mine = next((entry(row) for row in rows if row["user_id"] == user_id), None)
    return {
        "entries": [entry(row) for row in rows[:SHOWN]],
        "me": mine,
        "players": len(rows),
        "paid": LeaderboardRepository.WINNERS_PER_GAME,
        "ranked": user_id is not None and _is_ranked(db.get(User, user_id)),
    }
