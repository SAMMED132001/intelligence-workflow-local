from sqlalchemy import Column, Integer, String, Boolean
from fastapi_app.core.database import Base


class Module(Base):
    __tablename__ = "modules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, unique=True)
    description = Column(String(500), nullable=True)
    is_core = Column(Boolean, nullable=False, default=True)