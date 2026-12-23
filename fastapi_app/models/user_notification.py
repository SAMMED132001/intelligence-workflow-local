# from sqlalchemy import Column, Integer, String, Boolean, DateTime
# from datetime import datetime
# from fastapi_app.core.database import Base


# class Notification(Base):
#     __tablename__ = "user_notifications"

#     id = Column(Integer, primary_key=True, index=True)

#     message = Column(String(1000))

#     is_read = Column(Boolean, default=False)

#     created_at = Column(DateTime, default=datetime.utcnow)
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from datetime import datetime
from fastapi_app.core.database import Base



class Notification(Base):
    __tablename__ = "user_notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=True)      # ← ADD THIS
    message = Column(String(1000))
    type = Column(String(50), default="info")       # ← ADD THIS
    ticket = Column(String(100), nullable=True)     # ← ADD THIS
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)