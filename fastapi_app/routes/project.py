from typing import Optional
import re
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, field_validator
from sqlalchemy import func, or_, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from datetime import datetime, timezone

from fastapi_app.core.database import get_db
from fastapi_app.core.permissions import module_permission_status
from fastapi_app.models.project import Project
from fastapi_app.models.department import Department
from fastapi_app.models.user import User
from fastapi_app.models.team import Team
from fastapi_app.models.project_team import ProjectTeam
from fastapi_app.routes.auth import get_current_user


router = APIRouter(
    prefix="/projects",
    tags=["Projects"]
)


# ============================================================
# CONSTANTS
# ============================================================

VALID_PRIORITIES = [
    "Low",
    "Medium",
    "High",
    "Critical"
]

VALID_STATUSES = [
    "Active",
    "Inactive"
]


# ============================================================
# SCHEMAS
# ============================================================

class ProjectCreate(BaseModel):
    user_id: int
    department_id: Optional[int] = None
    name: str
    description: Optional[str] = None
    priority: str
    status: str = "Active"

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        if not value or not value.strip():
            raise ValueError("Project name is required")
        
        # Remove leading/trailing spaces
        value = value.strip()
        
        if len(value) < 3:
            raise ValueError("Project name must be at least 3 characters")
        
        if len(value) > 100:
            raise ValueError("Project name must not exceed 100 characters")
        
        # Allow only letters, spaces, hyphens, and apostrophes (no numbers)
        if not re.match(r"^[a-zA-Z\s\-']+$", value):
            raise ValueError("Project name should only contain letters, spaces, hyphens, and apostrophes")
        
        return value

    @field_validator("description")
    @classmethod
    def validate_description(cls, value):
        if value is None:
            return value
        
        if not value.strip():
            return None
        
        if len(value) > 500:
            raise ValueError("Description must not exceed 500 characters")
        
        # Allow letters, numbers, spaces, and common punctuation
        if not re.match(r"^[a-zA-Z0-9\s\-',.!?()]+$", value):
            raise ValueError("Description contains invalid characters")
        
        # Prevent pure numbers
        if re.match(r"^[0-9\s]+$", value.strip()):
            raise ValueError("Description should contain meaningful text, not just numbers")
        
        return value.strip()

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value):
        if value not in VALID_PRIORITIES:
            raise ValueError(
                f"Priority must be one of {VALID_PRIORITIES}"
            )
        return value

    @field_validator("status")
    @classmethod
    def validate_status(cls, value):
        if value not in VALID_STATUSES:
            raise ValueError(
                f"Status must be one of {VALID_STATUSES}"
            )
        return value


class ProjectUpdate(BaseModel):
    department_id: Optional[int] = None
    name: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value):
        if value is None:
            return value
        
        if not value or not value.strip():
            raise ValueError("Project name cannot be empty")
        
        # Remove leading/trailing spaces
        value = value.strip()
        
        if len(value) < 3:
            raise ValueError("Project name must be at least 3 characters")
        
        if len(value) > 100:
            raise ValueError("Project name must not exceed 100 characters")
        
        # Allow only letters, spaces, hyphens, and apostrophes (no numbers)
        if not re.match(r"^[a-zA-Z\s\-']+$", value):
            raise ValueError("Project name should only contain letters, spaces, hyphens, and apostrophes")
        
        return value

    @field_validator("description")
    @classmethod
    def validate_description(cls, value):
        if value is None:
            return value
        
        if not value.strip():
            return None
        
        if len(value) > 500:
            raise ValueError("Description must not exceed 500 characters")
        
        # Allow letters, numbers, spaces, and common punctuation
        if not re.match(r"^[a-zA-Z0-9\s\-',.!?()]+$", value):
            raise ValueError("Description contains invalid characters")
        
        # Prevent pure numbers
        if re.match(r"^[0-9\s]+$", value.strip()):
            raise ValueError("Description should contain meaningful text, not just numbers")
        
        return value.strip()

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value):
        if value is not None and value not in VALID_PRIORITIES:
            raise ValueError(
                f"Priority must be one of {VALID_PRIORITIES}"
            )
        return value

    @field_validator("status")
    @classmethod
    def validate_status(cls, value):
        if value is not None and value not in VALID_STATUSES:
            raise ValueError(
                f"Status must be one of {VALID_STATUSES}"
            )
        return value


class ProjectResponse(BaseModel):
    id: int
    user_id: int
    name: str
    description: Optional[str] = None
    priority: str
    status: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    department_description: Optional[str] = None

    @field_validator("created_at", "updated_at")
    @classmethod
    def include_project_timezone(cls, value):
        # Project defaults store UTC in timezone-naive MySQL DATETIME columns.
        if value is not None and value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value

    class Config:
        from_attributes = True

    @classmethod
    def from_orm(cls, obj):
        department = getattr(obj, "department", None)
        return cls(
            id=obj.id,
            user_id=obj.user_id,
            name=obj.name,
            description=obj.description,
            priority=obj.priority,
            status=obj.status,
            created_at=obj.created_at,
            updated_at=obj.updated_at,
            department_id=department.id if department else None,
            department_name=department.department_name if department else None,
            department_description=department.description if department else None,
        )


# ============================================================
# PROJECT PERMISSIONS
# ============================================================

@router.get("/permissions")
def get_project_permissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Return the logged-in user's Project Management action flags.
    """
    return module_permission_status(
        db,
        current_user,
        "Project Management"
    )


# ============================================================
# CREATE PROJECT
# ============================================================
@router.post("/", response_model=ProjectResponse)
def create_project(
    project: ProjectCreate,
    db: Session = Depends(get_db)
):
    print("========== PROJECT DB DEBUG ==========")

    try:
        # ----------------------------------------------------
        # Check which database FastAPI is using
        # ----------------------------------------------------
        database = db.execute(
            text("SELECT DATABASE()")
        ).scalar()

        print("DATABASE USED BY FASTAPI:", database)

        # ----------------------------------------------------
        # Check user exists
        # ----------------------------------------------------
        user = (
            db.query(User)
            .filter(User.id == project.user_id)
            .first()
        )

        if not user:
            raise HTTPException(
                status_code=404,
                detail="User not found"
            )

        if project.department_id is not None:
            department = db.query(Department).filter(
                Department.id == project.department_id
            ).first()
            if not department:
                raise HTTPException(
                    status_code=404,
                    detail="Department not found"
                )

        # ----------------------------------------------------
        # Normalize project name
        # ----------------------------------------------------
        project_name = project.name.strip()

        # ----------------------------------------------------
        # Check duplicate project name
        # Case-insensitive:
        # Marketing == marketing == MARKETING
        # ----------------------------------------------------
        existing_project = (
            db.query(Project)
            .filter(
                func.lower(func.trim(Project.name))
                == project_name.lower()
            )
            .first()
        )

        if existing_project:
            raise HTTPException(
                status_code=400,
                detail=f"Project '{project_name}' already exists"
            )

        # ----------------------------------------------------
        # Create project
        # ----------------------------------------------------
        new_project = Project(
            user_id=project.user_id,
            department_id=project.department_id,
            name=project_name,
            description=project.description,
            priority=project.priority,
            status=project.status
        )

        db.add(new_project)

        # ----------------------------------------------------
        # Save to database
        # ----------------------------------------------------
        db.commit()

        # ----------------------------------------------------
        # Refresh generated values
        # ----------------------------------------------------
        db.refresh(new_project)

        print(
            f"PROJECT CREATED SUCCESSFULLY: ID={new_project.id}"
        )

        # Load department relationship if exists
        if hasattr(new_project, 'department') and new_project.department:
            response = ProjectResponse.from_orm(new_project)
            return response
        
        return new_project

    except HTTPException:
        raise

    except IntegrityError as e:
        db.rollback()

        print("========== PROJECT CREATION INTEGRITY ERROR ==========")
        print("ERROR:", str(e))
        print("=======================================================")

        raise HTTPException(
            status_code=400,
            detail=f"Project '{project.name.strip()}' already exists"
        )

    except Exception as e:
        db.rollback()

        print("========== PROJECT CREATION ERROR ==========")
        print("ERROR TYPE:", type(e).__name__)
        print("ERROR:", str(e))
        print("============================================")

        raise HTTPException(
            status_code=500,
            detail=f"Failed to create project: {str(e)}"
        )


# ============================================================
# GET ALL PROJECTS
# ============================================================

class ProjectPage(BaseModel):
    items: list[ProjectResponse]
    total: int


@router.get("", response_model=list[ProjectResponse] | ProjectPage, include_in_schema=False)
@router.get("/", response_model=list[ProjectResponse] | ProjectPage)
def get_projects(
    status: Optional[str] = None,
    search: Optional[str] = None,
    has_team: Optional[bool] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    include_total: bool = False,
    db: Session = Depends(get_db)
):
    # Start with base query and eager load department relationship
    query = db.query(Project).options(joinedload(Project.department))

    # --------------------------------------------------------
    # Filter by status
    # --------------------------------------------------------
    if status and status.strip():
        query = query.filter(
            func.lower(func.trim(Project.status))
            == status.strip().lower()
        )

   
    if has_team:
        project_ids_with_team = {
            row[0] for row in db.query(ProjectTeam.project_id).distinct().all()
        }
        team_project_names = {
            (name or "").strip().lower()
            for (name,) in db.query(Team.project).filter(Team.project.isnot(None)).all()
        }

        conditions = []
        if project_ids_with_team:
            conditions.append(Project.id.in_(project_ids_with_team))
        if team_project_names:
            conditions.append(func.lower(func.trim(Project.name)).in_(team_project_names))

        if conditions:
            query = query.filter(or_(*conditions))
        else:
            # No teams linked to any project at all - nothing should match
            query = query.filter(Project.id.is_(None))

    # --------------------------------------------------------
    # Search by project or linked department details
    # --------------------------------------------------------
    if search and search.strip():
        search_pattern = f"%{search.strip()}%"
        query = query.outerjoin(Project.department).filter(
            or_(
                Project.name.ilike(search_pattern),
                Department.department_name.ilike(search_pattern),
                Department.description.ilike(search_pattern),
            )
        )

    total = query.count() if include_total else None

    # Keep offset-based pages deterministic. Multiple projects can receive the
    # same database timestamp (MySQL timestamps commonly have one-second
    # precision), so ordering by created_at alone can make rows move, repeat,
    # or disappear between page requests after a project is created.
    query = query.order_by(Project.created_at.desc(), Project.id.desc())

    # Apply pagination
    offset = (page - 1) * limit
    query = query.offset(offset).limit(limit)

    # Execute query
    projects = query.all()
    
    # Convert to response with department names
    items = [ProjectResponse.from_orm(p) for p in projects]
    if include_total:
        return ProjectPage(items=items, total=total)
    return items


# ============================================================
# SEARCH PROJECTS
# ============================================================

@router.get("/search", response_model=list[ProjectResponse])
def search_projects(
    search: str = "",
    db: Session = Depends(get_db)
):
    query = db.query(Project).options(joinedload(Project.department))

    if search and search.strip():
        search_pattern = f"%{search.strip()}%"
        query = query.outerjoin(Project.department).filter(
            or_(
                Project.name.ilike(search_pattern),
                Department.department_name.ilike(search_pattern),
                Department.description.ilike(search_pattern),
            )
        )

    projects = query.all()
    return [ProjectResponse.from_orm(p) for p in projects]


# ============================================================
# GET PROJECT BY ID
# ============================================================

@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    project = (
        db.query(Project)
        .options(joinedload(Project.department))
        .filter(Project.id == project_id)
        .first()
    )

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return ProjectResponse.from_orm(project)


# ============================================================
# UPDATE PROJECT
# ============================================================

@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db)
):
    project = (
        db.query(Project)
        .options(joinedload(Project.department))
        .filter(Project.id == project_id)
        .first()
    )

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    # --------------------------------------------------------
    # Update only supplied fields
    # --------------------------------------------------------

    if payload.name is not None:
     old_project_name = project.name
    new_project_name = payload.name.strip()

    project.name = new_project_name

    # Sync renamed project with existing teams
    db.query(Team).filter(
        func.lower(func.trim(Team.project))
        == func.lower(func.trim(old_project_name))
    ).update(
        {Team.project: new_project_name},
        synchronize_session=False
    )
    if payload.description is not None:
     project.description = payload.description

    if payload.department_id is not None:
     project.department_id = payload.department_id

    if payload.priority is not None:
      project.priority = payload.priority

    if payload.status is not None:
     current_status = (project.status or "").strip().lower()
     requested_status = (payload.status or "").strip().lower()

    if current_status == "active" and requested_status == "inactive":

        # Check project_teams association
        project_team_count = (
            db.execute(
                text("""
                    SELECT COUNT(*)
                    FROM project_teams
                    WHERE project_id = :project_id
                """),
                {"project_id": project_id}
            ).scalar()
            or 0
        )

        # Check teams.project association
        team_project_count = (
            db.query(Team.id)
            .filter(
                func.lower(func.trim(Team.project))
                == func.lower(func.trim(project.name))
            )
            .count()
        )

        if project_team_count > 0 or team_project_count > 0:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Cannot deactivate project '{project.name}' "
                    "because active team(s) are associated with it. "
                    "Deactivate or reassign the linked team(s) first."
                )
            )

    project.status = payload.status
    try:
        db.commit()
        db.refresh(project)

        return ProjectResponse.from_orm(project)

    except Exception as e:
        db.rollback()

        print("========== PROJECT UPDATE ERROR ==========")
        print("ERROR TYPE:", type(e).__name__)
        print("ERROR:", str(e))
        print("==========================================")

        raise HTTPException(
            status_code=500,
            detail=f"Failed to update project: {str(e)}"
        )


# ============================================================
# DELETE PROJECT
# ============================================================

@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    # --------------------------------------------------------
    # 1. Find the project
    # --------------------------------------------------------
    project = (
        db.query(Project)
        .filter(Project.id == project_id)
        .first()
    )

    if not project:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    # --------------------------------------------------------
    # 2. Check whether the project is associated with a team
    #
    # We check BOTH possible associations:
    #
    # A. project_teams table
    # B. teams.project column
    # --------------------------------------------------------
    try:

        # ----------------------------------------------------
        # CHECK A:
        # project_teams association table
        # ----------------------------------------------------
        project_team_count = (
            db.execute(
                text("""
                    SELECT COUNT(*)
                    FROM project_teams
                    WHERE project_id = :project_id
                """),
                {
                    "project_id": project_id
                }
            ).scalar()
            or 0
        )

        # ----------------------------------------------------
        # CHECK B:
        # teams.project column
        #
        # Team model contains:
        #
        # project = Column(String(255))
        # ----------------------------------------------------
        team_project_count = (
            db.query(Team.id)
            .filter(
                func.lower(func.trim(Team.project))
                == func.lower(func.trim(project.name))
            )
            .count()
        )

        project_team_count = int(project_team_count)
        team_project_count = int(team_project_count)

    except Exception as e:

        db.rollback()

        print("========== PROJECT-TEAM CHECK ERROR ==========")
        print("ERROR TYPE:", type(e).__name__)
        print("ERROR:", str(e))
        print("===============================================")

        raise HTTPException(
            status_code=500,
            detail=(
                "Unable to verify whether the project "
                "is associated with a team."
            )
        )

    # --------------------------------------------------------
    # 3. BLOCK DELETE
    #
    # If the project is associated through EITHER method,
    # deletion is not allowed.
    # --------------------------------------------------------
    if project_team_count > 0 or team_project_count > 0:

        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot delete project '{project.name}'. "
                "The project is currently associated with "
                "an existing team. Remove the team-project "
                "association before deleting the project."
            )
        )

    # --------------------------------------------------------
    # 4. DELETE PROJECT
    #
    # This runs only when no team association exists.
    # --------------------------------------------------------
    try:

        db.delete(project)
        db.commit()

        return {
            "message": "Project deleted successfully"
        }

    except Exception as e:

        db.rollback()

        print("========== PROJECT DELETE ERROR ==========")
        print("ERROR TYPE:", type(e).__name__)
        print("ERROR:", str(e))
        print("==========================================")

        raise HTTPException(
            status_code=500,
            detail=f"Failed to delete project: {str(e)}"
        )
