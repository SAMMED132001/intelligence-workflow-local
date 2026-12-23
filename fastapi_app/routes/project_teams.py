from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from fastapi_app.core.database import get_db
from fastapi_app.models.project_team import ProjectTeam
from fastapi_app.models.user_activity_log import UserActivityLog
from fastapi_app.models.project import Project
from fastapi_app.models.team import Team
from fastapi_app.routes.auth import get_current_user

router = APIRouter(tags=["Project Team Management"])

class ProjectTeamCreate(BaseModel):
    project_id: int
    team_id: int

@router.post("/project-teams")
def assign_team_to_project(
    data: ProjectTeamCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    # Check if project exists
    project = db.query(Project).filter(Project.id == data.project_id).first()
    if not project:
        raise HTTPException(404, "Project not found")

    # Check if team exists
    team = db.query(Team).filter(Team.id == data.team_id).first()
    if not team:
        raise HTTPException(404, "Team not found")

    # Check if already assigned
    existing = db.query(ProjectTeam).filter(
        ProjectTeam.project_id == data.project_id,
        ProjectTeam.team_id == data.team_id
    ).first()

    if existing:
        raise HTTPException(400, "Team already assigned to this project")

    # Create assignment
    project_team = ProjectTeam(
        project_id=data.project_id,
        team_id=data.team_id
    )

    db.add(project_team)
    db.add(UserActivityLog(
        user_id=current_user.id,
        action_type="assigned_team_to_project",
        description=f"Team '{team.team_name}' assigned to project '{project.name}'",
        created_at=datetime.now(timezone.utc),
    ))
    db.commit()
    db.refresh(project_team)

    return {
        "message": "Team assigned to project successfully",
        "project_team": {
            "id": project_team.id,
            "project_id": project_team.project_id,
            "team_id": project_team.team_id
        }
    }

@router.get("/projects/{project_id}/team")
def get_team_for_project(
    project_id: int,
    db: Session = Depends(get_db)
):
    project_team = db.query(ProjectTeam).filter(
        ProjectTeam.project_id == project_id
    ).first()

    if not project_team:
        raise HTTPException(404, "No team assigned to this project")

    team = db.query(Team).filter(Team.id == project_team.team_id).first()

    return {
        "project_id": project_id,
        "team_id": team.id,
        "team_name": team.team_name,
        "team_color": team.team_color
    }

@router.delete("/project-teams/{project_team_id}")
def remove_team_from_project(
    project_team_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    project_team = db.query(ProjectTeam).filter(
        ProjectTeam.id == project_team_id
    ).first()

    if not project_team:
        raise HTTPException(404, "Project-team assignment not found")

    db.delete(project_team)
    db.commit()

    return {"message": "Team removed from project successfully"}