# fastapi_app/models/orchestration.py - SIMPLIFIED

from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from fastapi_app.core.database import Base


class OrchestrationLog(Base):
    __tablename__ = "orchestration_logs"

    id = Column(Integer, primary_key=True, index=True)
    workflow_id = Column(Integer, nullable=True, index=True)  # ✅ No ForeignKey
    workflow_name = Column(String(255), nullable=True)
    ticket_id = Column(Integer, nullable=True, index=True)  # ✅ No ForeignKey
    status = Column(String(50), default="pending")
    priority = Column(String(20), default="MEDIUM")
    progress = Column(Integer, default=0)
    tickets_processed = Column(Integer, default=0)
    retries = Column(Integer, default=0)
    current_step = Column(String(255), nullable=True)
    total_steps = Column(Integer, default=0)
    current_step_number = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    cpu_usage = Column(Integer, default=0)
    memory_usage = Column(Integer, default=0)
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    triggered_by_id = Column(Integer, nullable=True)  # ✅ No ForeignKey
    triggered_by_system = Column(String(100), nullable=True) 
    
    # ✅ ONLY KEEP THESE RELATIONSHIPS
    steps = relationship("OrchestrationStep", back_populates="execution", cascade="all, delete-orphan")
    events = relationship("OrchestrationEvent", back_populates="execution", cascade="all, delete-orphan")


class OrchestrationStep(Base):
    __tablename__ = "orchestration_steps"

    id = Column(Integer, primary_key=True, index=True)
    execution_id = Column(Integer, ForeignKey("orchestration_logs.id"), nullable=False)  # ✅ Required
    title = Column(String(255), nullable=False)
    status = Column(String(50), default="pending")
    order = Column(Integer, default=0)
    node_type = Column(String(50), nullable=True)
    duration_label = Column(String(50), nullable=True)
    result = Column(Text, nullable=True)
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    
    execution = relationship("OrchestrationLog", back_populates="steps")  # ✅ Required


class OrchestrationEvent(Base):
    __tablename__ = "orchestration_events"

    id = Column(Integer, primary_key=True, index=True)
    execution_id = Column(Integer, ForeignKey("orchestration_logs.id"), nullable=False)  # ✅ Required
    level = Column(String(20), default="INFO")
    message = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    execution = relationship("OrchestrationLog", back_populates="events")  # ✅ Required