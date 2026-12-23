from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from fastapi_app.core.database import Base
from datetime import datetime
from sqlalchemy.orm import relationship


class Ticket(Base):
    __tablename__ = "tickets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=True)
    status = Column(String(50), default="Pending")
    priority = Column(String(50), default="Medium")
    issue_title = Column(String(255))
    tag = Column(String(50), nullable=True)
    description = Column(String(2000))
   
    screenshot = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    department = Column(String(255), nullable=False)
    project = Column(String(255), nullable=True)
    team = relationship("Team", back_populates="tickets")
    attachments = relationship("TicketAttachment", cascade="all, delete-orphan")


class TicketAttachment(Base):
    __tablename__ = "ticket_attachments"

    id = Column(Integer, primary_key=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"), nullable=False, index=True)
    filename = Column(String(500), nullable=False)

class DraftTicket(Base):
    __tablename__ = "draft_tickets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    department = Column(String(255), nullable=True)
    project = Column(String(255), nullable=True)

    priority = Column(String(50), nullable=True)
    issue_title = Column(String(255), nullable=True)
    tag = Column(String(50), nullable=True)
    description = Column(String(2000), nullable=True)
    screenshot = Column(String(500), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class TicketAssignment(Base):
    __tablename__ = "ticket_assignments"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    assigned_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)


class TicketComment(Base):
    __tablename__ = "ticket_comments"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    comment_text = Column(Text)  # Changed to Text for longer comments
    attachment = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
class TicketFeedback(Base):
    __tablename__ = "ticket_feedback"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("tickets.id"), nullable=False, unique=True)
    submitted_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    rating = Column(Integer, nullable=False)
    comment = Column(String(1000), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
