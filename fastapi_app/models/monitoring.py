from datetime import datetime
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.sql import func
from fastapi_app.core.database import Base


class WorkflowExecution(Base):
    __tablename__ = "workflow_executions"

    id = Column(Integer, primary_key=True, index=True)
    workflow_name = Column(String(255), nullable=False)
    execution_status = Column(String(50), default="Active")
    execution_time_ms = Column(Integer, default=0)
    response_time_ms = Column(Integer, default=0)
    # ORM writes UTC explicitly; legacy server defaults remain schema-compatible.
    started_at = Column(DateTime(timezone=True), default=datetime.utcnow, server_default=func.now())
    completed_at = Column(DateTime(timezone=True), nullable=True)
    execution_date = Column(DateTime(timezone=True), default=datetime.utcnow, server_default=func.now())
    triggered_by = Column(String(255), nullable=True)
    project_id = Column(Integer, nullable=True)
    team_id = Column(Integer, nullable=True)


class ExecutionLog(Base):
    __tablename__ = "execution_logs"

    id = Column(Integer, primary_key=True, index=True)
    workflow_execution_id = Column(Integer, ForeignKey("workflow_executions.id"), nullable=True)
    title = Column(String(255), nullable=False)
    description = Column(String(1000), nullable=True)
    log_level = Column(String(50), default="INFO")
    execution_status = Column(String(50), nullable=False)
    execution_time = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, server_default=func.now())
