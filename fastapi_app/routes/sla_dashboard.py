from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any
from fastapi_app.core.database import get_db
from fastapi_app.models.ticket import Ticket, TicketAssignment
from fastapi_app.models.user import User
from fastapi_app.models.role_permission import Role
from fastapi_app.routes.auth import get_current_user

router = APIRouter(prefix="/sla", tags=["SLA Dashboard"])

SLA_HOURS_BY_PRIORITY = {
    "critical": 12,
    "high": 24,
    "medium": 48,
    "low": 72,
}


def get_sla_hours(priority: str | None) -> int:
    normalized_priority = (priority or "").strip().lower()
    return SLA_HOURS_BY_PRIORITY.get(normalized_priority, SLA_HOURS_BY_PRIORITY["medium"])


def get_visible_sla_tickets(db: Session, current_user: User):
    """Include own tickets and tickets assigned to this user by an admin."""
    normalized_user_role = func.lower(
        func.replace(func.replace(func.trim(User.role), " ", "_"), "-", "_")
    )
    normalized_role_name = func.lower(
        func.replace(func.replace(func.trim(Role.name), " ", "_"), "-", "_")
    )
    admin_roles = db.query(normalized_role_name).filter(Role.is_admin.is_(True))
    assigned_ticket_ids = db.query(TicketAssignment.ticket_id).join(
        User, User.id == TicketAssignment.assigned_by
    ).filter(
        TicketAssignment.user_id == current_user.id,
        or_(
            normalized_user_role.in_(["admin", "super_admin", "superadmin"]),
            normalized_user_role.in_(admin_roles),
        ),
    )
    return db.query(Ticket).filter(or_(
        Ticket.user_id == current_user.id,
        Ticket.id.in_(assigned_ticket_ids),
    ))


@router.get("/stats")
def get_sla_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get SLA statistics for owned and assigned tickets."""
    
    tickets = get_visible_sla_tickets(db, current_user).all()
    total_tickets = len(tickets)
    
    sla_met = 0
    sla_breached = 0
    at_risk = 0
    
    for ticket in tickets:
        # Determine SLA hours based on priority (case insensitive)
        sla_limit_hours = get_sla_hours(ticket.priority)
            
        if ticket.created_at:
            elapsed = datetime.utcnow() - ticket.created_at
            elapsed_hours = elapsed.total_seconds() / 3600
            percentage_used = (elapsed_hours / sla_limit_hours) * 100
            
            if elapsed.total_seconds() < sla_limit_hours * 3600:
                sla_met += 1
                # Check if at risk (75-99% used)
                if 75 <= percentage_used < 100:
                    at_risk += 1
            else:
                sla_breached += 1
        else:
            sla_met += 1
    
    compliance_rate = (sla_met / total_tickets * 100) if total_tickets > 0 else 0
    
    return {
        "total_tickets": total_tickets,
        "sla_met": sla_met,
        "sla_breached": sla_breached,
        "at_risk": at_risk,
        "compliance_rate": round(compliance_rate, 1)
    }


@router.get("/trend")
def get_sla_trend(
    days: int = 7,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get the SLA compliance trend for owned and assigned tickets."""
    
    trend_data = []
    today = datetime.utcnow().date()
    
    # Include today and the preceding days in the requested window.
    for i in range(days - 1, -1, -1):
        date = today - timedelta(days=i)
        next_date = date + timedelta(days=1)
        
        # Get tickets created in this day range
        tickets = get_visible_sla_tickets(db, current_user).filter(
            and_(
                Ticket.created_at >= date,
                Ticket.created_at < next_date
            )
        ).all()
        
        # Calculate compliance for that day
        if tickets:
            met_count = 0
            for ticket in tickets:
                sla_hours = get_sla_hours(ticket.priority)
                    
                if ticket.created_at:
                    elapsed = datetime.utcnow() - ticket.created_at
                    if elapsed.total_seconds() < sla_hours * 3600:
                        met_count += 1
                else:
                    met_count += 1
            
            compliance = (met_count / len(tickets)) * 100
        else:
            compliance = 0
        
        day_name = date.strftime("%a")
        trend_data.append({
            "day": day_name,
            "value": round(compliance, 1)
        })
    
    return trend_data


@router.get("/distribution")
def get_sla_distribution(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get SLA distribution for owned and assigned tickets."""
    
    tickets = get_visible_sla_tickets(db, current_user).all()
    
    sla_met = 0
    sla_breached = 0
    
    for ticket in tickets:
        sla_hours = get_sla_hours(ticket.priority)
            
        if ticket.created_at:
            elapsed = datetime.utcnow() - ticket.created_at
            if elapsed.total_seconds() < sla_hours * 3600:
                sla_met += 1
            else:
                sla_breached += 1
        else:
            sla_met += 1
    
    return [
        {"name": "Met", "value": sla_met},
        {"name": "Breached", "value": sla_breached}
    ]

@router.get("/by-priority")
def get_sla_by_priority(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get SLA status grouped by priority for owned and assigned tickets."""

    priorities = {
        "critical": {"label": "Critical", "sla_hours": 12, "met": 0, "breach": 0, "total": 0},
        "high": {"label": "High", "sla_hours": 24, "met": 0, "breach": 0, "total": 0},
        "medium": {"label": "Medium", "sla_hours": 48, "met": 0, "breach": 0, "total": 0},
        "low": {"label": "Low", "sla_hours": 72, "met": 0, "breach": 0, "total": 0},
    }

    for ticket in get_visible_sla_tickets(db, current_user).all():
        normalized_priority = (ticket.priority or "").strip().lower()
        # The tracker displays missing priorities as Medium. Use the same
        # fallback so every dashboard ticket is counted exactly once.
        if normalized_priority not in priorities:
            normalized_priority = "medium"

        bucket = priorities[normalized_priority]
        bucket["total"] += 1

        if ticket.created_at:
            elapsed = datetime.utcnow() - ticket.created_at
            if elapsed.total_seconds() < bucket["sla_hours"] * 3600:
                bucket["met"] += 1
            else:
                bucket["breach"] += 1
        else:
            bucket["met"] += 1

    return [
        {
            "label": bucket["label"],
            "met": bucket["met"],
            "breach": bucket["breach"],
            "total": bucket["total"],
        }
        for bucket in priorities.values()
    ]
    
    # ✅ ADD "Critical" to the list
            # ✅ ADD SLA hours for Critical priority


@router.get("/tickets")
def get_sla_tickets(
    priority: str = None,
    status: str = None,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get only owned and assigned tickets with SLA information."""
    
    query = get_visible_sla_tickets(db, current_user)
    
    # Apply priority filter (case insensitive)
    if priority and priority != "All":
        query = query.filter(func.lower(Ticket.priority) == priority.lower())
    
    tickets = query.order_by(Ticket.created_at.desc()).limit(limit).all()
    
    result = []
    for ticket in tickets:
        # ✅ Capitalize priority for display (handles "critical" -> "Critical")
        priority_display = ticket.priority.capitalize() if ticket.priority else "Medium"
        
        # ✅ ADD SLA hours for Critical priority
        sla_hours = get_sla_hours(ticket.priority)
        
        # Calculate elapsed time
        if ticket.created_at:
            elapsed = datetime.utcnow() - ticket.created_at
            elapsed_hours = elapsed.total_seconds() / 3600
            progress = min(100, int((elapsed_hours / sla_hours) * 100)) if sla_hours > 0 else 0
            status_label = "Breached" if elapsed_hours > sla_hours else "Met"
            remaining_hours = max(0, sla_hours - elapsed_hours)
        else:
            progress = 0
            status_label = "Pending"
            remaining_hours = sla_hours
        
        # Get the actual ticket status
        actual_status = ticket.status if ticket.status else "Open"
        normalized_status = "".join(actual_status.lower().split()).replace("_", "").replace("-", "")
        # Show workflow progress for completed and in-progress tickets.
        # SLA compliance and remaining time still use the elapsed time above.
        if normalized_status in {"completed", "resolved", "closed", "done"}:
            progress = 100
        elif normalized_status == "inprogress":
            progress = 50
        elif normalized_status == "open":
            progress = 1
        
        result.append({
            "id": f"#{ticket.id}",
            "title": ticket.issue_title or "Untitled",
            "category": ticket.project or "General",
            "priority": priority_display,
            "status": status_label,
            "slaStatus": f"SLA {status_label}",
            "slaDetail": f"{progress}% of {sla_hours}h resolution window used",
            "slaWindow": f"{progress}%",
            "progress": progress,
            "elapsed": f"{int(elapsed_hours)}h" if ticket.created_at else "0h",
            "target": f"{sla_hours}h",
            "remaining": f"{remaining_hours:.1f}h",
            "created": ticket.created_at.strftime("%b %d, %I:%M %p") if ticket.created_at else "",
            "created_at": (
                ticket.created_at.replace(tzinfo=timezone.utc).isoformat()
                if ticket.created_at and ticket.created_at.tzinfo is None
                else ticket.created_at.isoformat() if ticket.created_at else None
            ),
            "actualStatus": actual_status
        })
    
    print(f"Returning {len(result)} formatted tickets")
    return result


@router.get("/policy")
def get_sla_policy(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get SLA policy reference"""
    
    return [
        {
            "priority": "Critical",
            "first_response": "15 mins",
            "resolution": f"{SLA_HOURS_BY_PRIORITY['critical']} hours",
            "escalation": "2 hours",
            "penalty": "25% refund",
            "color": "red"  
        },
        {
            "priority": "High",
            "first_response": "1 hour",
            "resolution": f"{SLA_HOURS_BY_PRIORITY['high']} hours",
            "escalation": "5 hours",
            "penalty": "10% refund",
            "color": "orange"
        },
        {
            "priority": "Medium",
            "first_response": "1 hour",
            "resolution": f"{SLA_HOURS_BY_PRIORITY['medium']} hours",
            "escalation": "2 hours",
            "penalty": "5% credit",
            "color": "blue",
        },
        {
            "priority": "Low",
            "first_response": "20 mins",
            "resolution": f"{SLA_HOURS_BY_PRIORITY['low']} hours",
            "escalation": "1 hour",
            "penalty": "None",
            "color": "green"
        }
    ]
