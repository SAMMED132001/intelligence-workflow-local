from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, case, literal
from datetime import datetime, timedelta
from typing import Optional
from fastapi_app.core.database import get_db
from fastapi_app.models.ticket import Ticket, TicketComment, TicketFeedback, TicketAssignment
from fastapi_app.models.user_notification import Notification
from fastapi_app.models.user import User
from fastapi_app.routes.admin_dashboard import get_current_admin
from fastapi_app.routes.auth import get_current_user
from fastapi_app.models.project import Project
from fastapi_app.models.department import Department

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])


# SLA calculations use updated_at as the completion-time proxy.
def eligible_tickets(tickets, start, end):
    return [
        ticket for ticket in tickets
        if ticket.status == "Completed"
        and ticket.created_at is not None
        and ticket.updated_at is not None
        and start <= ticket.updated_at <= end
        and ticket.created_at <= ticket.updated_at
    ]


def sla_summary(tickets, sla_hours=24):
    tracked = len(tickets)
    compliant = sum(
        (ticket.updated_at - ticket.created_at).total_seconds() <= sla_hours * 3600
        for ticket in tickets
    )
    return {
        "value": round(compliant / tracked * 100, 1) if tracked else None,
        "tracked_tickets": tracked,
        "compliant_tickets": compliant,
    }


def weekly_sla(tickets, start, end, sla_hours=24):
    tickets = eligible_tickets(tickets, start, end)
    result = []
    bucket_start = start
    cumulative = []
    while bucket_start < end:
        bucket_end = min(bucket_start + timedelta(days=7), end)
        bucket = [
            ticket for ticket in tickets
            if bucket_start <= ticket.updated_at
            and (ticket.updated_at < bucket_end
                 or (bucket_end == end and ticket.updated_at == end))
        ]
        cumulative.extend(bucket)
        total = sla_summary(cumulative, sla_hours)
        result.append({
            "name": f"W{len(result) + 1}",
            "start": bucket_start.isoformat() + "Z",
            "end": bucket_end.isoformat() + "Z",
            **sla_summary(bucket, sla_hours),
            "cumulative_value": total["value"],
            "cumulative_tracked_tickets": total["tracked_tickets"],
            "cumulative_compliant_tickets": total["compliant_tickets"],
        })
        bucket_start = bucket_end
    return result


def _range_start(days: int) -> datetime:
    """Return the inclusive start of a supported analytics date range."""
    return datetime.utcnow() - timedelta(days=min(max(days, 1), 90))


@router.get("/my-summary")
def get_my_report_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Main ticket and notification figures scoped to the logged-in user."""
    created = db.query(Ticket).filter(Ticket.user_id == current_user.id)
    assigned = (
        db.query(Ticket)
        .join(TicketAssignment, TicketAssignment.ticket_id == Ticket.id)
        .filter(TicketAssignment.user_id == current_user.id)
        .distinct()
    )
    return {
        "tickets_created": created.count(),
        "tickets_assigned": assigned.count(),
        "pending": created.filter(Ticket.status.in_(("Pending", "Open"))).count(),
        "in_progress": created.filter(Ticket.status.in_(("InProgress", "In Progress"))).count(),
        "resolved": created.filter(Ticket.status.in_(("Completed", "Resolved"))).count(),
        "notifications_total": db.query(Notification).filter(
            Notification.user_id == current_user.id
        ).count(),
        "notifications_unread": db.query(Notification).filter(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        ).count(),
    }


@router.get("/stats")
def get_report_stats(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get main statistics for dashboard"""
    period_end = datetime.utcnow()
    start_date = period_end - timedelta(days=min(max(days, 1), 90))

    range_query = db.query(Ticket).filter(Ticket.created_at >= start_date)
    total_tickets = range_query.count()
    tickets_in_range = total_tickets
    completed_in_range = db.query(Ticket).filter(
        Ticket.status == "Completed", Ticket.updated_at >= start_date
    ).all()
    resolved_tickets = len(completed_in_range)
    resolution_rate = (resolved_tickets / total_tickets * 100) if total_tickets > 0 else 0
    sla = sla_summary(eligible_tickets(completed_in_range, start_date, period_end))
    open_tickets = range_query.filter(Ticket.status != "Completed").count()
    critical_issues = db.query(Ticket).filter(
        func.lower(Ticket.priority) == "critical",
        func.lower(Ticket.status).notin_(("completed", "closed", "resolved")),
        Ticket.created_at >= start_date,
    ).count()

    avg_completion_result = db.query(
        func.avg(
            case(
                (Ticket.status == "Completed", 100),
                (Ticket.status == "InProgress", 50),
                else_=0,
            )
        )
    ).filter(Ticket.created_at >= start_date).scalar() or 0

    unassigned_tickets = range_query.filter(Ticket.user_id == None).count()
    total_projects = db.query(Project).count()

    total_departments = db.query(Department).count()

    return {
        "total_tickets": total_tickets,
        "tickets_in_range": tickets_in_range,
        "resolution_rate": round(resolution_rate, 1),
        "sla_compliance": sla["value"],
        "sla_tracked_tickets": sla["tracked_tickets"],
        "sla_compliant_tickets": sla["compliant_tickets"],
        "resolved_tickets": resolved_tickets,
        "open_tickets": open_tickets,
        "critical_issues": critical_issues,
        "avg_completion": round(avg_completion_result, 1),
        "unassigned_tickets": unassigned_tickets,
        "total_projects": total_projects,
        "total_departments": total_departments,
    }


@router.get("/trend")
def get_ticket_trend(
    days: int = 14,
    selected_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get ticket activity trend over selected period or specific date."""

    # ---------------------------------------------------------
    # Specific date selected from calendar
    # ---------------------------------------------------------
    if selected_date:
        try:
            selected = datetime.strptime(
                selected_date,
                "%Y-%m-%d"
            ).date()
        except ValueError:
            return []

        next_date = selected + timedelta(days=1)

        created_count = db.query(Ticket).filter(
            and_(
                Ticket.created_at >= selected,
                Ticket.created_at < next_date,
            )
        ).count()

        return [
            {
                "day": selected.strftime("%b %d"),
                "value": created_count,
            }
        ]

    # ---------------------------------------------------------
    # This endpoint feeds the Monitoring chart titled "Ticket Activity
    # (Last 14 Days)". Keep its data window fixed to the title even if a
    # caller sends a stale `days=30` query parameter.
    # ---------------------------------------------------------
    trend_data = []

    today = datetime.utcnow().date()

    for i in range(13, -1, -1):
        current_date = today - timedelta(days=i)
        next_date = current_date + timedelta(days=1)

        created_count = db.query(Ticket).filter(
            and_(
                Ticket.created_at >= current_date,
                Ticket.created_at < next_date,
            )
        ).count()

        trend_data.append({
            "day": current_date.strftime("%b %d"),
            "value": created_count,
        })

    return trend_data

@router.get("/trend-range")
def get_ticket_trend_range(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if days not in [7, 30, 90]:
        days = 30

    today = datetime.utcnow().date()
    trend_data = []

    for i in range(days - 1, -1, -1):
        current_date = today - timedelta(days=i)
        next_date = current_date + timedelta(days=1)

        created_count = db.query(Ticket).filter(
            and_(
                Ticket.created_at >= current_date,
                Ticket.created_at < next_date,
            )
        ).count()

        trend_data.append({
            "day": current_date.strftime("%b %d"),
            "value": created_count,
        })

    return trend_data
@router.get("/status-breakdown")
def get_status_breakdown(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get ticket status breakdown"""
    status_colors = {
        "Pending": "#f59e0b",
        "InProgress": "#3b82f6",
        "Completed": "#10b981",
    }

    result = []
    total = db.query(Ticket).count()

    for status in ["Pending", "InProgress", "Completed"]:
        count = db.query(Ticket).filter(Ticket.status == status).count()
        if count > 0 or total == 0:
            result.append({
                "name": status,
                "value": count,
                "color": status_colors.get(status, "#64748b"),
            })

    return result


@router.get("/priority-breakdown")
def get_priority_breakdown(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get ticket breakdown by priority"""
    priority_colors = {
        "High": "#f59e0b",
        "Medium": "#3b82f6",
        "Low": "#10b981",
    }

    start_date = _range_start(days)
    priority_groups = {
        "High": ("high", "critical"),
        "Medium": ("medium",),
        "Low": ("low",),
    }
    result = []
    for priority, stored_values in priority_groups.items():
        count = db.query(Ticket).filter(
            func.lower(Ticket.priority).in_(stored_values),
            Ticket.created_at >= start_date,
        ).count()
        result.append({
            "name": priority,
            "value": count,
            "fill": priority_colors.get(priority, "#64748b"),
        })

    return result


@router.get("/team-workload")
def get_team_workload(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get team workload (assigned vs resolved per user)"""
    start_date = _range_start(days)
    users_with_tickets = db.query(Ticket.user_id).filter(
        Ticket.created_at >= start_date
    ).distinct().all()
    user_ids = [u[0] for u in users_with_tickets if u[0] is not None]

    result = []
    for user_id in user_ids[:6]:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            assigned_count = db.query(Ticket).filter(
                Ticket.user_id == user.id, Ticket.created_at >= start_date
            ).count()
            resolved_count = db.query(Ticket).filter(
                Ticket.user_id == user.id,
                Ticket.status == "Completed",
                Ticket.created_at >= start_date,
            ).count()
            result.append({
                "name": user.full_name or user.email.split("@")[0],
                "assigned": assigned_count,
                "resolved": resolved_count,
            })

    result.sort(key=lambda x: x["assigned"], reverse=True)
    return result


@router.get("/completion-by-priority")
def get_completion_by_priority(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get completion percentage by priority"""
    radar_data = []
    priorities = ["Critical", "High", "Medium", "Low"]

    for priority in priorities:
        db_priority = "High" if priority == "Critical" else priority
        tickets = db.query(Ticket).filter(Ticket.priority == db_priority).all()

        if tickets:
            completed = sum(1 for t in tickets if t.status == "Completed")
            completion_rate = (completed / len(tickets)) * 100
        else:
            completion_rate = 0

        radar_data.append({"subject": priority, "A": round(completion_rate, 1)})

    return radar_data


# @router.get("/active-tickets")
# def get_active_tickets(
#     limit: int = 5,
#     db: Session = Depends(get_db),
#     current_user: User = Depends(get_current_admin),
# ):
#     """Get most active tickets by comment count"""
#     tickets_with_comments = db.query(
#         Ticket.id,
#         Ticket.issue_title,
#         Ticket.project,
#         Ticket.department,
#         Ticket.priority,
#         Ticket.status,
#         func.count(TicketComment.id).label("comment_count"),
#     ).outerjoin(
#         TicketComment, TicketComment.ticket_id == Ticket.id
#     ).group_by(
#         Ticket.id
#     ).order_by(
#         func.count(TicketComment.id).desc()
#     ).limit(limit).all()

#     if not tickets_with_comments:
#         tickets_with_comments = db.query(
#             Ticket.id,
#             Ticket.issue_title,
#             Ticket.project,
#             Ticket.department,
#             Ticket.priority,
#             Ticket.status,
#             func.literal(0).label("comment_count"),
#         ).order_by(
#             Ticket.created_at.desc()
#         ).limit(limit).all()

#     result = []
#     for ticket in tickets_with_comments:
#         if ticket.status == "Completed":
#             completion = 100
#         elif ticket.status == "InProgress":
#             completion = 50
#         else:
#             completion = 0

#         tag_colors = {
#             "High": "bg-amber-100 text-amber-600",
#             "Medium": "bg-blue-100 text-blue-600",
#             "Low": "bg-green-100 text-green-600",
#         }
#         tag_color = tag_colors.get(ticket.priority, "bg-gray-100 text-gray-600")

#         status_colors = {
#             "Pending": "bg-blue-100 text-blue-600",
#             "InProgress": "bg-amber-100 text-amber-600",
#             "Completed": "bg-green-100 text-green-600",
#         }
#         status_color = status_colors.get(ticket.status, "bg-gray-100 text-gray-600")

#         display_status = ticket.status if ticket.status else "Open"
#         if display_status == "Pending":
#             display_status = "Open"

#         result.append({
#             "title": ticket.issue_title or "Untitled Ticket",
#             "app": ticket.project or "General",
#             "department": ticket.department or "General",
#             "tag": ticket.priority or "Medium",
#             "tagColor": tag_color,
#             "comments": ticket.comment_count,
#             "complete": f"{completion}%",
#             "status": display_status,
#             "statusColor": status_color,
#         })

#     return result


@router.get("/active-tickets")
def get_active_tickets(
    limit: int = 5,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get tickets by comment count, then recent update, with stable ID ties."""
    try:
        limit = min(max(limit, 1), 100)
        # Query tickets with comment counts
        tickets_with_comments = db.query(
            Ticket.id,
            Ticket.issue_title,
            Ticket.project,
            Ticket.department,
            Ticket.priority,
            Ticket.status,
            Ticket.updated_at,
            func.count(TicketComment.id).label("comment_count"),
        ).outerjoin(
            TicketComment, TicketComment.ticket_id == Ticket.id
        ).group_by(
            Ticket.id
        ).order_by(
            func.count(TicketComment.id).desc(),
            Ticket.updated_at.desc(),
            Ticket.id.desc(),
        ).limit(limit).all()

        # If no tickets with comments, get recent tickets
        if not tickets_with_comments:
            tickets_with_comments = db.query(
                Ticket.id,
                Ticket.issue_title,
                Ticket.project,
                Ticket.department,
                Ticket.priority,
                Ticket.status,
                literal(0).label("comment_count"),
            ).order_by(
                Ticket.created_at.desc()
            ).limit(limit).all()

        result = []
        for ticket in tickets_with_comments:
            if ticket.status == "Completed":
                completion = 100
            elif ticket.status == "InProgress":
                completion = 50
            else:
                completion = 0

            tag_colors = {
    "high": "bg-amber-100 text-amber-600",
    "medium": "bg-blue-100 text-blue-600",
    "low": "bg-green-100 text-green-600",
    "critical": "bg-red-100 text-red-600",
}

            priority_key = str(ticket.priority or "Medium").strip().lower()

            tag_color = tag_colors.get(
    priority_key,
    "bg-gray-100 text-gray-600"
)
            status_colors = {
                "Pending": "bg-blue-100 text-blue-600",
                "InProgress": "bg-amber-100 text-amber-600",
                "Completed": "bg-green-100 text-green-600",
            }
            status_color = status_colors.get(ticket.status, "bg-gray-100 text-gray-600")

            display_status = ticket.status if ticket.status else "Open"
            if display_status == "Pending":
                display_status = "Open"

            result.append({
                "id": ticket.id,
                "title": ticket.issue_title or "Untitled Ticket",
                "app": ticket.project or "General",
                "department": ticket.department or "General",
                "tag": ticket.priority or "Medium",
                "tagColor": tag_color,
                "comments": ticket.comment_count if hasattr(ticket, 'comment_count') else 0,
                "complete": f"{completion}%",
                "status": display_status,
                "statusColor": status_color,
            })

        return result

    except Exception as e:
        print(f"Error in get_active_tickets: {str(e)}")
        # Fallback to simple query without comment count
        tickets = db.query(Ticket).order_by(
            Ticket.updated_at.desc(),
            Ticket.id.desc(),
        ).limit(limit).all()

        result = []
        for ticket in tickets:
            if ticket.status == "Completed":
                completion = 100
            elif ticket.status == "InProgress":
                completion = 50
            else:
                completion = 0

            tag_colors = {
                "High": "bg-amber-100 text-amber-600",
                "Medium": "bg-blue-100 text-blue-600",
                "Low": "bg-green-100 text-green-600",
                "Critical": "bg-red-100 text-red-600",
            }
            tag_color = tag_colors.get(ticket.priority, "bg-gray-100 text-gray-600")

            status_colors = {
                "Pending": "bg-blue-100 text-blue-600",
                "InProgress": "bg-amber-100 text-amber-600",
                "Completed": "bg-green-100 text-green-600",
            }
            status_color = status_colors.get(ticket.status, "bg-gray-100 text-gray-600")

            display_status = ticket.status if ticket.status else "Open"
            if display_status == "Pending":
                display_status = "Open"

            # Get comment count separately
            comment_count = db.query(func.count(TicketComment.id)).filter(
                TicketComment.ticket_id == ticket.id
            ).scalar() or 0

            result.append({
                "id": ticket.id,
                "title": ticket.issue_title or "Untitled Ticket",
                "app": ticket.project or "General",
                "department": ticket.department or "General",
                "tag": ticket.priority or "Medium",
                "tagColor": tag_color,
                "comments": comment_count,
                "complete": f"{completion}%",
                "status": display_status,
                "statusColor": status_color,
            })

        return result


@router.get("/all-tickets")
def get_all_tickets(
    status: Optional[str] = None,
    priority: Optional[str] = None,
    project: Optional[str] = None,
    department: Optional[str] = None,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all tickets with filters"""
    query = db.query(Ticket)

    if status and status != "All":
        query = query.filter(Ticket.status == status)

    if priority and priority != "All":
        query = query.filter(Ticket.priority == priority)

    if project and project != "All":
        query = query.filter(Ticket.project == project)

    if department and department != "All":
        query = query.filter(Ticket.department == department)

    tickets = query.order_by(Ticket.created_at.desc()).limit(limit).all()

    result = []
    for ticket in tickets:
        result.append({
            "id": ticket.id,
            "title": ticket.issue_title or "Untitled Ticket",
            "issue_title": ticket.issue_title or "Untitled Ticket",
            "description": ticket.description or "",
            "priority": ticket.priority or "Medium",
            "status": ticket.status or "Open",
            "project": ticket.project or "General",
            "department": ticket.department or "General",
            "created_at": ticket.created_at.isoformat() if ticket.created_at else None,
            "updated_at": ticket.updated_at.isoformat() if ticket.updated_at else None,
            "user_id": ticket.user_id,
        })

    return result


@router.get("/project-breakdown")
def get_project_breakdown(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Ticket count by project"""
    projects = (
        db.query(
            Ticket.project,
            func.count(Ticket.id).label("count"),
        )
        .group_by(Ticket.project)
        .all()
    )

    return [
        {"name": project or "Unknown", "value": count}
        for project, count in projects
    ]


@router.get("/department-breakdown")
def get_department_breakdown(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Ticket count by department"""
    departments = (
        db.query(
            Ticket.department,
            func.count(Ticket.id).label("count"),
        )
        .group_by(Ticket.department)
        .all()
    )

    return [
        {"name": department or "Unknown", "value": count}
        for department, count in departments
    ]


@router.get("/project-summary")
def get_project_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Project-level summary for dashboard table"""
    priority_rank = {"High": 3, "Medium": 2, "Low": 1}
    summaries: dict[str, dict] = {}

    for ticket in db.query(Ticket).all():
        project = ticket.project or "Unknown"
        if project not in summaries:
            summaries[project] = {
                "project": project,
                "department": ticket.department or "General",
                "priority": ticket.priority or "Medium",
                "tickets": 0,
                "completed": 0,
                "pending": 0,
                "_priority_rank": priority_rank.get(ticket.priority, 0),
            }

        summary = summaries[project]
        summary["tickets"] += 1
        if ticket.status == "Completed":
            summary["completed"] += 1
        else:
            summary["pending"] += 1

        rank = priority_rank.get(ticket.priority, 0)
        if rank > summary["_priority_rank"]:
            summary["_priority_rank"] = rank
            summary["priority"] = ticket.priority or summary["priority"]

    return [
        {
            "id": idx,
            "project": summary["project"],
            "department": summary["department"],
            "priority": summary["priority"],
            "tickets": summary["tickets"],
            "completed": summary["completed"],
            "pending": summary["pending"],
        }
        for idx, summary in enumerate(summaries.values(), start=1)
    ]


@router.get("/department-summary")
def get_department_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Department-level summary for dashboard table"""
    summaries: dict[str, dict] = {}

    for ticket in db.query(Ticket).all():
        department = ticket.department or "Unknown"
        if department not in summaries:
            summaries[department] = {"projects": set(), "users": set()}

        if ticket.project:
            summaries[department]["projects"].add(ticket.project)
        if ticket.user_id is not None:
            summaries[department]["users"].add(ticket.user_id)

    return [
        {
            "department": department,
            "projects": len(data["projects"]),
            "users": len(data["users"]),
        }
        for department, data in summaries.items()
    ]


@router.get("/avg-resolution-time")
def get_avg_resolution_time(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Average resolution time (in hours) across all completed tickets.

    NOTE: computed as updated_at - created_at for tickets with status
    'Completed'. This is a proxy, not a dedicated 'resolved_at' timestamp -
    if a completed ticket is edited again afterward, updated_at will move
    and skew this number. Add a resolved_at column for a fully accurate figure.
    """
    start_date = _range_start(days)
    completed = db.query(Ticket).filter(
        Ticket.status == "Completed", Ticket.updated_at >= start_date
    ).all()

    if not completed:
        return {"avg_hours": 0, "ticket_count": 0}

    total_hours = 0.0
    counted = 0
    for ticket in completed:
        if ticket.created_at and ticket.updated_at:
            delta = ticket.updated_at - ticket.created_at
            hours = abs(delta.total_seconds()) / 3600
            total_hours += hours
            counted += 1

    avg_hours = (total_hours / counted) if counted > 0 else 0
    return {"avg_hours": round(avg_hours, 1), "ticket_count": counted}


@router.get("/resolution-time-by-agent")
def get_resolution_time_by_agent(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Average resolution time (hours) per agent, for completed tickets only.

    Same proxy caveat as /avg-resolution-time applies per-agent here.
    """
    start_date = _range_start(days)
    users_with_tickets = db.query(Ticket.user_id).filter(
        Ticket.updated_at >= start_date
    ).distinct().all()
    user_ids = [u[0] for u in users_with_tickets if u[0] is not None]

    result = []
    for user_id in user_ids:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            continue

        completed = db.query(Ticket).filter(
            Ticket.user_id == user_id,
            Ticket.status == "Completed",
            Ticket.updated_at >= start_date,
        ).all()

        if not completed:
            continue

        total_hours = 0.0
        counted = 0
        for ticket in completed:
            if ticket.created_at and ticket.updated_at:
                delta = ticket.updated_at - ticket.created_at
                hours = abs(delta.total_seconds()) / 3600
                total_hours += hours
                counted += 1

        if counted == 0:
            continue

        result.append({
            "name": user.full_name or user.email.split("@")[0],
            "avg_hours": round(total_hours / counted, 1),
        })

    result.sort(key=lambda x: x["avg_hours"])
    return result[:6]


@router.get("/sla-trend")
def get_sla_trend(
    weeks: int = 6,
    days: Optional[int] = None,
    sla_hours: float = 24,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Weekly and cumulative compliance using a 24h default resolution target.

    updated_at is the existing completion-time proxy, not a dedicated resolved_at.
    Each bucket spans seven days, with a partial final week when necessary.
    """
    period_end = datetime.utcnow()
    period_days = min(max(days, 1), 90) if days is not None else min(max(weeks, 1), 26) * 7
    range_start = period_end - timedelta(days=period_days)
    tickets = db.query(Ticket).filter(
        Ticket.status == "Completed",
        Ticket.updated_at >= range_start,
        Ticket.updated_at <= period_end,
    ).all()
    return weekly_sla(tickets, range_start, period_end, sla_hours)


@router.get("/csat")
def get_csat(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Overall average CSAT rating across all submitted feedback."""
    feedback = db.query(TicketFeedback).filter(
        TicketFeedback.created_at >= _range_start(days)
    ).all()

    if not feedback:
        return {"avg_rating": None, "feedback_count": 0}

    avg_rating = sum(f.rating for f in feedback) / len(feedback)
    return {"avg_rating": round(avg_rating, 1), "feedback_count": len(feedback)}


@router.get("/csat-by-agent")
def get_csat_by_agent(
    days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_admin),
):
    """Average CSAT rating per agent (agent = Ticket.user_id, matching the
    convention already used by /team-workload)."""
    start_date = _range_start(days)
    users_with_tickets = db.query(Ticket.user_id).filter(
        Ticket.created_at >= start_date
    ).distinct().all()
    user_ids = [u[0] for u in users_with_tickets if u[0] is not None]

    result = []
    for user_id in user_ids:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            continue

        ratings = (
            db.query(TicketFeedback.rating)
            .join(Ticket, Ticket.id == TicketFeedback.ticket_id)
            .filter(
                Ticket.user_id == user_id,
                TicketFeedback.created_at >= start_date,
            )
            .all()
        )
        ratings = [r[0] for r in ratings]

        if not ratings:
            continue

        result.append({
            "name": user.full_name or user.email.split("@")[0],
            "avg_rating": round(sum(ratings) / len(ratings), 1),
            "feedback_count": len(ratings),
        })

    result.sort(key=lambda x: x["avg_rating"], reverse=True)
    return result[:6]

@router.get("/user-tickets-export")
def get_user_tickets_export(
    days: int = 30,
    selected_date: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Get tickets created by the logged-in user for Excel/CSV export.

    Supported filters:
    - days=7   -> last 7 days
    - days=30  -> last 30 days
    - days=90  -> last 90 days
    - selected_date=YYYY-MM-DD -> tickets created on that specific date
    """

   
    tickets_query = db.query(Ticket).filter(
        Ticket.user_id == current_user.id
    )

   
    if selected_date:
        try:
            selected = datetime.strptime(
                selected_date,
                "%Y-%m-%d"
            ).date()
        except ValueError:
            return {
                "user": {
                    "id": current_user.id,
                    "full_name": getattr(
                        current_user,
                        "full_name",
                        ""
                    ) or current_user.email.split("@")[0],
                    "email": current_user.email or "",
                    "role": getattr(
                        current_user,
                        "role",
                        ""
                    ) or "User",
                    "department": getattr(
                        current_user,
                        "department",
                        ""
                    ) or "General",
                    "project": getattr(
                        current_user,
                        "project",
                        ""
                    ) or "General",
                },
                "tickets": [],
                "total_tickets": 0,
                "error": "Invalid date format. Use YYYY-MM-DD.",
            }

        start_datetime = datetime.combine(
            selected,
            datetime.min.time()
        )

        end_datetime = start_datetime + timedelta(days=1)

        tickets_query = tickets_query.filter(
            Ticket.created_at >= start_datetime,
            Ticket.created_at < end_datetime
        )

    # ---------------------------------------------------------
    # 7 / 30 / 90 days filter
    # ---------------------------------------------------------
    else:
        if days not in [7, 30, 90]:
            days = 30

        end_datetime = datetime.utcnow()
        start_datetime = end_datetime - timedelta(days=days)

        tickets_query = tickets_query.filter(
            Ticket.created_at >= start_datetime,
            Ticket.created_at <= end_datetime
        )

    # ---------------------------------------------------------
    # Fetch filtered tickets
    # ---------------------------------------------------------
    tickets = tickets_query.order_by(
        Ticket.created_at.desc()
    ).all()

    # ---------------------------------------------------------
    # Get logged-in user details
    # ---------------------------------------------------------
    user_data = {
        "id": current_user.id,
        "full_name": getattr(
            current_user,
            "full_name",
            ""
        ) or current_user.email.split("@")[0],
        "email": current_user.email or "",
        "role": getattr(
            current_user,
            "role",
            ""
        ) or "User",
        "department": getattr(
            current_user,
            "department",
            ""
        ) or "General",
        "project": getattr(
            current_user,
            "project",
            ""
        ) or "General",
    }

    # ---------------------------------------------------------
    # Build ticket data
    # ---------------------------------------------------------
    ticket_data = []

    for ticket in tickets:
        ticket_data.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title or "",
            "description": ticket.description or "",
            "priority": ticket.priority or "",
            "status": ticket.status or "",
            "created_at": (
                ticket.created_at.strftime("%Y-%m-%d %H:%M:%S")
                if ticket.created_at
                else ""
            ),
            "updated_at": (
                ticket.updated_at.strftime("%Y-%m-%d %H:%M:%S")
                if ticket.updated_at
                else ""
            ),
        })

    # ---------------------------------------------------------
    # Return export data
    # ---------------------------------------------------------
    return {
        "user": user_data,
        "tickets": ticket_data,
        "total_tickets": len(ticket_data),
    }