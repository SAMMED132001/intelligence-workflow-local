from datetime import datetime
from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy.orm import relationship
from fastapi_app.core.database import Base


class Project(Base):
    __tablename__ = "projects"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    department_id = Column(
        Integer,
        ForeignKey("departments.id"),
        nullable=True
    )

    name = Column(
        String(255),
        nullable=False,
        unique=True
    )

    description = Column(
        String(500),
        nullable=True
    )

    priority = Column(
        String(50),
        nullable=False
    )

    status = Column(
        String(50),
        nullable=False,
        default="active"
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        server_default=func.utc_timestamp(),
        nullable=True
    )

    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        server_default=func.utc_timestamp(),
        onupdate=datetime.utcnow,
        nullable=True
    )

    # Relationships
    user = relationship("User", back_populates="projects")
    department = relationship("Department", back_populates="projects")
