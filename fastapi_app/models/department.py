from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime

from fastapi_app.core.database import Base


class Department(Base):
    __tablename__ = "departments"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        nullable=False
    )

    department_name = Column(
        String(255),
        unique=True,
        nullable=False
    )

    description = Column(
        String(1000),
        nullable=True
    )

    # Priority Configuration
    low_priority_level = Column(
        String(50),
        default="Junior"
    )

    medium_priority_level = Column(
        String(50),
        default="Mid"
    )

    high_priority_level = Column(
        String(50),
        default="Senior"
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )

    updated_at = Column(
        DateTime,
        nullable=True,
        onupdate=datetime.utcnow
    )

    status = Column(
        String(20),
        nullable=False
    )

    # Relationship with Project
    projects = relationship(
        "Project",
        back_populates="department"
    )