# fastapi_app/models/ai_insights.py - Ensure correct field names

from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime, Text
from datetime import datetime
from fastapi_app.core.database import Base


class AISettings(Base):
    __tablename__ = "ai_settings"

    id = Column(Integer, primary_key=True, index=True)
    ai_enabled = Column(Boolean, default=True)
    auto_assignment = Column(Boolean, default=True)
    learning_enabled = Column(Boolean, default=True)
    priority_based_routing = Column(Boolean, default=True)
    confidence_threshold = Column(Float, default=80.0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AIRoutingRule(Base):
    __tablename__ = "ai_routing_rules"

    id = Column(Integer, primary_key=True, index=True)
    priority = Column(String(50))
    auto_assign = Column(Boolean, default=True)
    sla_hours = Column(Integer, default=24)
    queue_type = Column(String(100), default="general")
    department_id = Column(Integer, nullable=True)
    team_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AIAssignmentLog(Base):
    __tablename__ = "ai_assignment_logs"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, nullable=True, index=True)
    ticket_category = Column(String(100), nullable=True)
    assigned_agent = Column(String(255), nullable=True)  # ✅ Correct field name
    assigned_team = Column(String(255), nullable=True)
    team_lead = Column(String(255), nullable=True)
    confidence_score = Column(Float, nullable=True)
    reason = Column(String(500), nullable=True)
    assignment_method = Column(String(50), default="AI")
    was_reassigned = Column(Boolean, default=False)
    csat_score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)