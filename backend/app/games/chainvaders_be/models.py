"""Chainvaders: one row for each player, with the best stars of every level won."""

from sqlalchemy import Column, Float, String, Text

from app.models import Base


class ChainvadersCareer(Base):
    __tablename__ = "chainvaders_careers"

    user_id = Column(String, primary_key=True)
    stars = Column(Text, nullable=False)         # {"world-level": stars}, both from 0, as JSON
    updated_at = Column(Float, nullable=False)
