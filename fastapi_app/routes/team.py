from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel, field_validator, model_validator
from typing import List, Optional
from datetime import datetime

from fastapi_app.core.database import get_db
from fastapi_app.models.team import Team
from fastapi_app.models.team_member import TeamMember
from fastapi_app.models.user import User
from fastapi_app.models.ticket import Ticket, TicketAssignment
from fastapi_app.routes.auth import get_current_user
from fastapi_app.core.permissions import module_permission_status, require_permission

router = APIRouter(tags=["Team Management"])


# ─── PYDANTIC SCHEMAS ──────────────────────────────────────────────────
class TeamCreate(BaseModel):
    team_name: str
    project: Optional[str] = ""
    department: Optional[str] = ""
    description: Optional[str] = ""
    team_color: str
    member_ids: List[int]

    @field_validator("team_name")
    @classmethod
    def validate_team_name(cls, value: str):
        value = (value or "").strip()
        if not value:
            raise ValueError("Team name is required")
        if len(value) > 50:
            raise ValueError("Team name must be under 50 characters")
        return value

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str):
        value = (value or "").strip()
        if len(value) > 500:
            raise ValueError("Description must be under 500 characters")
        return value


    @field_validator("project", "department")
    @classmethod
    def strip_scope(cls, value):
        return (value or "").strip()

    @model_validator(mode="after")
    def validate_scope(self):
        if not self.project and not self.department:
            raise ValueError("Select a project or a department for this team")
        return self


class TeamLeadRequest(BaseModel):
    user_id: int


class TeamMemberAddRequest(BaseModel):
    team_id: int
    user_id: int
    is_team_lead: Optional[bool] = False


# ─── PERMISSIONS ENDPOINT ─────────────────────────────────────────────
@router.get("/teams/permissions")
def get_team_permissions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return the logged-in user's Team Management action flags."""
    return module_permission_status(db, current_user, "Team Management")


# ─── ALL USERS FOR TEAM MEMBER PICKER ─────────────────────────────────
@router.get("/teams/assignable-users")
def get_assignable_users(
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "view"))
):
    ACTIVE_STATUSES = [
        "Pending",
        "Open",
        "InProgress",
        "In Progress",
        "assigned",
        "open",
        "in_progress"
    ]

    users = db.query(User).order_by(User.full_name).all()

    result = []

    for u in users:

        active_tickets_count = (
            db.query(Ticket.id)
            .join(
                TicketAssignment,
                TicketAssignment.ticket_id == Ticket.id
            )
            .filter(
                TicketAssignment.user_id == u.id,
                Ticket.status.in_(ACTIVE_STATUSES)
            )
            .distinct()
            .count()
        )

        result.append({
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": getattr(u, "role", None),
            "department": getattr(u, "department", None),
            "project": getattr(u, "project", None),
            "level": getattr(u, "level", None),
            "is_online": getattr(u, "is_online", False),

            # IMPORTANT
            "active_tickets_count": active_tickets_count,
        })

    return result

# ─── TEAM COUNT ENDPOINT (Must come before dynamic routes) ────────────
@router.get("/teams/count")
def get_team_count(
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "view"))
):
    total_teams = db.query(Team).count()
    return {"total_teams": total_teams}


# ─── CREATE TEAM ──────────────────────────────────────────────────────
@router.post("/teams")
def create_team(
    data: TeamCreate,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "create"))
):
    team_name = data.team_name.strip()

    # Check duplicate name
    existing_team = db.query(Team).filter(
        func.lower(Team.team_name) == team_name.lower()
    ).first()

    if existing_team:
        raise HTTPException(
            status_code=409,
            detail=f"A team with the name '{team_name}' already exists."
        )

    # Create Team
    team = Team(
        team_name=team_name,
        project=data.project or None,
        department=data.department or None,
        description=(data.description or "").strip(),
        team_color=data.team_color,
        created_by=current_user.id
    )

    db.add(team)

    try:
        db.commit()
        db.refresh(team)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"A team with the name '{team_name}' already exists."
        )

    # Add Members
    unique_member_ids = list(set(data.member_ids))
    added_members = []

    for user_id in unique_member_ids:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            db.delete(team)
            db.commit()
            raise HTTPException(
                status_code=404,
                detail=f"User with ID {user_id} not found"
            )

        team_member = TeamMember(team_id=team.id, user_id=user_id)
        db.add(team_member)
        added_members.append(user_id)

    db.commit()

    return {
        "message": "Team created successfully",
        "team": {
            "id": team.id,
            "team_name": team.team_name,
            "project": team.project,
            "department": team.department,
            "description": team.description,
            "team_color": team.team_color
        },
        "member_ids": added_members
    }


# ─── LIST ALL TEAMS ───────────────────────────────────────────────────
@router.get("/teams")
def list_teams(
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "view"))
):
    teams = db.query(Team).all()
    result = []

    for team in teams:
        members = db.query(TeamMember).filter(TeamMember.team_id == team.id).all()
        member_user_ids = [m.user_id for m in members if m.user_id is not None]

        lead = next((m for m in members if m.is_team_lead), None)
        lead_user = db.query(User).filter(User.id == lead.user_id).first() if lead else None

        # ─── ACTIVE TICKET COUNT FOR TEAM ───────────────────────────────
        active_tickets_count = 0

        try:
            ACTIVE_STATUSES = [
                "Pending",
                "Open",
                "InProgress",
                "In Progress",
                "assigned",
                "open",
                "in_progress"
            ]

            if member_user_ids:
                active_tickets_count = (
                    db.query(Ticket.id)
                    .join(
                        TicketAssignment,
                        TicketAssignment.ticket_id == Ticket.id
                    )
                    .filter(
                        TicketAssignment.user_id.in_(member_user_ids),
                        Ticket.status.in_(ACTIVE_STATUSES)
                    )
                    .distinct()
                    .count()
                )

        except Exception as err:
            print("❌ Active ticket count error:", err)
            active_tickets_count = 0

        result.append({
            "team_id": team.id,
            "team_name": team.team_name,
            "project": team.project,
            "department": team.department,
            "description": team.description,
            "team_color": team.team_color,
            "members_count": len(members),
            "member_ids": member_user_ids,
            "team_lead_name": lead_user.full_name if lead_user else None,
            "active_tickets_count": active_tickets_count,
        })

    return result


# ─── SET TEAM LEAD ────────────────────────────────────────────────────
@router.put("/teams/{team_id}/set-lead")
def set_team_lead(
    team_id: int,
    data: TeamLeadRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "edit"))
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(404, "Team not found")

    db.query(TeamMember).filter(TeamMember.team_id == team_id).update({"is_team_lead": False})

    member = db.query(TeamMember).filter(
        TeamMember.team_id == team_id,
        TeamMember.user_id == data.user_id
    ).first()

    if not member:
        raise HTTPException(404, "User is not a member of this team")

    member.is_team_lead = True
    db.commit()

    return {"message": "Team lead updated successfully"}


# ─── GET TEAM MEMBERS ─────────────────────────────────────────────────
@router.get("/teams/{team_id}/members")
def get_team_members_list(
    team_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "view"))
):
    members = db.query(TeamMember).filter(TeamMember.team_id == team_id).all()
    result = []

    for member in members:
        user = db.query(User).filter(User.id == member.user_id).first()
        if user:
            result.append({
                "team_member_id": member.id,
                "user_id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "role": getattr(user, "role", None),
                "department": getattr(user, "department", None),
                "is_team_lead": member.is_team_lead,
                "is_online": getattr(user, 'is_online', False)
            })

    return result


# ─── ADD MEMBER TO TEAM ───────────────────────────────────────────────
@router.post("/team-members")
def add_team_member(
    data: TeamMemberAddRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "edit"))
):
    existing = db.query(TeamMember).filter(
        TeamMember.team_id == data.team_id,
        TeamMember.user_id == data.user_id
    ).first()

    if existing:
        return {"message": "User already in team"}

    new_member = TeamMember(
        team_id=data.team_id,
        user_id=data.user_id,
        is_team_lead=data.is_team_lead
    )
    db.add(new_member)
    db.commit()
    return {"message": "Member added successfully"}


# ─── REMOVE MEMBER FROM TEAM ──────────────────────────────────────────
@router.delete("/team-members/{team_member_id}")
def remove_team_member(
    team_member_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "edit"))
):
    member = db.query(TeamMember).filter(TeamMember.id == team_member_id).first()
    if not member:
        raise HTTPException(404, "Team member not found")

    db.delete(member)
    db.commit()
    return {"message": "Member removed successfully"}


# ─── ONLINE MEMBERS COUNT ─────────────────────────────────────────────
@router.get("/teams/{team_id}/online-count")
def online_members_count(
    team_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "view"))
):
    members = db.query(TeamMember).filter(TeamMember.team_id == team_id).all()
    count = 0

    for member in members:
        user = db.query(User).filter(
            User.id == member.user_id,
            User.is_online == True
        ).first()
        if user:
            count += 1

    return {"online_members": count}


# ─── DELETE TEAM ──────────────────────────────────────────────────────
@router.delete("/teams/{team_id}")
def delete_team(
    team_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "delete"))
):
    team = db.query(Team).filter(Team.id == team_id).first()

    if not team:
        raise HTTPException(
            status_code=404,
            detail="Team not found"
        )

    # Get all users in this team
    member_user_ids = [
        row[0]
        for row in db.query(TeamMember.user_id)
        .filter(TeamMember.team_id == team_id)
        .all()
    ]

    ACTIVE_STATUSES = [
        "Pending",
        "Open",
        "InProgress",
        "In Progress",
        "assigned",
        "open",
        "in_progress"
    ]

    # Check active tickets assigned to team members
    active_ticket_count = 0

    if member_user_ids:
        active_ticket_count = (
            db.query(Ticket.id)
            .join(
                TicketAssignment,
                TicketAssignment.ticket_id == Ticket.id
            )
            .filter(
                TicketAssignment.user_id.in_(member_user_ids),
                Ticket.status.in_(ACTIVE_STATUSES)
            )
            .distinct()
            .count()
        )

    if active_ticket_count > 0:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Cannot delete team: "
                f"{active_ticket_count} active ticket(s) are assigned "
                f"to this team's members."
            )
        )

    # Delete members & team
    db.query(TeamMember).filter(
        TeamMember.team_id == team_id
    ).delete(synchronize_session=False)

    db.delete(team)

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to delete team"
        )

    return {
        "message": "Team deleted successfully"
    }
@router.get("/teams/active-ticket-total")
def get_total_active_ticket_count(
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Team Management", "view"))
):
    ACTIVE_STATUSES = [
        "Pending",
        "Open",
        "InProgress",
        "In Progress",
        "assigned",
        "open",
        "in_progress"
    ]

    total = (
        db.query(Ticket.id)
        .join(
            TicketAssignment,
            TicketAssignment.ticket_id == Ticket.id
        )
        .join(
            TeamMember,
            TeamMember.user_id == TicketAssignment.user_id
        )
        .filter(
            Ticket.status.in_(ACTIVE_STATUSES)
        )
        .distinct()
        .count()
    )

    return {
        "total_active_tickets": total
    }