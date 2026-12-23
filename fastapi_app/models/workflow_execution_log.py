from sqlalchemy import Column, Integer, ForeignKey, String, DateTime
from sqlalchemy.sql import func
from fastapi_app.core.database import Base


class WorkflowExecutionLog(Base):
    __tablename__ = "workflow_execution_logs"

    id = Column(Integer, primary_key=True, index=True)

    workflow_id = Column(Integer, ForeignKey("workflows.id"))

    ticket_id = Column(Integer, nullable=True)

    status = Column(String(50), default="success")

    error_message = Column(String(1000), nullable=True)

    executed_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )