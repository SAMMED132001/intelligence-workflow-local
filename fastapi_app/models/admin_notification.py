# fastapi_app/models/admin_notification.py

from sqlalchemy import Column, Integer, String, Boolean, DateTime
from datetime import datetime
from fastapi_app.core.database import Base


class AdminNotification(Base):
    __tablename__ = "admin_notifications"

    id = Column(Integer, primary_key=True, index=True)

    title = Column(String(255))
    message = Column(String(1000))

    category = Column(String(100))   # Workflow, SLA, API, User, System
    type = Column(String(50))        # info, warning, success, error

    is_read = Column(Boolean, default=False)

    created_at = Column(DateTime, default=datetime.utcnow)