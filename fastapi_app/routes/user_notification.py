# from fastapi import APIRouter, Depends, HTTPException
# from sqlalchemy.orm import Session
# from fastapi_app.core.database import get_db
# from fastapi_app.models.user_notification import Notification

# router = APIRouter(tags=["User Notifications"])

# @router.get("/notifications")
# def get_notifications(db: Session = Depends(get_db)):
#     return db.query(Notification).order_by(Notification.id.desc()).all()

# @router.get("/notifications/unread-count")
# def get_unread_count(db: Session = Depends(get_db)):
#     count = db.query(Notification).filter(Notification.is_read == False).count()
#     return {"unread_count": count}

# @router.put("/notifications/mark-all-read")
# def mark_all_read(db: Session = Depends(get_db)):
    
#     db.query(Notification).update({Notification.is_read: True})
#     db.commit()

#     return {"message": "All notifications marked as read"}

# @router.delete("/notifications/{notification_id}")
# def delete_notification(notification_id: int, db: Session = Depends(get_db)):

#     notif = db.query(Notification).filter(Notification.id == notification_id).first()

#     if not notif:
#         raise HTTPException(status_code=404, detail="Notification not found")

#     db.delete(notif)
#     db.commit()

#     return {"message": "Notification deleted successfully"}

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc
from fastapi_app.core.database import get_db
from fastapi_app.models.user_notification import Notification
from fastapi_app.models.user import User
from fastapi_app.routes.auth import get_current_user
from datetime import datetime

router = APIRouter(tags=["User Notifications"])


@router.get("/notifications", include_in_schema=False)
@router.get("/notifications/")
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all notifications for current user"""
    notifications = db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).order_by(desc(Notification.created_at)).all()
    
    return [
        {
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "type": n.type,
            "ticket": n.ticket,
            "is_read": n.is_read,
            # Ticket lifecycle notifications are stored as UTC. SQLAlchemy
            # returns a naive datetime, so add the UTC marker before sending it
            # to JavaScript; otherwise browsers treat it as local time and show
            # an incorrect ~5:30-hour age in India.
            "created_at": format_notification_datetime(n.created_at, n.type),
            "time_ago": get_time_ago(n.created_at)
        }
        for n in notifications
    ]


@router.get("/notifications/unread-count")
def get_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    count = db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False
    ).count()
    return {"unread_count": count}


@router.put("/notifications/{notification_id}/read")
def mark_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    notification.is_read = True
    db.commit()
    
    return {"message": "Notification marked as read"}


@router.put("/notifications/{notification_id}/unread")
def mark_as_unread(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    notification.is_read = False
    db.commit()
    
    return {"message": "Notification marked as unread"}


@router.put("/notifications/mark-all-read")
def mark_all_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False
    ).update({"is_read": True})
    db.commit()
    
    return {"message": "All notifications marked as read"}


@router.delete("/notifications/clear-all")
def clear_all_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    db.query(Notification).filter(
        Notification.user_id == current_user.id
    ).delete()
    db.commit()
    
    return {"message": "All notifications cleared"}


@router.delete("/notifications/{notification_id}")
def delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    db.delete(notification)
    db.commit()
    
    return {"message": "Notification deleted successfully"}


def get_time_ago(created_at):
    """Helper function to format time ago"""
    if not created_at:
        return "Recently"
    
    now = datetime.utcnow()
    diff = now - created_at
    diff_seconds = diff.total_seconds()
    
    if diff_seconds < 60:
        return "Just now"
    elif diff_seconds < 3600:
        minutes = int(diff_seconds // 60)
        return f"{minutes} minute{'s' if minutes > 1 else ''} ago"
    elif diff_seconds < 86400:
        hours = int(diff_seconds // 3600)
        return f"{hours} hour{'s' if hours > 1 else ''} ago"
    else:
        days = int(diff_seconds // 86400)
        return f"{days} day{'s' if days > 1 else ''} ago"


def format_notification_datetime(created_at, notification_type=None):
    """Serialize UTC notification timestamps with an explicit timezone marker."""
    if not created_at:
        return None

    if isinstance(created_at, str):
        val = created_at.strip()
        if not val.endswith("Z") and "+" not in val and not (len(val) > 10 and "-" in val[10:]):
            return f"{val}Z"
        return val

    if getattr(created_at, "tzinfo", None) is not None:
        return created_at.isoformat()

    value = created_at.isoformat()
    return f"{value}Z"
