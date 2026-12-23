from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from fastapi_app.core.database import Base
from datetime import datetime
from sqlalchemy import Text


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    email = Column(String(255), unique=True, index=True, nullable=False)

    password = Column(String(255), nullable=True)

    role = Column(String(100), default="user")

    is_online = Column(Boolean, default=False)
    image = Column(Text, nullable=True)
        # Add these fields for password reset
    reset_token = Column(String(255), nullable=True)
    reset_token_expires = Column(DateTime, nullable=True)
   
    # PROFILE FIELDS
    full_name = Column(String(255))
    department = Column(String(255))
    contact = Column(String(20), nullable=True)
    projects = relationship("Project", back_populates="user")
    profile_picture = Column(Text, nullable=True)
    level = Column(String(50), nullable=True, default="Junior")

    #  ACCOUNT FIELDS
    invite_token = Column(String(500), nullable=True)
    token_expiry = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)
    last_login_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    #  NOTIFICATION SETTINGS (FROM BOTH VERSIONS)
    notif_email = Column(Boolean, default=True)
    notif_push = Column(Boolean, default=True)
    notif_ticket = Column(Boolean, default=True)
    notif_weekly = Column(Boolean, default=False)
    notif_mention = Column(Boolean, default=True)

    #  SECURITY SETTINGS (FROM FIRST VERSION)
    login_alerts = Column(Boolean, default=False)   # Email when new device logs in
    login_history = Column(Boolean, default=False)  # Keep login history record

    project = Column(String(255), nullable=True)

    # for storing previous role
    previous_role = Column(String(100), nullable=True)


    # Add to fastapi_app/models/user.py
two_factor_enabled = Column(Boolean, default=False)
two_factor_secret = Column(String(255), nullable=True)
two_factor_setup_completed = Column(Boolean, default=False)
two_factor_backup_codes = Column(String(500), nullable=True)  # Store encrypted backup codes

#For send mail credentials we need to add column
must_change_password = Column(Boolean, default=False)

 # for storing previous role
previous_role = Column(String(100), nullable=True)


class UserPreferences(Base):
    """Persisted preferences; dropdown changes are shared with current teammates."""
    __tablename__ = "user_preferences"

    user_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    language = Column(String(50), nullable=False, default="English")
    timezone = Column(String(50), nullable=False, default="Asia/Kolkata")
    date_format = Column(String(20), nullable=False, default="DD/MM/YYYY")
    time_format = Column(String(10), nullable=False, default="12h")
    theme = Column(String(20), nullable=False, default="light")
    sound_enabled = Column(Boolean, nullable=False, default=True)
    font_size = Column(String(20), nullable=False, default="medium")
    email_notifications = Column(Boolean, nullable=False, default=True)
