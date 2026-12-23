from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from fastapi_app.core.database import get_db
from fastapi_app.models.user import User
from fastapi_app.models.login_history import LoginHistory
from fastapi_app.routes.auth import get_current_user
from datetime import datetime, timedelta

router = APIRouter(prefix="/login-history", tags=["Login History"])


@router.get("/my-history")
def get_my_login_history(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get current user's login history"""
    
    history = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_user.id
    ).order_by(desc(LoginHistory.login_time)).limit(limit).all()
    
    return {
        "history": [
            {
                "id": h.id,
                "login_time": h.login_time,
                "ip_address": h.ip_address,
                "device_type": h.device_type,
                "browser": h.browser,
                "operating_system": h.operating_system,
                "login_status": h.login_status,
            }
            for h in history
        ]
    }


@router.get("/stats")
def get_login_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get login statistics for current user"""
    
    total_logins = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_user.id
    ).count()
    
    seven_days_ago = datetime.now() - timedelta(days=7)
    recent_logins = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_user.id,
        LoginHistory.login_time >= seven_days_ago
    ).count()
    
    # Device breakdown
    devices = db.query(
        LoginHistory.device_type,
        func.count(LoginHistory.id).label("count")
    ).filter(
        LoginHistory.user_id == current_user.id
    ).group_by(LoginHistory.device_type).all()
    
    # Last login
    last_login = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_user.id
    ).order_by(desc(LoginHistory.login_time)).first()
    
    return {
        "total_logins": total_logins,
        "recent_logins_7days": recent_logins,
        "device_breakdown": [{"device": d[0] or "Unknown", "count": d[1]} for d in devices],
        "last_login": {
            "time": last_login.login_time if last_login else None,
            "device": last_login.device_type if last_login else None,
            "ip": last_login.ip_address if last_login else None,
        } if last_login else None
    }


@router.delete("/clear-history")
def clear_my_login_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Clear current user's login history"""
    
    deleted_count = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_user.id
    ).delete()
    db.commit()
    
    return {"message": f"Cleared {deleted_count} login history records"}