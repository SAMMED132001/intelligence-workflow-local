# from fastapi import APIRouter, Depends, HTTPException
# from sqlalchemy.orm import Session
# from fastapi_app.core.database import get_db
# from fastapi_app.models.admin_notification import AdminNotification

# router = APIRouter(tags=["Admin Notifications"])

# @router.post("/admin/notifications")
# def create_notification(
#     title: str,
#     message: str,
#     category: str,
#     type: str,
#     db: Session = Depends(get_db)
# ):
#     notif = AdminNotification(
#         title=title,
#         message=message,
#         category=category,
#         type=type
#     )

#     db.add(notif)
#     db.commit()
#     db.refresh(notif)

#     return notif

# @router.get("/admin/notifications")
# def get_notifications(
#     category: str = None,
#     is_read: bool = None,
#     db: Session = Depends(get_db)
# ):
#     query = db.query(AdminNotification)

#     if category:
#         query = query.filter(AdminNotification.category == category)

#     if is_read is not None:
#         query = query.filter(AdminNotification.is_read == is_read)

#     return query.order_by(AdminNotification.id.desc()).all()

# @router.get("/admin/notifications/stats")
# def get_stats(db: Session = Depends(get_db)):
#     total = db.query(AdminNotification).count()
#     unread = db.query(AdminNotification).filter(AdminNotification.is_read == False).count()
#     warning = db.query(AdminNotification).filter(AdminNotification.type == "warning").count()
#     success = db.query(AdminNotification).filter(AdminNotification.type == "success").count()

#     return {
#         "total": total,
#         "unread": unread,
#         "warning": warning,
#         "success": success
#     }

# @router.delete("/admin/notifications/{notification_id}")
# def delete_notification(notification_id: int, db: Session = Depends(get_db)):

#     notif = db.query(AdminNotification).filter(AdminNotification.id == notification_id).first()

#     if not notif:
#         raise HTTPException(status_code=404, detail="Notification not found")

#     db.delete(notif)
#     db.commit()

#     return {"message": "Deleted successfully"}

# @router.delete("/admin/notifications/clear-read")
# def clear_read(db: Session = Depends(get_db)):
#     db.query(AdminNotification).filter(AdminNotification.is_read == True).delete()
#     db.commit()

#     return {"message": "Cleared read notifications"}

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi_app.core.database import get_db
from fastapi_app.models.admin_notification import AdminNotification
from fastapi_app.models.user import User
from fastapi_app.routes.auth import get_current_user
from pydantic import BaseModel
from typing import Optional

router = APIRouter(tags=["Admin Notifications"])

# ==================== NOTIFICATION SETTINGS SCHEMA ====================
class NotificationSettingsSchema(BaseModel):
    email: Optional[bool] = None
    push: Optional[bool] = None
    ticket: Optional[bool] = None
    weekly: Optional[bool] = None
    mention: Optional[bool] = None


# ==================== NOTIFICATION SETTINGS ENDPOINTS (NEW) ====================
@router.get("/users/{user_id}/notification-settings")
def get_notification_settings(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Users can only view their own settings
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Return settings from user object (with defaults if not set)
    return {
        "email": getattr(current_user, 'notif_email', True),
        "push": getattr(current_user, 'notif_push', True),
        "ticket": getattr(current_user, 'notif_ticket', True),
        "weekly": getattr(current_user, 'notif_weekly', False),
        "mention": getattr(current_user, 'notif_mention', True),
    }


@router.put("/users/{user_id}/notification-settings")
def update_notification_settings(
    user_id: int,
    settings: NotificationSettingsSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Users can only update their own settings
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Update settings in users table
    if settings.email is not None:
        current_user.notif_email = settings.email
    if settings.push is not None:
        current_user.notif_push = settings.push
    if settings.ticket is not None:
        current_user.notif_ticket = settings.ticket
    if settings.weekly is not None:
        current_user.notif_weekly = settings.weekly
    if settings.mention is not None:
        current_user.notif_mention = settings.mention
    
    db.commit()
    db.refresh(current_user)
    
    return {
        "message": "Notification settings updated successfully",
        "settings": {
            "email": current_user.notif_email,
            "push": current_user.notif_push,
            "ticket": current_user.notif_ticket,
            "weekly": current_user.notif_weekly,
            "mention": current_user.notif_mention,
        }
    }


# ==================== YOUR ORIGINAL ADMIN NOTIFICATIONS CODE (KEPT INTACT) ====================
@router.post("/admin/notifications")
def create_notification(
    title: str,
    message: str,
    category: str,
    type: str,
    db: Session = Depends(get_db)
):
    notif = AdminNotification(
        title=title,
        message=message,
        category=category,
        type=type
    )

    db.add(notif)
    db.commit()
    db.refresh(notif)

    return notif


@router.get("/admin/notifications")
def get_notifications(
    category: str = None,
    is_read: bool = None,
    db: Session = Depends(get_db)
):
    query = db.query(AdminNotification)

    if category:
        query = query.filter(AdminNotification.category == category)

    if is_read is not None:
        query = query.filter(AdminNotification.is_read == is_read)

    notifications = query.order_by(AdminNotification.id.desc()).all()

    result = []

    for n in notifications:
        tags = []

       
        title = (n.title or "").lower()
        message = (n.message or "").lower()

        if "ticket" in title or "ticket" in message:
            tags.append({"label": "Ticket"})

        if "workflow" in title or "workflow" in message:
            tags.append({"label": "Workflow"})

        if "sla" in title or "sla" in message:
            tags.append({"label": "SLA"})

        if "api" in title or "api" in message:
            tags.append({"label": "API"})

        if "user" in title or "user" in message:
            tags.append({"label": "User"})

        if "system" in title or "system" in message:
            tags.append({"label": "System"})

        result.append({
            "id": n.id,
            "title": n.title,
            "message": n.message,
            "category": n.category,
            "type": n.type,
            "is_read": n.is_read,
            "created_at": n.created_at,
            "tags": tags
        })

    return result


@router.get("/admin/notifications/stats")
def get_stats(db: Session = Depends(get_db)):
    total = db.query(AdminNotification).count()
    unread = db.query(AdminNotification).filter(AdminNotification.is_read == False).count()
    warning = db.query(AdminNotification).filter(AdminNotification.type == "warning").count()
    success = db.query(AdminNotification).filter(AdminNotification.type == "success").count()

    return {
        "total": total,
        "unread": unread,
        "warning": warning,
        "success": success
    }


@router.delete("/admin/notifications/{notification_id}")
def delete_notification(notification_id: int, db: Session = Depends(get_db)):

    notif = db.query(AdminNotification).filter(AdminNotification.id == notification_id).first()

    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")

    db.delete(notif)
    db.commit()

    return {"message": "Deleted successfully"}


@router.delete("/admin/notifications/clear-read")
def clear_read(db: Session = Depends(get_db)):
    db.query(AdminNotification).filter(AdminNotification.is_read == True).delete()
    db.commit()

    return {"message": "Cleared read notifications"}

    # ==================== MARK AS READ ENDPOINTS ====================
@router.put("/admin/notifications/{notification_id}/read")
def mark_notification_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    notif = db.query(AdminNotification).filter(AdminNotification.id == notification_id).first()
    
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    notif.is_read = True
    db.commit()
    
    return {"message": "Notification marked as read"}


@router.put("/admin/notifications/read-all")
def mark_all_notifications_as_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    db.query(AdminNotification).filter(AdminNotification.is_read == False).update(
        {AdminNotification.is_read: True}
    )
    db.commit()
    
    return {"message": "All notifications marked as read"}