from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from datetime import datetime
from fastapi_app.core.database import Base
from sqlalchemy.orm import relationship


class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True, index=True)

    team_name = Column(String(255))

    
    project = Column(String(255), nullable=True)

    department = Column(String(255), nullable=True)

    description = Column(String(1000))

    team_color = Column(String(50))

    created_by = Column(Integer, ForeignKey("users.id"))

    created_at = Column(DateTime, default=datetime.utcnow)

    tickets = relationship("Ticket", back_populates="team")