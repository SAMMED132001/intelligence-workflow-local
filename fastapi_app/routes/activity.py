from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi_app.core.database import get_db
from fastapi_app.models.user_activity_log import UserActivityLog
from fastapi_app.models.department import Department
from fastapi_app.models.project import Project
from fastapi_app.models.user import User
from fastapi_app.models.team import Team
from fastapi_app.models.team_member import TeamMember
from fastapi_app.models.workflow import Workflow
from fastapi_app.models.orchestration import OrchestrationLog
from fastapi_app.models.monitoring import WorkflowExecution
from fastapi_app.models.ai_insights import AIRoutingRule, AIAssignmentLog
from fastapi_app.models.admin_notification import AdminNotification
from fastapi_app.routes.auth import get_current_user, check_permission

router = APIRouter(prefix="/activities", tags=["Activities"])

@router.get("/me")
def get_my_activities(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """Return the complete activity history for the signed-in user."""
    return db.query(UserActivityLog)\
        .filter(UserActivityLog.user_id == current_user.id)\
        .order_by(UserActivityLog.created_at.desc())\
        .all()

@router.get("/recent")
def get_recent_activities(
    db: Session = Depends(get_db),
    limit: int = 10,
):
    # Merge existing creation records with logged actions. Each source has
    # its own stored timestamp; a refresh must never change the action time.
    limit = max(1, min(limit, 100))
    def utc_timestamp(value):
        if value is None:
            return None
        return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)

    logs = db.query(UserActivityLog).order_by(
        UserActivityLog.created_at.desc(), UserActivityLog.id.desc()
    ).limit(limit).all()
    activities = [
        {
            "id": log.id,
            "user_id": log.user_id,
            "ticket_id": log.ticket_id,
            "action_type": log.action_type,
            "description": log.description,
            "created_at": utc_timestamp(log.created_at),
        }
        for log in logs
    ]
    for model, name_field, time_field, user_field, entity in (
        (Department, "department_name", "created_at", "user_id", "department"),
        (Project, "name", "created_at", "user_id", "project"),
        (User, "full_name", "created_at", None, "user"),
        (Team, "team_name", "created_at", "created_by", "team"),
        (Workflow, "name", "created_at", None, "workflow"),
        (OrchestrationLog, "workflow_name", "started_at", "triggered_by_id", "orchestration_execution"),
        (WorkflowExecution, "workflow_name", "started_at", None, "workflow_execution"),
        (AIRoutingRule, "priority", "created_at", None, "ai_routing_rule"),
        (AIAssignmentLog, "assigned_agent", "created_at", None, "ai_assignment"),
        (AdminNotification, "title", "created_at", None, "notification"),
    ):
        time_column = getattr(model, time_field)
        records = db.query(model).filter(time_column.isnot(None)).order_by(
            time_column.desc(), model.id.desc()
        ).limit(limit).all()
        for record in records:
            name = getattr(record, name_field) or f"#{record.id}"
            action = f"created_{entity}"
            description = f"{entity.replace('_', ' ').title()} '{name}' created"
            ticket_id = None
            if model is User:
                description = f"User '{record.full_name or record.email}' ({record.email}) created - Role: {record.role}"
            elif model in (OrchestrationLog, WorkflowExecution):
                action = f"started_{entity}"
                description = f"Execution #{record.id} started for workflow '{name}'"
            elif model is AIAssignmentLog:
                ticket_id = record.ticket_id
                description = f"AI assignment created for ticket #{record.ticket_id} - Agent: {name}"
            activities.append({
                "id": f"{entity}-created-{record.id}",
                "user_id": getattr(record, user_field) if user_field else None,
                "ticket_id": ticket_id,
                "action_type": action,
                "description": description,
                "created_at": utc_timestamp(getattr(record, time_field)),
            })

    members = db.query(TeamMember, User, Team).join(
        User, User.id == TeamMember.user_id
    ).join(Team, Team.id == TeamMember.team_id).filter(
        TeamMember.added_at.isnot(None)
    ).order_by(TeamMember.added_at.desc(), TeamMember.id.desc()).limit(limit).all()
    for member, user, team in members:
        activities.append({
            "id": f"team-member-added-{member.id}",
            "user_id": member.user_id,
            "ticket_id": None,
            "action_type": "added_team_member",
            "description": f"User '{user.full_name or user.email}' added to team '{team.team_name}'",
            "created_at": utc_timestamp(member.added_at),
        })

    activities.sort(
        key=lambda item: (
            item["created_at"] or datetime.min.replace(tzinfo=timezone.utc),
            str(item["id"]),
        ),
        reverse=True,
    )
    return activities[:limit]
