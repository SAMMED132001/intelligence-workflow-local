from sqlalchemy import Column, Integer, String, Boolean, DateTime
from datetime import datetime
from fastapi_app.core.database import Base


class OTP(Base):
    __tablename__ = "otps"

    id = Column(Integer, primary_key=True, index=True)

    email = Column(String(255), index=True)

    otp = Column(String(10))

    expiry_time = Column(DateTime)

    is_used = Column(Boolean, default=False)

    purpose = Column(String(100), default="reset_password")

    created_at = Column(DateTime, default=datetime.utcnow)