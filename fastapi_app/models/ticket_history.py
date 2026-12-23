from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from datetime import datetime
from fastapi_app.core.database import Base


class TicketHistory(Base):
    __tablename__ = "ticket_history"

    id = Column(Integer, primary_key=True, index=True)

    ticket_id = Column(Integer, ForeignKey("tickets.id"))

    changed_by = Column(Integer, ForeignKey("users.id"))

    field_changed = Column(String(255))

    old_value = Column(String(1000))

    new_value = Column(String(1000))

    changed_at = Column(DateTime, default=datetime.utcnow)