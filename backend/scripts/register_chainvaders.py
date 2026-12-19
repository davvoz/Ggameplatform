"""
Idempotent registration script for Chainvaders.

Registers (or fully updates) the game record, its XP rules, its quests and its
weekly leaderboard rewards. Safe to run multiple times: the play count and the
players' quest progress are kept.

    python scripts/register_chainvaders.py

Ranked / STEEM:
  The game is ranked from day one: the platform keeps each player's best score
  of the week. The coin rewards are copied from REWARDS_FROM, STEEM amounts
  included.

  Whether STEEM is paid rotates every week (the "STEEM Rewards" switch of the
  game in the admin). This script switches it off only when it creates the
  game; afterwards it never touches it, so running it again is safe.
"""

import sys
import json
import uuid
import traceback
from pathlib import Path
from datetime import datetime, timezone

# Windows console (cp1252) can't encode emoji — force UTF-8 output.
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

sys.path.insert(0, str(Path(__file__).parent.parent))

from app.database import get_db_session
from app.models import Game, LeaderboardReward, Quest, XPRule

GAME_ID = "chainvaders"
RANKED_STATUS_ID = 5
REWARDS_FROM = "blocky-road"

NOW = datetime.now(timezone.utc).isoformat()

GAME_DATA = {
    "game_id": GAME_ID,
    "title": "Chainvaders",
    "description": (
        "The invaders are coming and you are out of bullets. Good thing they "
        "make great ammo! Grab an alien, fire it back into the formation and "
        "blow up three or more of a kind. Set off chain reactions, keep the "
        "combo burning from GREAT! to GODLIKE! and top the weekly leaderboard "
        "before the invasion crosses the line."
    ),
    "author": "Cur8 Games",
    "version": "1.0.0",
    "thumbnail": "thumbnail.png",
    "entry_point": "index.html",
    "category": "puzzle",
    "tags": json.dumps(["puzzle", "shooter", "pixel-art", "match-3", "ranked", "one-button"]),
    "status_id": RANKED_STATUS_ID,
    "steem_rewards_enabled": 0,  # only for a new game, see above
    "extra_data": json.dumps({
        "orientation": "any",
        "controls": "Touch: tap a column. Mouse: move and click. Keyboard: arrows or A/D, Space to grab and fire, P to pause.",
        "modes": ["Endless invasion"],
        "features": [
            "The invaders are your ammo: grab one, fire it back",
            "Chain reactions and a combo with five tiers, up to x6",
            "Bombs, armoured aliens and rockets join as the waves go on",
        ],
    }),
}

XP_RULES = [
    {
        "rule_id": f"{GAME_ID}_score",
        "game_id": GAME_ID,
        "rule_name": "Chainvaders - Score XP",
        "rule_type": "score_multiplier",
        "parameters": json.dumps({
            "multiplier": 0.0002,  # 100k points, a good run of 4 minutes, → 20 XP
            "max_xp": 60.0,
        }),
        "priority": 10,
        "is_active": 1,
    },
    {
        "rule_id": f"{GAME_ID}_time",
        "game_id": GAME_ID,
        "rule_name": "Chainvaders - Time XP",
        "rule_type": "time_bonus",
        "parameters": json.dumps({
            "xp_per_minute": 0.5,
            "max_minutes": 20.0,
        }),
        "priority": 5,
        "is_active": 1,
    },
]


def _daily_quest(title: str, description: str, target: int, field: str,
                 category: str, xp: int, coins: int) -> dict:
    """A quest that adds up a number of the runs of the day."""
    return {
        "title": f"Chainvaders: {title}",
        "description": description,
        "quest_type": "score",
        "target_value": target,
        "xp_reward": xp,
        "reward_coins": coins,
        "is_active": 1,
        "config": json.dumps({
            "game_id": GAME_ID, "extra_data_field": field, "category": category,
            "reset_period": "daily", "reset_on_complete": True,
        }),
    }


QUESTS = [
    _daily_quest("Return to Sender", "Blow up 800 aliens in Chainvaders today",
                 800, "enemies_defeated", "gameplay", 40, 5),
    _daily_quest("Hold the Line", "Survive 15 waves in Chainvaders today",
                 15, "waves_cleared", "gameplay", 45, 10),
    _daily_quest("Cosmic Chain", "Reach a COSMIC! combo in 2 runs of Chainvaders today",
                 2, "cosmic_runs", "skill", 50, 10),
]

_QUEST_TITLES = {q["title"] for q in QUESTS}


def _upsert_game(db, ts: str) -> str:
    existing = db.query(Game).filter(Game.game_id == GAME_ID).first()
    if existing:
        # The weekly STEEM rotation is set by hand in the admin: keep it.
        for key, value in GAME_DATA.items():
            if key not in ("game_id", "steem_rewards_enabled", "extra_data"):
                setattr(existing, key, value)
        # Merged, not replaced: the play count and anything added later stay.
        current = json.loads(existing.extra_data or "{}")
        existing.extra_data = json.dumps({**current, **json.loads(GAME_DATA["extra_data"])})
        existing.updated_at = ts
        return "updated"
    db.add(Game(created_at=ts, updated_at=ts, **GAME_DATA))
    return "created"


def _replace_xp_rules(db) -> None:
    for rule in db.query(XPRule).filter(XPRule.game_id == GAME_ID).all():
        db.delete(rule)
    db.flush()
    for rule_data in XP_RULES:
        db.add(XPRule(created_at=NOW, updated_at=NOW, **rule_data))


def _upsert_quests(db) -> None:
    # Updated in place: a new row would lose what players did today.
    existing = {q.title: q for q in db.query(Quest).filter(Quest.title.in_(_QUEST_TITLES)).all()}
    for quest_data in QUESTS:
        quest = existing.get(quest_data["title"])
        if quest is None:
            db.add(Quest(created_at=NOW, **quest_data))
            continue
        for key, value in quest_data.items():
            setattr(quest, key, value)


def _copy_rewards(db, ts: str) -> int:
    for reward in db.query(LeaderboardReward).filter(LeaderboardReward.game_id == GAME_ID).all():
        db.delete(reward)
    db.flush()

    source = db.query(LeaderboardReward).filter(
        LeaderboardReward.game_id == REWARDS_FROM,
        LeaderboardReward.is_active == 1,
    ).all()
    for reward in source:
        db.add(LeaderboardReward(
            reward_id=str(uuid.uuid4()),
            game_id=GAME_ID,
            rank_start=reward.rank_start,
            rank_end=reward.rank_end,
            steem_reward=reward.steem_reward,
            coin_reward=reward.coin_reward,
            description=reward.description,
            is_active=1,
            created_at=ts,
            updated_at=ts,
        ))
    return len(source)


def register_chainvaders() -> bool:
    print("=" * 60)
    print("👾  REGISTERING GAME: CHAINVADERS")
    print("=" * 60)
    with get_db_session() as db:
        try:
            ts = datetime.now(timezone.utc).isoformat()

            action = _upsert_game(db, ts)
            db.flush()
            _replace_xp_rules(db)
            _upsert_quests(db)
            rewards = _copy_rewards(db, ts)
            db.commit()

            print(f"\n✅  Game {action}: {GAME_DATA['title']} [{GAME_ID}]")
            print(f"  Status ID: {RANKED_STATUS_ID} (ranked)")
            steem = db.query(Game.steem_rewards_enabled).filter(Game.game_id == GAME_ID).scalar()
            print(f"  STEEM:     {'on' if steem else 'off'} this week (rotated by hand in the admin)")
            print(f"  XP rules:  {len(XP_RULES)}")
            print(f"  Quests:    {len(QUESTS)}")
            print(f"  Rewards:   {rewards} rank bands copied from {REWARDS_FROM}")
            print(f"  Entry:     /games/{GAME_ID}/{GAME_DATA['entry_point']}")
            return True
        except Exception as exc:
            db.rollback()
            print(f"\n❌  Registration failed: {exc}")
            traceback.print_exc()
            return False


if __name__ == "__main__":
    sys.exit(0 if register_chainvaders() else 1)
