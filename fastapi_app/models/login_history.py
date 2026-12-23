from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.sql import func
from fastapi_app.core.database import Base


class LoginHistory(Base):
    __tablename__ = "login_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    login_time = Column(DateTime, server_default=func.now())
    ip_address = Column(String(45), nullable=True)
    device_type = Column(String(100), nullable=True)
    browser = Column(String(100), nullable=True)
    operating_system = Column(String(100), nullable=True)
    location = Column(String(255), nullable=True)
    login_status = Column(String(50), default="success")
    created_at = Column(DateTime, server_default=func.now())