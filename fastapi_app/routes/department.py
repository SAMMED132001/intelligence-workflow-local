from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.encoders import jsonable_encoder
from sqlalchemy import func
from sqlalchemy.orm import Session
from pydantic import BaseModel, field_validator
from typing import Optional

from fastapi_app.core.database import get_db
from fastapi_app.core.permissions import module_permission_status, require_permission
from fastapi_app.models.department import Department
from fastapi_app.models.user import User
from fastapi_app.models.project import Project
from fastapi_app.routes.auth import get_current_user
from sqlalchemy.exc import IntegrityError
from fastapi_app.models.team import Team

router = APIRouter(tags=["Department Management"])


def serialize_department(value):
    """Mark stored UTC timestamps so browsers can display local time correctly."""
    def encode_datetime(timestamp):
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        return timestamp.isoformat()

    return jsonable_encoder(value, custom_encoder={datetime: encode_datetime})


@router.get("/departments/permissions")
def get_department_permissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the logged-in user's Department Management action flags."""
    return module_permission_status(db, current_user, "Department Management")


class DepartmentCreate(BaseModel):
    user_id: int
    department_name: str
    description: str
    low_priority_level: str = "Junior"
    medium_priority_level: str = "Mid"
    high_priority_level: str = "Senior"
    status: Optional[str] = "active"  # Added status field

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Description is required")
        return value.strip()


class DepartmentUpdate(BaseModel):
    user_id: int
    department_name: str
    description: str
    low_priority_level: str = "Junior"
    medium_priority_level: str = "Mid"
    high_priority_level: str = "Senior"
    status: Optional[str] = "active"  # Added status field

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("Description is required")
        return value.strip()


@router.post("/departments")
def create_department(
    data: DepartmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "create")),
):
    existing = db.query(Department).filter(
        Department.department_name == data.department_name
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Department already exists"
        )

    department = Department(
        user_id=data.user_id,
        department_name=data.department_name,
        description=data.description,
        low_priority_level=data.low_priority_level,
        medium_priority_level=data.medium_priority_level,
        high_priority_level=data.high_priority_level,
        status=data.status  # Include status
    )

    db.add(department)
    db.commit()
    db.refresh(department)

    return {
        "message": "Department created successfully",
        "department": serialize_department(department)
    }


@router.get("/departments")
def get_departments(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "view")),
):
    query = db.query(Department)
    if status:
        query = query.filter(
            func.lower(func.trim(Department.status)) == status.strip().lower()
        )
    return serialize_department(query.order_by(
        Department.id.desc(),
    ).all())


@router.get("/departments/active")
def get_active_departments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return only departments available to Project, User, and Ticket forms."""
    return serialize_department(db.query(Department).filter(
        func.lower(func.trim(Department.status)) == "active"
    ).all())


@router.get("/departments/{department_id}")
def get_department(
    department_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "view")),
):
    department = db.query(Department).filter(
        Department.id == department_id
    ).first()

    if not department:
        raise HTTPException(
            status_code=404,
            detail="Department not found"
        )

    return serialize_department(department)


@router.put("/departments/{department_id}")
def update_department(
    department_id: int,
    data: DepartmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "edit")),
):
    department = db.query(Department).filter(
        Department.id == department_id
    ).first()

    if not department:
        raise HTTPException(
            status_code=404,
            detail="Department not found"
        )

    department_name = data.department_name.strip()
    duplicate_department = db.query(Department).filter(
        Department.id != department_id,
        func.lower(func.trim(Department.department_name)) == department_name.lower(),
    ).first()

    if duplicate_department:
        raise HTTPException(
            status_code=409,
            detail="Department name already exists."
        )

    current_status = (department.status or "").strip().lower()
    requested_status = (data.status or "").strip().lower()
    if current_status == "active" and requested_status == "inactive":
        active_projects = db.query(Project).filter(
            Project.department_id == department_id,
            func.lower(func.trim(Project.status)) == "active",
        ).count()

        if active_projects:
            noun = "project is" if active_projects == 1 else "projects are"
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Cannot deactivate department because {active_projects} active "
                    f"{noun} linked to it. Deactivate or reassign the linked "
                    "projects first."
                ),
            )

    # Update all fields including status
    previous_department_name = department.department_name
    department.user_id = data.user_id
    department.department_name = department_name
    department.description = data.description
    department.low_priority_level = data.low_priority_level
    department.medium_priority_level = data.medium_priority_level
    department.high_priority_level = data.high_priority_level
    department.status = data.status  # Update status
    department.updated_at = datetime.utcnow()

    user_updates = {"department": department_name}
    if data.status:
        user_updates["is_active"] = data.status.lower() == "active"

    # User.department stores the department name rather than its ID, so a
    # rename must be propagated or User & Access Management keeps showing the
    # old value indefinitely.
    db.query(User).filter(
        User.department == previous_department_name
    ).update(user_updates, synchronize_session=False)

    try:
        db.commit()
    except IntegrityError as exc:
        # Protect against another request creating/renaming a department to
        # this name after the duplicate check but before this transaction.
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Department name already exists."
        ) from exc
    db.refresh(department)

    return {
        "message": "Department updated successfully",
        "department": serialize_department(department)
    }


@router.delete("/departments/{department_id}")
def delete_department(
    department_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "delete")),
):
    department = db.query(Department).filter(
        Department.id == department_id
    ).first()

    if not department:
        raise HTTPException(
            status_code=404,
            detail="Department not found"
        )

    linked_projects = db.query(Project).filter(
        Project.department_id == department_id
    ).count()
    if linked_projects:
        noun = "project" if linked_projects == 1 else "projects"
        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot delete department because {linked_projects} {noun} "
                "is assigned to it. Reassign or delete the project first."
            )
        )

    try:
        db.delete(department)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Cannot delete department because it is still in use."
        ) from exc

    return {
        "message": "Department deleted successfully"
    }


@router.get("/departments/count")
def department_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "view")),
):
    return {
        "total_departments": db.query(Department).count()
    }

# fastapi_app/routes/department.py

@router.get("/departments/search")
def search_departments(
    search: str = "",
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("Department Management", "view")),
):
    """Search departments by name"""
    query = db.query(Department)
    
    if search:
        query = query.filter(
            Department.department_name.ilike(f"%{search}%")
        )
    
    return serialize_department(query.all())
