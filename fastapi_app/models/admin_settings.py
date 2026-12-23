from sqlalchemy import Column, Integer, String, Boolean
from fastapi_app.core.database import Base


class AdminSettings(Base):
    
    __tablename__ = "admin_settings"

    id = Column(Integer, primary_key=True, index=True)
    org_name = Column(String(255), default="Support Hub")
    timezone = Column(String(100), default="UTC-5 (Eastern Time)")
    default_language = Column(String(100), default="English (US)")
    maintenance_mode = Column(Boolean, default=False)
    two_factor_enabled = Column(Boolean, default=False)
    sso_enabled = Column(Boolean, default=False)
    session_timeout_hours = Column(Integer, default=8)
    audit_logging_enabled = Column(Boolean, default=True)
    notif_email_alerts = Column(Boolean, default=True)
    notif_sla_breach = Column(Boolean, default=True)
    notif_ai_anomaly = Column(Boolean, default=True)
    notif_weekly_summary = Column(Boolean, default=True)
    integration_auto_retry = Column(Boolean, default=True)
    integration_debug_mode = Column(Boolean, default=False)
    data_retention_days = Column(Integer, default=365)
    backup_frequency = Column(String(20), default="Daily")
    data_compression_enabled = Column(Boolean, default=True)
    smtp_host = Column(String(255), default="smtp.gmail.com")
    smtp_port = Column(String(10), default="587")
    from_address = Column(String(255), default="noreply@supporthub.io")
