from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from fastapi_app.core.database import get_db
from fastapi_app.models.team_member import TeamMember
from fastapi_app.models.team import Team
from fastapi_app.models.user import User
from fastapi_app.routes.auth import get_current_user

router = APIRouter(tags=["Team Member Management"])


# =========================
# SCHEMAS
# =========================

class TeamMemberCreate(BaseModel):
    team_id: int
    user_id: int
    is_team_lead: bool = False


class TeamLeadUpdate(BaseModel):
    is_team_lead: bool


# =========================
# ADD MEMBER TO TEAM
# =========================

@router.post("/team-members")
def add_team_member(
    data: TeamMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if current_user.role.lower() != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can manage teams"
        )

    team = db.query(Team).filter(Team.id == data.team_id).first()
    if not team:
        raise HTTPException(
            status_code=404,
            detail="Team not found"
        )

    user = db.query(User).filter(User.id == data.user_id).first()
    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    existing = db.query(TeamMember).filter(
        TeamMember.team_id == data.team_id,
        TeamMember.user_id == data.user_id
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="User already exists in this team"
        )

    member = TeamMember(
        team_id=data.team_id,
        user_id=data.user_id,
        is_team_lead=data.is_team_lead
    )

    db.add(member)
    db.commit()
    db.refresh(member)

    return {
        "message": "Team member added successfully",
        "member": {
            "id": member.id,
            "team_id": member.team_id,
            "user_id": member.user_id,
            "is_team_lead": member.is_team_lead
        }
    }


# =========================
# GET TEAM MEMBERS
# =========================

@router.get("/teams/{team_id}/members")
def get_team_members(
    team_id: int,
    db: Session = Depends(get_db)
):

    team = db.query(Team).filter(
        Team.id == team_id
    ).first()

    if not team:
        raise HTTPException(
            status_code=404,
            detail="Team not found"
        )

    members = db.query(TeamMember).filter(
        TeamMember.team_id == team_id
    ).all()

    result = []

    for member in members:

        user = db.query(User).filter(
            User.id == member.user_id
        ).first()

        if user:
            result.append({
                "team_member_id": member.id,
                "user_id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "department": user.department,
                "project": user.project,
                "role": user.role,
                "level": user.level,
                "contact": user.contact,
                "is_team_lead": member.is_team_lead
            })

    return result


# =========================
# UPDATE TEAM LEAD
# =========================

@router.put("/team-members/{team_member_id}/lead")
def update_team_lead(
    team_member_id: int,
    data: TeamLeadUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if current_user.role.lower() != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can manage teams"
        )

    member = db.query(TeamMember).filter(
        TeamMember.id == team_member_id
    ).first()

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Team member not found"
        )

    member.is_team_lead = data.is_team_lead

    db.commit()
    db.refresh(member)

    return {
        "message": "Team lead updated successfully"
    }


# =========================
# REMOVE TEAM MEMBER
# =========================

@router.delete("/team-members/{team_member_id}")
def remove_team_member(
    team_member_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if current_user.role.lower() != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can manage teams"
        )

    member = db.query(TeamMember).filter(
        TeamMember.id == team_member_id
    ).first()

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Team member not found"
        )

    db.delete(member)
    db.commit()

    return {
        "message": "Team member removed successfully"
    }