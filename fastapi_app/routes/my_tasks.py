from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi_app.core.database import get_db
from fastapi_app.models.ticket import Ticket
from fastapi_app.models.product import Product
from fastapi_app.routes.auth import get_current_user, check_permission
from fastapi_app.models.ticket import TicketAssignment, TicketComment

router = APIRouter(
    prefix="/my-tasks",
    tags=["My Tasks"]
)

@router.get("/")
def get_my_tasks(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
):
    assignments = db.query(TicketAssignment).filter(
        TicketAssignment.user_id == current_user.id
    ).all()

    ticket_ids = [assignment.ticket_id for assignment in assignments]
    comment_rows = db.query(TicketComment.ticket_id, TicketComment.attachment).filter(
        TicketComment.ticket_id.in_(ticket_ids)
    ).all() if ticket_ids else []
    comment_counts = {}
    comment_attachments = {}
    for comment in comment_rows:
        comment_counts[comment.ticket_id] = comment_counts.get(comment.ticket_id, 0) + 1
        if comment.attachment:
            comment_attachments.setdefault(comment.ticket_id, []).append(comment.attachment)

    result = []

    for assignment in assignments:

        ticket = db.query(Ticket).filter(
            Ticket.id == assignment.ticket_id
        ).first()

        if not ticket:
            continue

        attachments = [attachment.filename for attachment in ticket.attachments] or (
            [ticket.screenshot] if ticket.screenshot else []
        )
        attachments = list(dict.fromkeys(
            filename for filename in attachments + comment_attachments.get(ticket.id, [])
            if filename
        ))

        result.append({
            "ticket_id": ticket.id,
            "comment_count": comment_counts.get(ticket.id, 0),
            "attachment_count": len(attachments),
            "attachments": attachments,
            "priority": ticket.priority,
            "status": ticket.status,
            "issue_title": ticket.issue_title,
            "project": ticket.project,
            "tag": ticket.tag,
            "description": ticket.description,
            "created_at": ticket.created_at,
            "updated_at": ticket.updated_at
        })

    return result

@router.get("/count")
def total_tasks_count(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    user = Depends(check_permission("My Tasks"))
):
    count = db.query(TicketAssignment).filter(
        TicketAssignment.user_id == current_user.id
    ).count()

    return {"total_tasks": count}

@router.get("/count/critical")
def critical_tasks_count(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    user = Depends(check_permission("My Tasks"))
):
    ticket_ids = [
        a.ticket_id for a in db.query(TicketAssignment.ticket_id).filter(
            TicketAssignment.user_id == current_user.id
        ).all()
    ]

    count = db.query(Ticket).filter(
        Ticket.id.in_(ticket_ids),
        Ticket.priority == "Critical"
    ).count()

    return {"critical_tasks": count}

@router.get("/count/inprogress")
def inprogress_count(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    user = Depends(check_permission("My Tasks"))
):
    ticket_ids = [
        a.ticket_id for a in db.query(TicketAssignment.ticket_id).filter(
            TicketAssignment.user_id == current_user.id
        ).all()
    ]

    count = db.query(Ticket).filter(
        Ticket.id.in_(ticket_ids),
        Ticket.status == "InProgress"
    ).count()

    return {"inprogress_tasks": count}


@router.get("/count/pending")
def pending_count(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
    user = Depends(check_permission("My Tasks"))
):
    ticket_ids = [
        a.ticket_id for a in db.query(TicketAssignment.ticket_id).filter(
            TicketAssignment.user_id == current_user.id
        ).all()
    ]

    count = db.query(Ticket).filter(
        Ticket.id.in_(ticket_ids),
        Ticket.status == "Pending"
    ).count()

    return {"pending_tasks": count}