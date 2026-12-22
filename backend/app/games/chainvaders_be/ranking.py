"""The weekly ranking of Chainvaders as the game shows it (see app.weekly_ranking)."""

from sqlalchemy.orm import Session

from app import weekly_ranking

GAME_ID = "chainvaders"
# Places sent to the game.
SHOWN = weekly_ranking.SHOWN


def weekly(db: Session, user_id: str | None) -> dict:
    return weekly_ranking.weekly(db, GAME_ID, user_id)
