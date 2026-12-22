"""
Magnetron API (mounted in main.py): the missions won and the weekly ranking.

  GET  /api/magnetron/health
  GET  /api/magnetron/me/missions               my missions          -> {missions: {"1": {won, best}}}
  PUT  /api/magnetron/me/missions  {missions}   add what I did       -> {missions}, the best of each
  GET  /api/magnetron/ranking                   this week's first places, and mine when signed in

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

from app import weekly_ranking
from app.database import get_db
from app.user_auth import CurrentUserId, get_current_user_id

from . import service

GAME_ID = "magnetron"

router = APIRouter(prefix="/api/magnetron", tags=["Magnetron"])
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


class MissionRecord(BaseModel):
    won: bool = False
    best: int = Field(default=0, ge=0, le=service.MAX_SCORE)


class MissionsRequest(BaseModel):
    missions: dict[str, MissionRecord] = Field(max_length=len(service.MISSIONS))


@router.get("/health")
async def health():
    return {"status": "ok", "service": GAME_ID}


@router.get("/me/missions")
def my_missions(user_id: CurrentUserId, db: Db):
    return {"missions": service.load_missions(db, user_id)}


@router.put("/me/missions", responses={400: {"description": "Unknown mission"}})
@limiter.limit("60/minute")
def add_my_missions(request: Request, body: MissionsRequest, user_id: CurrentUserId, db: Db, now: Now):
    sent = {number: record.model_dump() for number, record in body.missions.items()}
    try:
        return {"missions": service.add_missions(db, user_id, sent, now)}
    except service.UnknownMissionError as error:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "unknown_mission") from error


@router.get("/ranking")
@limiter.limit("60/minute")
def weekly_ranking_of_survivor(request: Request, user_id: MaybeUser, db: Db):
    return weekly_ranking.weekly(db, GAME_ID, user_id)
