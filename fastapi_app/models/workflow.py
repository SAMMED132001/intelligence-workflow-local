# fastapi_app/models/workflow.py
from sqlalchemy import Column, Integer, String, Float, DateTime, Text, JSON, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
import enum
from fastapi_app.core.database import Base


class WorkflowStatus(str, enum.Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    ARCHIVED = "archived"
    DRAFT = "draft"


class WorkflowTriggerType(str, enum.Enum):
    MANUAL = "manual"
    SCHEDULED = "scheduled"
    EVENT_BASED = "event_based"
    API_WEBHOOK = "api_webhook"


class Workflow(Base):
    __tablename__ = "workflows"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    workflow_code = Column(String(100), unique=True, index=True)
    description = Column(Text, nullable=True)
    trigger_type = Column(String(50), default="manual")
    owner_team = Column(String(255), default="default")
    status = Column(String(50), default="active")
    execution_count = Column(Integer, default=0)
    failed_count = Column(Integer, default=0)
    success_rate = Column(Float, default=0.0)
    last_run = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # JSON FIELDS FOR BUILDER
    nodes = Column(JSON, default=list)
    edges = Column(JSON, default=list)
    config = Column(JSON, default=dict)
    
    # Relationships
    #executions = relationship("OrchestrationLog", back_populates="workflow", lazy="dynamic")

    def update_success_rate(self):
        """Calculate and update success rate based on executions"""
        if self.execution_count > 0:
            success_count = self.execution_count - self.failed_count
            self.success_rate = round((success_count / self.execution_count) * 100, 1)
        else:
            self.success_rate = 0.0
        return self.success_rate