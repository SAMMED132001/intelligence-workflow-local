from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.sql import func
from fastapi_app.core.database import Base


class SLARecord(Base):
    __tablename__ = "sla_records"

    id = Column(Integer, primary_key=True, index=True)
    team_id = Column(Integer, nullable=True)
    compliance_percentage = Column(Float, default=0.0)
    resolution_time_hours = Column(Float, default=0.0)
    # period stores the week label shown on the SLA Trend chart (e.g. "Week 1", "Jan W1")
    period = Column(String(50), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class TeamPerformance(Base):
    __tablename__ = "team_performances"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    agent_name = Column(String(255), nullable=True)
    tickets_resolved = Column(Integer, default=0)
    average_resolution_time = Column(Float, default=0.0)
    csat_score = Column(Float, default=0.0)
    performance_rating = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class TicketAnalytics(Base):
    __tablename__ = "ticket_analytics"

    id = Column(Integer, primary_key=True, index=True)
    # month label shown on the Ticket Volume chart (e.g. "Jan", "Feb")
    month = Column(String(20), nullable=False)
    low_priority = Column(Integer, default=0)
    medium_priority = Column(Integer, default=0)
    high_priority = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
