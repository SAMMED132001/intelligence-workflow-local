from sqlalchemy import Column, Integer, String, Boolean
from fastapi_app.core.database import Base


class RoleMaster(Base):
    __tablename__ = "role_master"

    id = Column(Integer, primary_key=True, index=True)
    role_name = Column(String(100), unique=True, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)