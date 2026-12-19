"""
Chainvaders API (mounted in main.py): the stars of the LEVELS mode and the weekly ranking.

  GET  /api/chainvaders/health
  GET  /api/chainvaders/me/stars             my stars             -> {stars: {"0-3": 2}}
  PUT  /api/chainvaders/me/stars  {stars}    add the ones I won   -> {stars}, the best of each level
  GET  /api/chainvaders/ranking              this week's first places, and mine when signed in

The scores of the ranked mode, SURVIVOR, do not pass from here: they reach the
leaderboard through the platform's normal session flow. The ranking only reads it.
"""

import time
from typing import Annotated, Optional

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.database import get_db
from app.user_auth import CurrentUserId, get_current_user_id

from . import ranking, service

router = APIRouter(prefix="/api/chainvaders", tags=["Chainvaders"])
limiter = Limiter(key_func=get_remote_address)


def get_now() -> float:
    """The server clock; tests override it."""
    return time.time()


def optional_user_id(session_token: Annotated[Optional[str], Cookie()] = None) -> Optional[str]:
    """The player, when signed in; anyone may read the ranking."""
    if not session_token:
        return None
    try:
        return get_current_user_id(session_token)
    except HTTPException:
        return None


Db = Annotated[Session, Depends(get_db)]
Now = Annotated[float, Depends(get_now)]
MaybeUser = Annotated[Optional[str], Depends(optional_user_id)]
Stars = Annotated[int, Field(ge=1, le=service.MAX_STARS)]


class StarsRequest(BaseModel):
    stars: dict[str, Stars] = Field(max_length=len(service.LEVELS))


@router.get("/health")
async def health():
    return {"status": "ok", "service": "chainvaders"}


@router.get("/me/stars")
def my_stars(user_id: CurrentUserId, db: Db):
    return {"stars": service.load_stars(db, user_id)}


@router.put("/me/stars", responses={400: {"description": "Unknown level"}})
@limiter.limit("60/minute")
def add_my_stars(request: Request, body: StarsRequest, user_id: CurrentUserId, db: Db, now: Now):
    try:
        return {"stars": service.add_stars(db, user_id, body.stars, now)}
    except service.UnknownLevelError as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "unknown_level") from error


@router.get("/ranking")
@limiter.limit("60/minute")
def weekly_ranking(request: Request, user_id: MaybeUser, db: Db):
    return ranking.weekly(db, user_id)
