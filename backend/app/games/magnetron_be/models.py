"""Magnetron: one row for each player, with what was done in every mission."""

from sqlalchemy import Column, Float, String, Text

from app.models import Base


class MagnetronCareer(Base):
    __tablename__ = "magnetron_careers"

    user_id = Column(String, primary_key=True)
    missions = Column(Text, nullable=False)      # {"1": {"won": true, "best": 1234}}, by mission number, as JSON
    updated_at = Column(Float, nullable=False)
