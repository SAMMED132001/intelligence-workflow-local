from sqlalchemy import Column, Integer, ForeignKey, Boolean, DateTime
from datetime import datetime
from fastapi_app.core.database import Base


class TeamMember(Base):
    __tablename__ = "team_members"

    id = Column(Integer, primary_key=True, index=True)

    team_id = Column(Integer, ForeignKey("teams.id"))

    user_id = Column(Integer, ForeignKey("users.id"))

    is_team_lead = Column(Boolean, default=False)

    added_at = Column(DateTime, default=datetime.utcnow)