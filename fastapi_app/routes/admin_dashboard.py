from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    UploadFile,
    File,
    Query,
    status,
)
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, case, extract, cast, String
from datetime import datetime, timedelta, date, timezone
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator
from jose import jwt, JWTError
from passlib.context import CryptContext
import os
from dotenv import load_dotenv
from pathlib import Path
import shutil
import uuid
import pyotp
import qrcode 
from io import BytesIO
import base64
import secrets
import string
import smtplib
import ipaddress
import re
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr


from fastapi_app.core.database import get_db
from fastapi_app.models.user import User
from fastapi_app.models.ticket import Ticket
from fastapi_app.models.admin_notification import AdminNotification
from fastapi_app.models.login_history import LoginHistory
from fastapi_app.models.role_permission import Role
from fastapi_app.models.role_permission import RolePermission, UserPermission
from fastapi_app.models.role_master import RoleMaster
from fastapi_app.models.module import Module
from fastapi_app.models.admin_settings import AdminSettings
from fastapi_app.models.otp import OTP
from fastapi_app.models.ai_insights import AIAssignmentLog
from fastapi_app.models.user_activity_log import UserActivityLog
from fastapi_app.models.workflow import Workflow
from fastapi_app.models.workflow_execution_log import WorkflowExecutionLog
from fastapi_app.models.monitoring import WorkflowExecution, ExecutionLog
from fastapi_app.models.orchestration import OrchestrationLog
from fastapi_app.models.analytics import SLARecord, TeamPerformance, TicketAnalytics
from fastapi_app.services.daily_admin_report import (
    collect_operational_summary,
    send_weekly_report_to_super_admins,
)



router = APIRouter(
    prefix="/admin",
    tags=["Admin Dashboard"]
)

# Load environment variables
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# Create upload directory
PROFILE_DIR = BASE_DIR / "profilepic_uploads"
PROFILE_DIR.mkdir(parents=True, exist_ok=True)
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
# Admin configuration
ADMIN_SECRET_KEY = os.getenv("ADMIN_SECRET_KEY", "admin_super_secret_key_change_this_in_production")
ADMIN_ALGORITHM = "HS256"
ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES = 30
ADMIN_REFRESH_TOKEN_EXPIRE_DAYS = 7

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ==================== SCHEMAS ====================
class AdminLoginRequest(BaseModel):
    email: str
    password: str
    send_otp: bool = False

class AdminTokenResponse(BaseModel):
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    user: Optional[dict] = None
    two_factor_required: bool = False
    two_factor_confirmation_required: bool = False
    email: Optional[str] = None

class AdminLoginTwoFactorRequest(BaseModel):
    email: str
    otp: str

class AdminRefreshTokenRequest(BaseModel):
    refresh_token: str

class AdminUpdateProfileRequest(BaseModel):
    full_name: str
    email: str
    department: Optional[str] = None

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
    confirm_password: str

class TwoFactorSetupResponse(BaseModel):
    secret: str
    qr_code: str
    backup_codes: List[str]

class TwoFactorVerifyRequest(BaseModel):
    code: str

class TwoFactorEnableRequest(BaseModel):
    code: str

# Schemas for role management
class UserRoleUpdate(BaseModel):
    role: str

class RoleCreate(BaseModel):
    role_name: str

class RoleUpdate(BaseModel):
    role_name: str

# ==================== MONITORING SCHEMAS ====================
class WorkflowExecutionCreate(BaseModel):
    workflow_name: str
    execution_status: str = "Active"
    execution_time_ms: int = 0
    response_time_ms: int = 0
    started_at: Optional[str] = None
    triggered_by: Optional[str] = None
    project_id: Optional[int] = None
    team_id: Optional[int] = None

class WorkflowExecutionResponse(BaseModel):
    id: int
    workflow_name: str
    execution_status: str
    execution_time_ms: int
    response_time_ms: int
    started_at: Optional[str]
    completed_at: Optional[str]
    triggered_by: Optional[str]
    project_id: Optional[int]
    team_id: Optional[int]
    execution_date: Optional[str]

    class Config:
        from_attributes = True

class ExecutionLogCreate(BaseModel):
    workflow_execution_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    log_level: str = "INFO"
    execution_status: str
    execution_time: Optional[str] = None

class ExecutionLogResponse(BaseModel):
    title: str
    description: str
    status: str
    execution_time: str
    created_at: str

class MonitoringSummary(BaseModel):
    success_rate: str
    average_response_time: str
    sla_compliance: str
    total_executions: str

class WorkflowCompletion(BaseModel):
    day: str
    completed: int
    failed: int

class ResponseTime(BaseModel):
    time: str
    value: int

class StatusOverview(BaseModel):
    active: int
    inactive: int
    failed: int
    total: int

# ==================== ANALYTICS SCHEMAS ====================
class AnalyticsCards(BaseModel):
    sla_compliance: float
    average_resolution: float
    total_resolved: int
    average_csat: float

class SLATrend(BaseModel):
    week: str
    compliance_percentage: float

class OverallSLA(BaseModel):
    compliance: float
    target: Optional[float] = None
    status: Optional[str] = None

class ResolutionTime(BaseModel):
    agent_name: Optional[str]
    average_resolution_time: Optional[float]

class TicketVolume(BaseModel):
    month: str
    low: int
    medium: int
    high: int

class TeamComparison(BaseModel):
    agent_name: Optional[str]
    tickets_resolved: Optional[int]
    average_resolution: Optional[float]
    csat: Optional[float]
    performance: Optional[str]

class SLARecordCreate(BaseModel):
    team_id: Optional[int] = None
    compliance_percentage: float
    resolution_time_hours: float
    period: str

class SLARecordResponse(BaseModel):
    id: int
    team_id: Optional[int]
    compliance_percentage: float
    resolution_time_hours: float
    period: str
    created_at: Optional[datetime]

    class Config:
        from_attributes = True

class TeamPerformanceCreate(BaseModel):
    user_id: Optional[int] = None
    agent_name: Optional[str] = None
    tickets_resolved: int
    average_resolution_time: float
    csat_score: float
    performance_rating: float

class TeamPerformanceResponse(BaseModel):
    id: int
    user_id: Optional[int]
    agent_name: Optional[str]
    tickets_resolved: int
    average_resolution_time: float
    csat_score: float
    performance_rating: float
    created_at: Optional[datetime]

    class Config:
        from_attributes = True

class TicketAnalyticsCreate(BaseModel):
    month: str
    low_priority: int
    medium_priority: int
    high_priority: int

class TicketAnalyticsResponse(BaseModel):
    id: int
    month: str
    low_priority: int
    medium_priority: int
    high_priority: int
    created_at: Optional[datetime]

    class Config:
        from_attributes = True

# ==================== HELPER FUNCTIONS ====================
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def hash_password(password: str):
    return pwd_context.hash(password)

def create_admin_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "admin_access"})
    return jwt.encode(to_encode, ADMIN_SECRET_KEY, algorithm=ADMIN_ALGORITHM)

def create_admin_refresh_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=ADMIN_REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "admin_refresh"})
    return jwt.encode(to_encode, ADMIN_SECRET_KEY, algorithm=ADMIN_ALGORITHM)

def get_client_info(request: Request):
    """Extract client information from request"""
    ip_address = request.headers.get("x-forwarded-for")
    if not ip_address:
        ip_address = request.client.host if request.client else "unknown"
    
    user_agent = request.headers.get("user-agent", "")
    
    device_type = "Desktop"
    if "Mobile" in user_agent or "Android" in user_agent or "iPhone" in user_agent:
        device_type = "Mobile"
    elif "Tablet" in user_agent or "iPad" in user_agent:
        device_type = "Tablet"
    
    browser = "Unknown"
    if "Chrome" in user_agent:
        browser = "Chrome"
    elif "Firefox" in user_agent:
        browser = "Firefox"
    elif "Safari" in user_agent:
        browser = "Safari"
    elif "Edge" in user_agent:
        browser = "Edge"
    
    os_name = "Unknown"
    if "Windows" in user_agent:
        os_name = "Windows"
    elif "Mac" in user_agent:
        os_name = "macOS"
    elif "Linux" in user_agent:
        os_name = "Linux"
    elif "Android" in user_agent:
        os_name = "Android"
    elif "iOS" in user_agent or "iPhone" in user_agent:
        os_name = "iOS"
    
    return {
        "ip_address": ip_address,
        "device_type": device_type,
        "browser": browser,
        "operating_system": os_name,
    }

def get_current_admin(request: Request, db: Session = Depends(get_db)):
    """Get current user from token. Blocks requests if is_active is False."""

    token = None

    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]

    if not token:
        token = request.cookies.get("iwf_admin_access_token")

    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        payload = jwt.decode(
            token,
            ADMIN_SECRET_KEY,
            algorithms=[ADMIN_ALGORITHM]
        )

        email = payload.get("sub")
        token_type = payload.get("type")

        if email is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        if token_type != "admin_access":
            raise HTTPException(status_code=401, detail="Invalid token type")

        user = db.query(User).filter(User.email == email).first()

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # ✅ Blocks requests after logout (session invalidated server-side)
        if not user.is_active:
            raise HTTPException(
                status_code=401,
                detail="Account is inactive or logged out"
            )

        return user

    except JWTError:
        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )
 
 
def _legacy_console_email(to_email: str, subject: str, body: str):
    """Send email - implementation depends on your email setup"""
    print(f"📧 Sending email to {to_email}")
    print(f"Subject: {subject}")
    return True

def send_email(
    to_email: str,
    subject: str,
    body: str,
    *,
    smtp_host: Optional[str] = None,
    smtp_port: Optional[int] = None,
    sender_name: Optional[str] = None,
    reply_to: Optional[str] = None,
):
    """Send HTML email using the configured authenticated SMTP account."""
    host = smtp_host or os.getenv("EMAIL_HOST")
    port = smtp_port or int(os.getenv("EMAIL_PORT", "587"))
    username = os.getenv("EMAIL_USERNAME")
    password = os.getenv("EMAIL_PASSWORD")

    if not host or not username or not password:
        raise RuntimeError(
            "SMTP is not configured. Set EMAIL_HOST, EMAIL_PORT, "
            "EMAIL_USERNAME and EMAIL_PASSWORD."
        )

    message = MIMEMultipart("alternative")
    message["From"] = formataddr((sender_name or "Support Hub", username))
    message["To"] = to_email
    message["Subject"] = subject
    if reply_to:
        message["Reply-To"] = reply_to
    message.attach(MIMEText(body, "html", "utf-8"))

    smtp_class = smtplib.SMTP_SSL if port == 465 else smtplib.SMTP
    with smtp_class(host, port, timeout=30) as server:
        if port != 465:
            server.ehlo()
            server.starttls()
            server.ehlo()
        server.login(username, password)
        server.send_message(message, from_addr=username, to_addrs=[to_email])

    return True


def get_user_login_url():
    return f"{FRONTEND_URL}/login"

# ==================== DASHBOARD HELPER FUNCTIONS ====================
def format_number(value):
    return f"{value:,}"


def utc_timestamp(value):
    """Mark naive database timestamps as UTC for correct browser conversion."""
    if value is None or value.tzinfo is not None:
        return value
    return value.replace(tzinfo=timezone.utc)

def normalize_status(value):
    return (value or "").replace(" ", "").replace("_", "").lower()

def time_ago(value, local_time=False):
    if not value:
        return "Never"

    timestamp = value.replace(tzinfo=None)
    now = datetime.now() if local_time else datetime.utcnow()
    diff = now - timestamp

    if diff.total_seconds() <= 0:
        return "Now"

    if diff.days > 0:
        return f"{diff.days} day{'s' if diff.days != 1 else ''} ago"

    hours = diff.seconds // 3600
    if hours:
        return f"{hours} hour{'s' if hours != 1 else ''} ago"

    minutes = diff.seconds // 60
    if minutes:
        return f"{minutes} min ago"

    return "Now"

def ticket_status_count(tickets, *statuses):
    normalized = {normalize_status(status) for status in statuses}
    return sum(1 for ticket in tickets if normalize_status(ticket.status) in normalized)

def build_weekly_chart(db):
    today = date.today()
    start_day = today - timedelta(days=today.weekday())
    end_day = start_day + timedelta(days=6)
    labels = []
    values_by_day = {start_day + timedelta(days=i): 0 for i in range(7)}

    # Workflow runs currently update Workflow.execution_count and last_run.
    # Some execution paths do not create WorkflowExecutionLog rows, which made
    # the dashboard chart show zero even though workflows had run today.
    rows = (
        db.query(
            func.date(Workflow.last_run).label("day"),
            func.sum(Workflow.execution_count).label("count"),
        )
        .filter(
            Workflow.last_run.isnot(None),
            func.date(Workflow.last_run) >= start_day,
            func.date(Workflow.last_run) <= end_day,
        )
        .group_by(func.date(Workflow.last_run))
        .all()
    )

    for row in rows:
        row_day = row.day
        if isinstance(row_day, str):
            row_day = datetime.strptime(row_day, "%Y-%m-%d").date()
        values_by_day[row_day] = int(row.count or 0)

    for i in range(7):
        day = start_day + timedelta(days=i)
        labels.append(day.strftime("%a"))

    values = [values_by_day[start_day + timedelta(days=i)] for i in range(7)]
    peak_value = max(values) if values else 0

    return {
        "labels": labels,
        "dates": [(start_day + timedelta(days=i)).isoformat() for i in range(7)],
        "values": values,
        "peakValue": peak_value,
        "peakIndex": values.index(peak_value) if values else 0,
    }

def build_insights(db):
    assignments = (
        db.query(AIAssignmentLog)
        .order_by(AIAssignmentLog.created_at.desc())
        .limit(3)
        .all()
    )

    if not assignments:
        return []

    colors = [
        ("Brain", "bg-gradient-to-br from-purple-500 to-pink-500", "text-purple-600 dark:text-purple-300"),
        ("AlertTriangle", "bg-gradient-to-br from-red-500 to-orange-500", "text-red-500 dark:text-red-300"),
        ("Lightbulb", "bg-gradient-to-br from-blue-500 to-cyan-500", "text-blue-600 dark:text-blue-300"),
    ]

    result = []
    for index, item in enumerate(assignments):
        icon, bg, desc_color = colors[index % len(colors)]
        confidence = round(item.confidence_score or 0)
        impact = "High Impact" if confidence >= 85 else "Medium Impact" if confidence >= 60 else "Low Impact"

        result.append({
            "icon": icon,
            "title": f"AI Assignment: {item.ticket_category or 'Ticket'}",
            "desc": item.reason or f"Assigned to {item.assigned_agent or 'available team member'}.",
            "descColor": desc_color,
            "bg": bg,
            "impact": impact,
            "impactColor": {
                "High Impact": "text-red-500",
                "Medium Impact": "text-yellow-500",
                "Low Impact": "text-green-500",
            }[impact],
            "confidence": f"{confidence}%",
        })

    return result

def build_activities(db):
    activities = (
        db.query(UserActivityLog)
        .order_by(UserActivityLog.created_at.desc())
        .limit(10)
        .all()
    )

    color_by_action = {
        "create": "bg-blue-500",
        "update": "bg-orange-500",
        "assign": "bg-green-500",
        "unassign": "bg-orange-500",
        "delete": "bg-red-500",
    }

    return [
        {
            "title": (activity.action_type or "Activity").replace("_", " ").title(),
            "desc": activity.description or (f"Ticket #{activity.ticket_id}" if activity.ticket_id else ""),
            "time": time_ago(activity.created_at, local_time=True),
            "color": color_by_action.get(normalize_status(activity.action_type), "bg-blue-500"),
        }
        for activity in activities
    ]

# ==================== ANALYTICS HELPER FUNCTIONS ====================
def get_performance_label(rating: Optional[float]) -> Optional[str]:
    if rating is None:
        return None
    if rating >= 4.5:
        return "Excellent"
    elif rating >= 3.5:
        return "Good"
    elif rating >= 2.5:
        return "Average"
    else:
        return "Poor"

# ==================== ADMIN AUTH ENDPOINTS ====================
@router.post("/auth/login", response_model=AdminTokenResponse)
def admin_login(
    data: AdminLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    """Admin login — any user can log in; is_active is set True automatically on success."""

    # 1. Find user
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # 2. Check password
    if not user.password:
        raise HTTPException(status_code=401, detail="Password not set")

    if not verify_password(data.password, user.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # ✅ 3. Automatically activate the user on successful credential check
    user.is_active = True
    db.commit()
    db.refresh(user)

    # 4. 2FA check
    settings = get_or_create_admin_settings(db)
    if settings.two_factor_enabled:
        if not data.send_otp:
            return {
                "two_factor_confirmation_required": True,
                "email": user.email,
            }

        otp_code = str(secrets.randbelow(900000) + 100000)
        db.add(OTP(
            email=user.email,
            otp=otp_code,
            expiry_time=datetime.utcnow() + timedelta(minutes=5),
            is_used=False,
            purpose="admin_login_2fa",
        ))
        db.commit()
        send_email(
            to_email=user.email,
            subject="Your admin login verification code",
            body=f"Your two-factor authentication code is: <strong>{otp_code}</strong>. It expires in 5 minutes.",
        )
        return {
            "two_factor_required": True,
            "email": user.email,
            "message": "A verification code was sent to your email",
        }

    # 5. Update last login
    user.last_login_at = datetime.utcnow()
    db.commit()

    # 6. Record login history
    try:
        client_info = get_client_info(request)
        login_record = LoginHistory(
            user_id=user.id,
            login_time=datetime.now(),
            ip_address=client_info["ip_address"],
            device_type=client_info["device_type"],
            browser=client_info["browser"],
            operating_system=client_info["operating_system"],
            login_status="success",
        )
        db.add(login_record)
        db.commit()
    except Exception as e:
        print(f"Failed to record admin login history: {str(e)}")

    # 7. Create tokens
    access_token = create_admin_access_token({"sub": user.email, "role": user.role})
    refresh_token = create_admin_refresh_token({"sub": user.email, "role": user.role})

    # 8. Set cookies
    response.set_cookie(
        key="iwf_admin_access_token",
        value=access_token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/"
    )
    response.set_cookie(
        key="iwf_admin_refresh_token",
        value=refresh_token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=ADMIN_REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/"
    )

    # 9. Return response
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "department": user.department
        }
    }
 

@router.post("/auth/login/verify-2fa", response_model=AdminTokenResponse)
def verify_admin_login_2fa(
    data: AdminLoginTwoFactorRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    email = data.email.lower().strip()
    otp_record = db.query(OTP).filter(
        OTP.email == email,
        OTP.otp == data.otp.strip(),
        OTP.purpose == "admin_login_2fa",
        OTP.is_used.is_(False),
    ).order_by(OTP.created_at.desc()).first()
    if not otp_record or not otp_record.expiry_time or otp_record.expiry_time < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Invalid or expired verification code")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    otp_record.is_used = True
    user.last_login_at = datetime.utcnow()
    user.is_active = True
    access_token = create_admin_access_token({"sub": user.email, "role": user.role})
    refresh_token = create_admin_refresh_token({"sub": user.email, "role": user.role})
    db.commit()
    response.set_cookie("iwf_admin_access_token", access_token, httponly=True, secure=False, samesite="lax", max_age=ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES * 60, path="/")
    response.set_cookie("iwf_admin_refresh_token", refresh_token, httponly=True, secure=False, samesite="lax", max_age=ADMIN_REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60, path="/")
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "user": {"id": user.id, "full_name": user.full_name, "email": user.email, "role": user.role, "department": user.department},
    }

@router.post("/auth/refresh-token")
def admin_refresh_token(
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    """Refresh access token. Blocked if is_active is False."""

    refresh_token = request.cookies.get("iwf_admin_refresh_token")

    if not refresh_token:
        try:
            body = request.json()
            refresh_token = body.get("refresh_token")
        except Exception:
            pass

    if not refresh_token:
        raise HTTPException(status_code=401, detail="No refresh token provided")

    try:
        payload = jwt.decode(refresh_token, ADMIN_SECRET_KEY, algorithms=[ADMIN_ALGORITHM])
        email = payload.get("sub")
        token_type = payload.get("type")

        if email is None:
            raise HTTPException(status_code=401, detail="Invalid refresh token")

        if token_type != "admin_refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")

        user = db.query(User).filter(User.email == email).first()

        if not user:
            raise HTTPException(status_code=401, detail="User not found")

        # ✅ Same rule: inactive = cannot refresh
        if not user.is_active:
            raise HTTPException(
                status_code=401,
                detail="Account is inactive or logged out"
            )

        new_access_token = create_admin_access_token({"sub": user.email, "role": user.role})

        response.set_cookie(
            key="iwf_admin_access_token",
            value=new_access_token,
            httponly=True,
            secure=False,
            samesite="lax",
            max_age=ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            path="/"
        )

        return {
            "access_token": new_access_token,
            "token_type": "bearer"
        }

    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

@router.get("/auth/sso-status")
def get_sso_status(db: Session = Depends(get_db)):
    """Public endpoint – returns whether SSO login is enabled.
    No authentication required so the login page can check this before
    any user is authenticated.
    """
    settings = get_or_create_admin_settings(db)
    return {"sso_enabled": settings.sso_enabled}


@router.post("/auth/logout")
def admin_logout(
    response: Response,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Admin logout"""
    
    current_admin.is_active = False
    db.commit()
    
    response.delete_cookie("iwf_admin_access_token", path="/", samesite="lax")
    response.delete_cookie("iwf_admin_refresh_token", path="/", samesite="lax")
    
    return {"message": "Admin logged out successfully"}

@router.get("/auth/me")
def get_admin_profile(
    current_admin: User = Depends(get_current_admin),
    request: Request = None,
):
    """Get current admin profile"""
    
    # ================ DEBUGGING BLOCK START ================
    print("========== /auth/me DEBUG ==========")
    print(f"current_admin type: {type(current_admin)}")
    print(f"current_admin value: {current_admin}")
    
    # If it's a list or empty, force it to a dict for testing
    if isinstance(current_admin, list) or current_admin is None:
        print("⚠️ WARNING: current_admin is a list or None! Returning default test user.")
        return {
            "id": 1,
            "full_name": "Admin User (Debug)",
            "email": "admin@debug.com",
            "role": "super_admin",
            "department": "IT",
            "profile_picture": None,
            "profile_picture_url": None,
            "last_login_at": None,
            "two_factor_enabled": False,
        }
    # ================ DEBUGGING BLOCK END ================

    
    
    profile_pic_url = None
    if current_admin.profile_picture:
        # Just extract the filename to be safe
        filename = current_admin.profile_picture
        if "/" in filename:
            filename = filename.split("/")[-1]
        
        # Construct the exact URL that matches your StaticFiles mount
        profile_pic_url = f"{BACKEND_URL}/profilepic_uploads/{filename}"
    
    return {
        "id": current_admin.id,
        "full_name": current_admin.full_name,
        "email": current_admin.email,
        "role": current_admin.role,
        "department": current_admin.department,
        "profile_picture": current_admin.profile_picture,
        "profile_picture_url": profile_pic_url,  # <-- Use this clean version
        # Database timestamps are stored as naive UTC values. Mark this one as
        # UTC so the browser converts it to the user's local timezone (e.g. IST).
        "last_login_at": utc_timestamp(current_admin.last_login_at),
        "two_factor_enabled": getattr(current_admin, 'two_factor_enabled', False),
    }


@router.get("/auth/my-permissions")
def get_my_permissions(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Return every module with the logged-in user's available write actions."""
    user_role = (current_admin.role or "").strip().lower().replace(" ", "_").replace("-", "_")
    
    # ✅ Super admin bypass - no role table lookup needed
    if user_role in ("super_admin", "superadmin"):
        return [
            {
                "module_id": module.id,
                "module_name": module.name,
                "is_enabled": True,
                "can_view": True,
                "can_create": True,
                "can_edit": True,
                "can_delete": True,
            }
            for module in db.query(Module).order_by(Module.id).all()
        ]

    role = db.query(Role).filter(
        func.lower(
            func.replace(func.replace(Role.name, " ", "_"), "-", "_")
        ) == user_role
    ).first()

    if not role:
        raise HTTPException(status_code=403, detail="Role not found")

    if role.is_admin:
        return [
            {
                "module_id": module.id,
                "module_name": module.name,
                "is_enabled": True,
                "can_view": True,
                "can_create": True,
                "can_edit": True,
                "can_delete": True,
            }
            for module in db.query(Module).order_by(Module.id).all()
        ]

    user_overrides = {
        up.module_id: up
        for up in db.query(UserPermission).filter(
            UserPermission.user_id == current_admin.id
        ).all()
    }

    permission_by_module = {
        permission.module_id: permission
        for permission in db.query(RolePermission).filter(
            RolePermission.role_id == role.id
        ).all()
    }

    result = []
    for module in db.query(Module).order_by(Module.id).all():
        effective = user_overrides.get(module.id) or permission_by_module.get(module.id)
        result.append(
            {
                "module_id": module.id,
                "module_name": module.name,
                "is_enabled": bool(effective and effective.is_enabled),
                "can_view": True,
                "can_create": bool(effective and effective.is_enabled and effective.can_create),
                "can_edit": bool(effective and effective.is_enabled and effective.can_edit),
                "can_delete": bool(effective and effective.is_enabled and effective.can_delete),
            }
        )
    return result

@router.put("/auth/profile")
def update_admin_profile(
    data: AdminUpdateProfileRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update admin profile"""
    
    existing_user = db.query(User).filter(
        User.email == data.email,
        User.id != current_admin.id
    ).first()
    
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already in use")
    
    current_admin.full_name = data.full_name
    current_admin.email = data.email
    if data.department is not None:
        current_admin.department = data.department
    db.commit()
    db.refresh(current_admin)
    
    return {
        "message": "Profile updated successfully",
        "user": {
            "id": current_admin.id,
            "full_name": current_admin.full_name,
            "email": current_admin.email,
            "role": current_admin.role,
            "department": current_admin.department
        }
    }

@router.get("/auth/verify")
def verify_admin_token(
    current_admin: User = Depends(get_current_admin)
):
    """Verify admin token"""
    return {
        "valid": True,
        "user": {
            "id": current_admin.id,
            "full_name": current_admin.full_name,
            "email": current_admin.email,
            "role": current_admin.role
        }
    }

@router.post("/auth/change-password")
def change_password(
    data: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Change admin password"""
    
    if not verify_password(data.current_password, current_admin.password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    
    if data.new_password != data.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")
    
    if len(data.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    
    if not any(c.isupper() for c in data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one uppercase letter")
    
    if not any(c.islower() for c in data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one lowercase letter")
    
    if not any(c.isdigit() for c in data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one number")
    
    if not any(c in "!@#$%^&*" for c in data.new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one special character (!@#$%^&*)")
    
    current_admin.password = hash_password(data.new_password)
    db.commit()
    
    return {"message": "Password changed successfully"}

# ==================== 2FA ENDPOINTS ====================
@router.get("/auth/2fa/status")
def get_2fa_status(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get 2FA status from admin settings (source of truth)"""
    settings = get_or_create_admin_settings(db)
    return {
        "enabled": bool(settings.two_factor_enabled),
        "setup_completed": bool(settings.two_factor_enabled),
    }

@router.post("/auth/2fa/setup")
def setup_2fa(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Setup 2FA - Generate secret and QR code"""
    
    secret = pyotp.random_base32()
    
    totp = pyotp.TOTP(secret)
    provisioning_uri = totp.provisioning_uri(current_admin.email, issuer_name="Support Hub")
    
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(provisioning_uri)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    
    buffered = BytesIO()
    img.save(buffered, format="PNG")
    qr_base64 = base64.b64encode(buffered.getvalue()).decode()
    
    backup_codes = [secrets.token_hex(4).upper() for _ in range(10)]
    
    current_admin.two_factor_secret = secret
    db.commit()
    
    return {
        "secret": secret,
        "qr_code": f"data:image/png;base64,{qr_base64}",
        "backup_codes": backup_codes
    }

@router.post("/auth/2fa/verify")
def verify_2fa_code(
    data: TwoFactorVerifyRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Verify 2FA code"""
    
    secret = getattr(current_admin, 'two_factor_secret', None)
    if not secret:
        raise HTTPException(status_code=400, detail="2FA not set up")
    
    totp = pyotp.TOTP(secret)
    if not totp.verify(data.code):
        raise HTTPException(status_code=400, detail="Invalid 2FA code")
    
    current_admin.two_factor_enabled = True
    current_admin.two_factor_setup_completed = True
    settings = get_or_create_admin_settings(db)
    settings.two_factor_enabled = True
    db.commit()
    
    return {"message": "2FA verified and enabled"}

@router.post("/auth/2fa/enable")
def enable_2fa(
    data: TwoFactorEnableRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Enable 2FA"""
    
    secret = getattr(current_admin, 'two_factor_secret', None)
    if not secret:
        raise HTTPException(status_code=400, detail="2FA not set up")
    
    totp = pyotp.TOTP(secret)
    if not totp.verify(data.code):
        raise HTTPException(status_code=400, detail="Invalid 2FA code")
    
    current_admin.two_factor_enabled = True
    current_admin.two_factor_setup_completed = True
    settings = get_or_create_admin_settings(db)
    settings.two_factor_enabled = True
    db.commit()
    
    return {"message": "2FA enabled successfully"}

@router.post("/auth/2fa/disable")
def disable_2fa(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Disable 2FA"""
    
    current_admin.two_factor_enabled = False
    current_admin.two_factor_secret = None
    current_admin.two_factor_setup_completed = False
    settings = get_or_create_admin_settings(db)
    settings.two_factor_enabled = False
    db.commit()
    
    return {"message": "2FA disabled successfully"}

# ==================== SESSIONS & LOGIN HISTORY ENDPOINTS ====================
@router.get("/auth/sessions")
def get_active_sessions(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
    request: Request = None
):
    """Get active admin sessions"""
    
    current_session_ip = get_client_info(request)["ip_address"]
    current_session_device = get_client_info(request)["device_type"]
    
    sessions = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_admin.id
    ).order_by(
        desc(LoginHistory.login_time)
    ).limit(10).all()
    
    return [
        {
            "id": session.id,
            "browser": session.browser or "Unknown",
            "device": session.device_type or "Unknown",
            "os": session.operating_system or "Unknown",
            "ip": session.ip_address or "Unknown",
            "login_time": session.login_time,
            "current": (
                session.ip_address == current_session_ip and 
                session.device_type == current_session_device and
                session.id == sessions[0].id if sessions else False
            )
        }
        for session in sessions
    ]

@router.get("/auth/login-history")
def get_login_history(
    limit: int = 50,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get admin login history"""
    
    total = db.query(LoginHistory).filter(LoginHistory.user_id == current_admin.id).count()
    
    history = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_admin.id
    ).order_by(
        desc(LoginHistory.login_time)
    ).offset(offset).limit(limit).all()
    
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "history": [
            {
                "id": entry.id,
                "login_time": entry.login_time,
                "ip_address": entry.ip_address,
                "device_type": entry.device_type,
                "browser": entry.browser,
                "operating_system": entry.operating_system,
                "login_status": entry.login_status,
            }
            for entry in history
        ]
    }

@router.delete("/auth/sessions/{session_id}")
def revoke_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
    request: Request = None
):
    """Revoke a specific session"""
    
    session = db.query(LoginHistory).filter(
        LoginHistory.id == session_id,
        LoginHistory.user_id == current_admin.id
    ).first()
    
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    current_ip = get_client_info(request)["ip_address"]
    current_device = get_client_info(request)["device_type"]
    
    if session.ip_address == current_ip and session.device_type == current_device:
        raise HTTPException(status_code=400, detail="Cannot revoke current session")
    
    db.delete(session)
    db.commit()
    
    return {"message": "Session revoked successfully"}

@router.post("/auth/sessions/revoke-all")
def revoke_all_sessions(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
    request: Request = None
):
    """Revoke all sessions except current"""
    
    current_ip = get_client_info(request)["ip_address"]
    current_device = get_client_info(request)["device_type"]
    
    current_session = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_admin.id
    ).order_by(
        desc(LoginHistory.login_time)
    ).first()
    
    sessions_to_delete = db.query(LoginHistory).filter(
        LoginHistory.user_id == current_admin.id,
        LoginHistory.id != current_session.id
    ).all()
    
    for session in sessions_to_delete:
        db.delete(session)
    
    db.commit()
    
    return {"message": f"Revoked {len(sessions_to_delete)} sessions"}

# ==================== PROFILE IMAGE ENDPOINTS ====================
@router.post("/auth/upload-profile-image")
async def upload_profile_image(
    profile_picture: UploadFile = File(...),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Upload admin profile image"""
    try:
        if not profile_picture.content_type.startswith('image/'):
            raise HTTPException(status_code=400, detail="File must be an image")
        
        file_size = 0
        chunk_size = 1024 * 1024
        while chunk := await profile_picture.read(chunk_size):
            file_size += len(chunk)
            if file_size > 5 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="File size must be less than 5MB")
        await profile_picture.seek(0)
        
        ext = profile_picture.filename.split(".")[-1]
        filename = f"admin_{current_admin.id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.{ext}"
        filepath = PROFILE_DIR / filename
        
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(profile_picture.file, buffer)
        
        if current_admin.profile_picture:
            old_path = PROFILE_DIR / current_admin.profile_picture
            if old_path.exists() and old_path != filepath:
                try:
                    old_path.unlink()
                except Exception as e:
                    print(f"Error deleting old file: {str(e)}")
        
        current_admin.profile_picture = filename
        db.commit()
        db.refresh(current_admin)
        
        image_url = f"{BACKEND_URL}/profilepic_uploads/{filename}"
        
        return {
            "message": "Profile picture uploaded successfully",
            "profile_picture": filename,
            "image_url": image_url
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error uploading profile image: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to upload image: {str(e)}")

@router.delete("/auth/remove-profile-image")
def remove_profile_image(
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Remove admin profile image"""
    if current_admin.profile_picture:
        file_path = PROFILE_DIR / current_admin.profile_picture
        if file_path.exists():
            try:
                file_path.unlink()
            except Exception as e:
                print(f"Error deleting file: {str(e)}")
        
        current_admin.profile_picture = None
        db.commit()
    
    return {"message": "Profile picture removed successfully"}

# ==================== DASHBOARD OVERVIEW ENDPOINT ====================
@router.get("/dashboard/overview")
def get_dashboard_overview(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get comprehensive dashboard overview with workflows, tickets, insights and activities"""
    
    workflows = db.query(Workflow).all()
    tickets = db.query(Ticket).all()

    total_workflows = len(workflows)
    active_workflows = sum(1 for workflow in workflows if normalize_status(workflow.status) == "active")
    completed_today = (
        db.query(OrchestrationLog)
        .filter(
            func.lower(OrchestrationLog.status).in_(["completed", "success"]),
            func.date(OrchestrationLog.completed_at) == date.today(),
        )
        .count()
    )
    failed_workflows = (
        db.query(WorkflowExecutionLog)
        .filter(func.lower(WorkflowExecutionLog.status).in_(["failed", "failure", "error"]))
        .count()
    )

    total_execution_count = sum(workflow.execution_count or 0 for workflow in workflows)
    success_rate = round(
        sum(workflow.success_rate or 0 for workflow in workflows) / total_workflows,
        1,
    ) if total_workflows else 0

    open_tickets = ticket_status_count(tickets, "Pending", "Open")
    in_progress_tickets = ticket_status_count(tickets, "InProgress", "In Progress")
    critical_tickets = sum(
        1
        for ticket in tickets
        if normalize_status(ticket.priority) == "critical"
        and normalize_status(ticket.status) not in {"completed", "closed", "resolved"}
    )

    chart_data = build_weekly_chart(db)

    active_workflows_list = (
        db.query(Workflow)
        .filter(Workflow.status == "active")
        .order_by(Workflow.last_run.is_(None), Workflow.last_run.desc())
        .limit(3)
        .all()
    )

    return {
        "success": True,
        "data": {
            "topCards": {
                "activeWorkflows": {
                    "title": "Active Workflows",
                    "value": str(active_workflows),
                    "change": format_number(total_workflows),
                    "trend": "up",
                    "color": "text-green-500",
                    "iconBg": "bg-blue-500",
                    "icon": "Workflow",
                },
                "completedToday": {
                    "title": "Completed Today",
                    "value": str(completed_today),
                    "change": "today",
                    "trend": "up",
                    "color": "text-green-500",
                    "iconBg": "bg-green-500",
                    "icon": "CheckCircle",
                },
                "failedWorkflows": {
                    "title": "Failed Workflows",
                    "value": str(failed_workflows),
                    "change": "logs",
                    "trend": "down",
                    "color": "text-red-500",
                    "iconBg": "bg-pink-500",
                    "icon": "AlertCircle",
                },
                "successRate": {
                    "title": "Success Rate",
                    "value": f"{success_rate}%",
                    "change": format_number(total_execution_count),
                    "trend": "up",
                    "color": "text-green-500",
                    "iconBg": "bg-gradient-to-r from-pink-500 to-purple-500",
                    "icon": "TrendingUp",
                },
            },
            "chartData": chart_data,
            "activeWorkflows": [
                {
                    "name": workflow.name,
                    "time": time_ago(workflow.last_run),
                    "runs": format_number(workflow.execution_count or 0),
                }
                for workflow in active_workflows_list
            ],
            "ticketOverview": {
                "cards": [
                    {
                        "title": "Total Tickets",
                        "value": str(len(tickets)),
                        "color": "bg-gradient-to-b from-blue-500 via-blue-600 to-gray-700",
                    },
                    {
                        "title": "Open",
                        "value": str(open_tickets),
                        "color": "bg-gradient-to-b from-green-400 via-green-500 to-gray-700",
                    },
                    {
                        "title": "In Progress",
                        "value": str(in_progress_tickets),
                        "color": "bg-gradient-to-b from-orange-400 via-orange-500 to-gray-700",
                    },
                    {
                        "title": "Critical Open",
                        "value": str(critical_tickets),
                        "color": "bg-gradient-to-b from-red-500 via-red-600 to-gray-800",
                    },
                ],
                "total": len(tickets),
                "open": open_tickets,
                "inProgress": in_progress_tickets,
                "critical": critical_tickets,
            },
            "insights": build_insights(db),
            "activities": build_activities(db),
        },
    }

# ==================== DASHBOARD STATS ====================
@router.get("/dashboard/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get basic dashboard statistics"""
    
    total_tickets = db.query(Ticket).count()
    active_tickets = db.query(Ticket).filter(Ticket.status.in_(["Open", "InProgress"])).count()
    in_progress_tickets = db.query(Ticket).filter(Ticket.status == "InProgress").count()
    completed_tickets = db.query(Ticket).filter(Ticket.status.in_(["Completed", "Resolved"])).count()
    
    total_users = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).count()
    active_users = db.query(User).filter(
        User.role == "user",
        User.is_online == True
    ).count()
    total_admins = db.query(User).filter(User.role.in_(["admin", "super_admin", "superadmin"])).count()
    
    unread_notifications = db.query(AdminNotification).filter(
        AdminNotification.is_read == False
    ).count()
    
    return {
        "total_tickets": total_tickets,
        "active_tickets": active_tickets,
        "in_progress_tickets": in_progress_tickets,
        "completed_tickets": completed_tickets,
        "total_users": total_users,
        "active_users": active_users,
        "total_admins": total_admins,
        "unread_notifications": unread_notifications
    }


@router.get("/operational-summary")
def get_operational_summary(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Live daily counts shared by the admin dashboards."""
    return collect_operational_summary(db)


@router.post("/reports/send-weekly-summary")
def send_weekly_summary_now(current_admin: User = Depends(get_current_admin)):
    """Send the Excel operational report immediately to active super admins."""
    if (current_admin.role or "").lower() != "super_admin":
        raise HTTPException(status_code=403, detail="Only a super admin can send this report")
    try:
        recipients = send_weekly_report_to_super_admins()
    except (RuntimeError, OSError, smtplib.SMTPException) as exc:
        raise HTTPException(status_code=502, detail=f"Report email failed: {exc}") from exc
    return {"message": "Monday-Friday Excel report sent successfully", "recipients": recipients}

# ==================== USER MANAGEMENT ENDPOINTS ====================
@router.get("/users")
def get_users(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
    page: int = 1,
    limit: int = 10,
    search: Optional[str] = None,
    role: Optional[str] = None,
    department: Optional[str] = None,
):
    """Get all users with pagination, search and filter"""
    
    query = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    )

    if search:
        query = query.filter(
            (User.full_name.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%"))
        )

    if role:
        query = query.filter(User.role == role)

    if department:
        query = query.filter(User.department == department)

    total = query.count()
    offset = (page - 1) * limit
    users = query.order_by(desc(User.created_at)).offset(offset).limit(limit).all()

    return {
        "users": [
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "department": u.department,
                "role": u.role,
                "is_active": u.is_active,
                "is_online": u.is_online,
                "last_login_at": utc_timestamp(u.last_login_at),
                "created_at": u.created_at,
                "profile_picture": u.profile_picture,
            }
            for u in users
        ],
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "pages": (total + limit - 1) // limit if total > 0 else 0
        }
    }

@router.get("/users/count/active")
def get_active_users_count(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get count of active users"""
    
    active_users = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"]),
        User.is_online == True
    ).count()
    
    return {"count": active_users}

@router.get("/users/count/total")
def get_total_users_count(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get total number of users"""
    
    total_users = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).count()
    
    return {"count": total_users}

@router.get("/users/count/roles")
def get_users_by_role_count(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get user count by role"""
    
    users_by_role = db.query(
        User.role, 
        func.count(User.id).label('count')
    ).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).group_by(User.role).all()
    
    return {
        "roles": [
            {
                "role": r.role,
                "count": r.count
            }
            for r in users_by_role
        ]
    }

@router.get("/users/stats")
def get_users_stats(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Get comprehensive user statistics"""
    total = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).count()

    active = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"]),
        User.is_active == True,
    ).count()

    inactive = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"]),
        User.is_active == False,
    ).count()

    online = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"]),
        User.is_online == True,
    ).count()
    
    week_ago = datetime.utcnow() - timedelta(days=7)
    new_users = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"]),
        User.created_at >= week_ago
    ).count()

    users_by_role = db.query(
        User.role, 
        func.count(User.id).label('count')
    ).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).group_by(User.role).all()

    return {
        "total": total,
        "active": active,
        "inactive": inactive,
        "online": online,
        "new_users_7days": new_users,
        "by_role": [
            {
                "role": r.role,
                "count": r.count
            }
            for r in users_by_role
        ]
    }

@router.get("/users/recent")
def get_recent_users(
    limit: int = 5,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get recently joined users"""
    
    users = db.query(User).filter(
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).order_by(
        desc(User.created_at)
    ).limit(limit).all()
    
    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "department": user.department,
            "profile_picture": user.profile_picture,
            "is_online": user.is_online,
            "created_at": user.created_at,
        }
        for user in users
    ]

@router.get("/users/{user_id}")
def get_user_details(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get detailed user information"""
    
    user = db.query(User).filter(
        User.id == user_id,
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "department": user.department,
        "profile_picture": user.profile_picture,
        "is_active": user.is_active,
        "is_online": user.is_online,
        "last_login_at": utc_timestamp(user.last_login_at),
        "created_at": user.created_at,
        "two_factor_enabled": getattr(user, 'two_factor_enabled', False),
    }

@router.put("/users/{user_id}")
def update_user(
    user_id: int,
    data: AdminUpdateProfileRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update user details"""
    
    user = db.query(User).filter(
        User.id == user_id,
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    existing_user = db.query(User).filter(
        User.email == data.email,
        User.id != user_id
    ).first()
    
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already in use")
    
    user.full_name = data.full_name
    user.email = data.email
    db.commit()
    db.refresh(user)
    
    return {
        "message": "User updated successfully",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "department": user.department
        }
    }

@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Delete a user"""
    
    if current_admin.role not in ["super_admin", "superadmin"]:
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can delete users"
        )
    
    user = db.query(User).filter(
        User.id == user_id,
        User.role.notin_(["admin", "super_admin", "superadmin"])
    ).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    db.delete(user)
    db.commit()
    
    return {"message": "User deleted successfully"}

# ==================== ROLE MANAGEMENT ENDPOINTS ====================
@router.get("/roles")
def get_roles(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get all roles from the roles table for dropdown selection."""
    roles = db.query(Role).filter(
        Role.is_admin == False
    ).order_by(Role.name).all()
    
    return [
        {
            "id": r.id,
            "role_name": r.name,
            "description": r.description
        }
        for r in roles
    ]

@router.post("/roles/sync-from-master")
def sync_roles_from_master(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Sync roles from role_master table to roles table."""
    if current_admin.role not in ["super_admin", "superadmin"]:
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can sync roles"
        )
    
    master_roles = db.query(RoleMaster).filter(
        RoleMaster.is_active == True
    ).all()
    
    created = []
    skipped = []
    
    for master_role in master_roles:
        existing = db.query(Role).filter(
            func.lower(Role.name) == func.lower(master_role.role_name)
        ).first()
        
        if not existing:
            new_role = Role(
                name=master_role.role_name,
                description=f"Synced from role_master: {master_role.role_name}",
                is_admin=False
            )
            db.add(new_role)
            created.append(master_role.role_name)
        else:
            skipped.append(master_role.role_name)
    
    db.commit()
    
    modules = db.query(Module).all()
    for role_name in created:
        role = db.query(Role).filter(
            func.lower(Role.name) == func.lower(role_name)
        ).first()
        if role:
            for module in modules:
                existing_perm = db.query(RolePermission).filter(
                    RolePermission.role_id == role.id,
                    RolePermission.module_id == module.id
                ).first()
                if not existing_perm:
                    new_perm = RolePermission(
                        role_id=role.id,
                        module_id=module.id,
                        is_enabled=False
                    )
                    db.add(new_perm)
            db.commit()
    
    return {
        "message": "Roles synced successfully",
        "created": created,
        "skipped": skipped,
        "total_created": len(created),
        "total_skipped": len(skipped)
    }

@router.post("/roles")
def create_role(
    data: RoleCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Create a new role"""
    if current_admin.role not in ["super_admin", "superadmin"]:
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can create roles"
        )
    
    existing = db.query(RoleMaster).filter(
        RoleMaster.role_name == data.role_name
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Role already exists"
        )

    role = RoleMaster(role_name=data.role_name)
    db.add(role)
    db.commit()
    db.refresh(role)

    return {
        "message": "Role created successfully",
        "role_id": role.id,
        "role_name": role.role_name
    }

@router.put("/roles/{role_id}")
def update_role(
    role_id: int,
    data: RoleUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update a role"""
    if current_admin.role not in ["super_admin", "superadmin"]:
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can update roles"
        )
    
    role = db.query(RoleMaster).filter(
        RoleMaster.id == role_id
    ).first()

    if not role:
        raise HTTPException(
            status_code=404,
            detail="Role not found"
        )

    existing = db.query(RoleMaster).filter(
        RoleMaster.role_name == data.role_name,
        RoleMaster.id != role_id
    ).first()
    
    if existing:
        raise HTTPException(
            status_code=400,
            detail="Role name already exists"
        )

    role.role_name = data.role_name
    db.commit()

    return {
        "message": "Role updated successfully",
        "role_id": role.id,
        "role_name": role.role_name
    }

@router.delete("/roles/{role_id}")
def delete_role(
    role_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Soft delete a role"""
    if current_admin.role not in ["super_admin", "superadmin"]:
        raise HTTPException(
            status_code=403,
            detail="Only Super Admin can delete roles"
        )
    
    role = db.query(RoleMaster).filter(
        RoleMaster.id == role_id
    ).first()

    if not role:
        raise HTTPException(
            status_code=404,
            detail="Role not found"
        )

    role.is_active = False
    db.commit()

    return {
        "message": "Role deleted successfully",
        "role_id": role.id
    }


# ==================== SYSTEM SETTINGS ENDPOINTS ====================
def validate_smtp_hostname(value: str) -> str:
    hostname = value.strip()
    if not hostname:
        raise ValueError("SMTP Host is required")
    try:
        ipaddress.ip_address(hostname)
        return hostname
    except ValueError:
        if re.fullmatch(r"[0-9.]+", hostname):
            raise ValueError("Enter a valid SMTP hostname or IP address")
    if len(hostname) > 253 or "@" in hostname or "://" in hostname:
        raise ValueError("Enter a valid SMTP hostname or IP address")
    labels = hostname.split(".")
    if any(not re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?", label) for label in labels):
        raise ValueError("Enter a valid SMTP hostname or IP address")
    return hostname.lower()


def validate_smtp_port_number(value: str) -> str:
    port = value.strip()
    if not port:
        raise ValueError("SMTP Port is required")
    if not port.isdigit() or not 1 <= int(port) <= 65534:
        raise ValueError("SMTP Port must be a whole number between 1 and 65534")
    return str(int(port))


def validate_from_email_address(value: str) -> str:
    email = value.strip()
    if not email:
        raise ValueError("From Email Address is required")
    email_pattern = re.compile(
        r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@"
        r"(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+"
        r"[A-Za-z]{2,63}"
    )
    if len(email) > 254 or not email_pattern.fullmatch(email):
        raise ValueError("Enter a valid From Email Address")
    return email.lower()


def validate_session_timeout(value) -> int:
    """Accept only whole-number hours from 1 to 24, without coercing symbols."""
    if isinstance(value, bool) or not isinstance(value, (int, str)):
        raise ValueError("Session Timeout must be a whole number of hours")
    if isinstance(value, str) and (not value or any(char not in "0123456789" for char in value)):
        raise ValueError("Session Timeout must be a whole number of hours")
    try:
        timeout = int(value)
    except ValueError:
        raise ValueError("Session Timeout must be a whole number of hours")
    if timeout < 1 or timeout > 24:
        raise ValueError("Session Timeout must be between 1 and 24 hours")
    return timeout


def validate_retention_period(value) -> int:
    """Return a positive data-retention period, expressed as whole days."""
    try:
        numeric_retention = float(value)
    except (TypeError, ValueError):
        raise ValueError("Data Retention must be a whole number of days")

    if isinstance(value, bool) or not numeric_retention.is_integer():
        raise ValueError("Data Retention must be a whole number of days")

    retention = int(numeric_retention)
    if retention < 1:
        raise ValueError("Data Retention must be greater than zero")
    return retention


class AdminSettingsUpdate(BaseModel):
    orgName: str
    timezone: str
    defaultLanguage: str
    maintenanceMode: bool
    twoFactor: bool
    sso: bool
    sessionTimeout: int = Field(ge=1, le=24)
    auditLogging: bool
    emailAlerts: bool
    slaBreach: bool
    aiAnomaly: bool
    weeklySummary: bool
    autoRetry: bool
    debugMode: bool
    retention: int = Field(ge=1)
    backupFrequency: str
    compression: bool
    smtpHost: str
    smtpPort: str
    fromAddress: str

    @field_validator("sessionTimeout", mode="before")
    @classmethod
    def validate_session_timeout_hours(cls, value) -> int:
        return validate_session_timeout(value)

    @field_validator("retention", mode="before")
    @classmethod
    def validate_data_retention_days(cls, value) -> int:
        return validate_retention_period(value)

    @field_validator("orgName")
    @classmethod
    def validate_org_name(cls, value: str) -> str:
        normalized_value = value.strip()
        if not normalized_value:
            raise ValueError("Organization Name is required")
        allowed_punctuation = {" ", ".", "'", "&", "-"}
        if any(
            not (character.isalnum() or character in allowed_punctuation)
            for character in normalized_value
        ):
            raise ValueError(
                "Organization Name can only contain letters, numbers, spaces, periods, "
                "apostrophes, ampersands, and hyphens"
            )
        return normalized_value

    @field_validator("smtpHost")
    @classmethod
    def validate_smtp_host(cls, value: str) -> str:
        return validate_smtp_hostname(value)

    @field_validator("smtpPort")
    @classmethod
    def validate_smtp_port(cls, value: str) -> str:
        return validate_smtp_port_number(value)

    @field_validator("fromAddress")
    @classmethod
    def validate_from_address(cls, value: str) -> str:
        return validate_from_email_address(value)


class SecuritySettingsUpdate(BaseModel):
    twoFactor: bool
    sso: bool
    sessionTimeout: int = Field(ge=1, le=24)
    auditLogging: bool

    @field_validator("sessionTimeout", mode="before")
    @classmethod
    def validate_session_timeout_hours(cls, value) -> int:
        return validate_session_timeout(value)


class TwoFactorSettingUpdate(BaseModel):
    enabled: bool


class IntegrationSettingsUpdate(BaseModel):
    autoRetry: bool
    debugMode: bool


class StorageSettingsUpdate(BaseModel):
    retention: int = Field(ge=1)
    backupFrequency: str
    compression: bool

    @field_validator("retention", mode="before")
    @classmethod
    def validate_data_retention_days(cls, value) -> int:
        return validate_retention_period(value)


class EmailSettingsUpdate(BaseModel):
    smtpHost: str
    smtpPort: str
    fromAddress: str

    @field_validator("smtpHost")
    @classmethod
    def validate_smtp_host(cls, value: str) -> str:
        return validate_smtp_hostname(value)

    @field_validator("smtpPort")
    @classmethod
    def validate_smtp_port(cls, value: str) -> str:
        return validate_smtp_port_number(value)

    @field_validator("fromAddress")
    @classmethod
    def validate_from_address(cls, value: str) -> str:
        return validate_from_email_address(value)


def get_or_create_admin_settings(db: Session) -> AdminSettings:
    settings = db.query(AdminSettings).first()
    if settings is None:
        settings = AdminSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def serialize_admin_settings(settings: AdminSettings) -> dict:
    return {
        "general": {
            "orgName": settings.org_name,
            "timezone": settings.timezone,
            "defaultLanguage": settings.default_language,
            "maintenanceMode": settings.maintenance_mode,
        },
        "security": {
            "twoFactor": settings.two_factor_enabled,
            "sso": settings.sso_enabled,
            "sessionTimeout": str(settings.session_timeout_hours),
            "auditLogging": settings.audit_logging_enabled,
        },
        "notifications": {
            "emailAlerts": settings.notif_email_alerts,
            "slaBreach": settings.notif_sla_breach,
            "aiAnomaly": settings.notif_ai_anomaly,
            "weeklySummary": settings.notif_weekly_summary,
        },
        "integrations": {
            "autoRetry": settings.integration_auto_retry,
            "debugMode": settings.integration_debug_mode,
        },
        "storage": {
            "retention": str(settings.data_retention_days),
            "backupFrequency": settings.backup_frequency,
            "compression": settings.data_compression_enabled,
        },
        "email": {
            "smtpHost": settings.smtp_host,
            "smtpPort": settings.smtp_port,
            "fromAddress": settings.from_address,
        },
    }


@router.get("/settings")
def get_all_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    return serialize_admin_settings(get_or_create_admin_settings(db))


@router.put("/settings")
def update_all_settings(
    data: AdminSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    settings = get_or_create_admin_settings(db)
    settings.org_name = data.orgName
    settings.timezone = data.timezone
    settings.default_language = data.defaultLanguage
    settings.maintenance_mode = data.maintenanceMode
    settings.two_factor_enabled = data.twoFactor
    settings.sso_enabled = data.sso
    settings.session_timeout_hours = int(data.sessionTimeout)
    settings.audit_logging_enabled = data.auditLogging
    settings.notif_email_alerts = data.emailAlerts
    settings.notif_sla_breach = data.slaBreach
    settings.notif_ai_anomaly = data.aiAnomaly
    settings.notif_weekly_summary = data.weeklySummary
    settings.integration_auto_retry = data.autoRetry
    settings.integration_debug_mode = data.debugMode
    settings.data_retention_days = int(data.retention)
    settings.backup_frequency = data.backupFrequency
    settings.data_compression_enabled = data.compression
    settings.smtp_host = data.smtpHost
    settings.smtp_port = data.smtpPort
    settings.from_address = data.fromAddress
    db.commit()
    db.refresh(settings)
    return {"message": "Settings updated successfully", **serialize_admin_settings(settings)}


@router.get("/settings/storage-usage")
def get_settings_storage_usage(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    def summed_text_bytes(model, *columns) -> int:
        expression = sum((func.coalesce(func.length(column), 0) for column in columns), 0)
        return int(db.query(func.coalesce(func.sum(expression + 64), 0)).select_from(model).scalar() or 0)

    def directory_bytes(*directories: Path) -> int:
        total = 0
        for directory in directories:
            if not directory.exists():
                continue
            for file_path in directory.rglob("*"):
                if file_path.is_file():
                    try:
                        total += file_path.stat().st_size
                    except OSError:
                        continue
        return total

    def format_bytes(byte_count: int) -> str:
        if byte_count < 1024:
            return f"{byte_count} B"
        if byte_count < 1024 ** 2:
            return f"{byte_count / 1024:.2f} KB"
        if byte_count < 1024 ** 3:
            return f"{byte_count / (1024 ** 2):.2f} MB"
        return f"{byte_count / (1024 ** 3):.2f} GB"

    execution_bytes = summed_text_bytes(
        ExecutionLog,
        ExecutionLog.title,
        ExecutionLog.description,
        ExecutionLog.execution_status,
        ExecutionLog.execution_time,
    ) + summed_text_bytes(
        WorkflowExecutionLog,
        WorkflowExecutionLog.status,
        WorkflowExecutionLog.error_message,
    )
    audit_bytes = summed_text_bytes(
        UserActivityLog,
        UserActivityLog.action_type,
        UserActivityLog.description,
    )
    attachment_bytes = directory_bytes(BASE_DIR / "ticket_uploads", BASE_DIR / "uploads")

    usage_sources = [
        ("Execution Logs", execution_bytes, 10, "bg-[#8B5CF6]"),
        ("Audit Trails", audit_bytes, 5, "bg-[#6366F1]"),
        ("Attachments", attachment_bytes, 20, "bg-[#3B82F6]"),
    ]
    return {
        "usage": [
            {
                "label": label,
                "usedBytes": used_bytes,
                "capacityBytes": capacity_gb * 1024 ** 3,
                "current": used_bytes / (1024 ** 3),
                "total": capacity_gb,
                "displayUsed": format_bytes(used_bytes),
                "displayTotal": f"{capacity_gb} GB",
                "color": color,
            }
            for label, used_bytes, capacity_gb, color in usage_sources
        ],
        "updatedAt": datetime.utcnow(),
    }


@router.post("/settings/send-test-email")
def send_settings_test_email(
    data: EmailSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    admin_name = current_admin.full_name or current_admin.email
    smtp_host = data.smtpHost
    smtp_port = int(data.smtpPort)
    from_address = data.fromAddress

    try:
        send_email(
            to_email=current_admin.email,
            subject=f"Test Email from {admin_name}",
            body=(
                f"<h1>Test Email</h1><p>Hello {admin_name},</p>"
                "<p>Your Support Hub email configuration is working correctly.</p>"
                f"<p>This test was requested by <strong>{current_admin.email}</strong>.</p>"
            ),
            smtp_host=smtp_host,
            smtp_port=smtp_port,
            sender_name=admin_name,
            reply_to=from_address,
        )
    except (ValueError, OSError, smtplib.SMTPException) as exc:
        raise HTTPException(status_code=502, detail=f"Failed to send test email: {exc}") from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return {
        "message": f"Test email sent successfully to {current_admin.email}",
        "recipient": current_admin.email,
    }


@router.get("/settings/general")
def get_general_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get general system settings"""
    return {
        "organization_name": "Support Hub",
        "timezone": "UTC-5 (Eastern Time)",
        "default_language": "English (US)",
        "maintenance_mode": False
    }

@router.put("/settings/general")
def update_general_settings(
    organization_name: str = None,
    timezone: str = None,
    default_language: str = None,
    maintenance_mode: bool = None,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update general settings"""
    return {
        "message": "General settings updated successfully",
        "settings": {
            "organization_name": organization_name or "Support Hub",
            "timezone": timezone or "UTC-5 (Eastern Time)",
            "default_language": default_language or "English (US)",
            "maintenance_mode": maintenance_mode or False
        }
    }

@router.get("/settings/security")
def get_security_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get security settings"""
    settings = get_or_create_admin_settings(db)
    return {
        "twoFactor": settings.two_factor_enabled,
        "sso": settings.sso_enabled,
        "sessionTimeout": str(settings.session_timeout_hours),
        "auditLogging": settings.audit_logging_enabled,
    }


@router.put("/settings/security/two-factor")
def update_two_factor_setting(
    data: TwoFactorSettingUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    """Persist the admin-wide 2FA requirement independently of other settings."""
    settings = get_or_create_admin_settings(db)
    settings.two_factor_enabled = data.enabled
    current_admin.two_factor_enabled = data.enabled
    current_admin.two_factor_setup_completed = data.enabled
    if not data.enabled:
        current_admin.two_factor_secret = None
    db.commit()
    db.refresh(settings)
    return {"enabled": bool(settings.two_factor_enabled)}

@router.put("/settings/security")
def update_security_settings(
    data: SecuritySettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update security settings"""
    settings = get_or_create_admin_settings(db)
    settings.two_factor_enabled = data.twoFactor
    settings.sso_enabled = data.sso
    settings.session_timeout_hours = int(data.sessionTimeout)
    settings.audit_logging_enabled = data.auditLogging
    db.commit()
    db.refresh(settings)
    return {
        "message": "Security settings updated successfully",
        "settings": {
            "twoFactor": settings.two_factor_enabled,
            "sso": settings.sso_enabled,
            "sessionTimeout": str(settings.session_timeout_hours),
            "auditLogging": settings.audit_logging_enabled,
        }
    }

@router.get("/settings/notifications")
def get_notification_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get notification settings"""
    return {
        "email_alerts": True,
        "sla_breach": True,
        "ai_anomaly": True,
        "weekly_summary": True
    }

@router.put("/settings/notifications")
def update_notification_settings(
    email_alerts: bool = None,
    sla_breach: bool = None,
    ai_anomaly: bool = None,
    weekly_summary: bool = None,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update notification settings"""
    return {
        "message": "Notification settings updated successfully",
        "settings": {
            "email_alerts": email_alerts if email_alerts is not None else True,
            "sla_breach": sla_breach if sla_breach is not None else True,
            "ai_anomaly": ai_anomaly if ai_anomaly is not None else True,
            "weekly_summary": weekly_summary if weekly_summary is not None else True
        }
    }

@router.get("/settings/integrations")
def get_integration_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get integration settings"""
    settings = get_or_create_admin_settings(db)
    logs = []
    if settings.integration_debug_mode:
        recent_logs = (
            db.query(ExecutionLog)
            .filter(ExecutionLog.title == "Slack Integration Request")
            .order_by(ExecutionLog.created_at.desc())
            .limit(50)
            .all()
        )
        logs = [
            {
                "id": log.id,
                "service": "Slack",
                "level": log.log_level,
                "status": log.execution_status,
                "details": log.description,
                "duration": log.execution_time,
                "createdAt": log.created_at,
            }
            for log in recent_logs
        ]
    return {
        "autoRetry": settings.integration_auto_retry,
        "debugMode": settings.integration_debug_mode,
        "logs": logs,
        "services": [
            {"name": "Slack", "status": "Degraded", "color": "orange"},
            {"name": "Jira", "status": "Connected", "color": "green"},
        ]
    }

@router.put("/settings/integrations")
def update_integration_settings(
    data: IntegrationSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update integration settings"""
    settings = get_or_create_admin_settings(db)
    settings.integration_auto_retry = data.autoRetry
    settings.integration_debug_mode = data.debugMode
    db.commit()
    db.refresh(settings)
    return {
        "message": "Integration settings updated successfully",
        "settings": {
            "autoRetry": settings.integration_auto_retry,
            "debugMode": settings.integration_debug_mode,
        }
    }


@router.get("/settings/integrations/logs")
def get_integration_debug_logs(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    settings = get_or_create_admin_settings(db)
    if not settings.integration_debug_mode:
        return {"debugMode": False, "logs": []}
    safe_limit = max(1, min(limit, 100))
    logs = (
        db.query(ExecutionLog)
        .filter(ExecutionLog.title == "Slack Integration Request")
        .order_by(ExecutionLog.created_at.desc())
        .limit(safe_limit)
        .all()
    )
    return {
        "debugMode": True,
        "logs": [
            {
                "id": log.id,
                "service": "Slack",
                "level": log.log_level,
                "status": log.execution_status,
                "details": log.description,
                "duration": log.execution_time,
                "createdAt": log.created_at,
            }
            for log in logs
        ],
    }

@router.put("/settings/integrations/service/{service_name}")
def update_service_integration(
    service_name: str,
    status: str,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update a specific service integration status"""
    return {
        "message": f"{service_name} integration updated successfully",
        "service": {
            "name": service_name,
            "status": status,
            "color": "green" if status == "Connected" else "orange" if status == "Degraded" else "gray"
        }
    }

@router.get("/settings/storage")
def get_storage_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get storage settings"""
    settings = get_or_create_admin_settings(db)
    storage_usage = get_settings_storage_usage(db=db, current_admin=current_admin)
    return {
        "retention": str(settings.data_retention_days),
        "backupFrequency": settings.backup_frequency,
        "compression": settings.data_compression_enabled,
        "usage": storage_usage["usage"],
        "usageUpdatedAt": storage_usage["updatedAt"],
    }

@router.put("/settings/storage")
def update_storage_settings(
    data: StorageSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update storage settings"""
    settings = get_or_create_admin_settings(db)
    settings.data_retention_days = data.retention
    settings.backup_frequency = data.backupFrequency
    settings.data_compression_enabled = data.compression
    db.commit()
    db.refresh(settings)
    return {
        "message": "Storage settings updated successfully",
        "settings": {
            "retention": str(settings.data_retention_days),
            "backupFrequency": settings.backup_frequency,
            "compression": settings.data_compression_enabled,
        }
    }

@router.get("/settings/email")
def get_email_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get email settings"""
    settings = get_or_create_admin_settings(db)
    return {
        "smtpHost": settings.smtp_host,
        "smtpPort": settings.smtp_port,
        "fromAddress": settings.from_address,
    }

@router.put("/settings/email")
def update_email_settings(
    data: EmailSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Update email settings"""
    settings = get_or_create_admin_settings(db)
    settings.smtp_host = data.smtpHost
    settings.smtp_port = data.smtpPort
    settings.from_address = data.fromAddress
    db.commit()
    db.refresh(settings)
    return {
        "message": "Email settings updated successfully",
        "settings": {
            "smtpHost": settings.smtp_host,
            "smtpPort": settings.smtp_port,
            "fromAddress": settings.from_address,
        }
    }

@router.post("/settings/email/test")
def send_test_email(
    data: EmailSettingsUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Backward-compatible route for the test-email action."""
    return send_settings_test_email(data=data, db=db, current_admin=current_admin)

@router.get("/settings/maintenance")
def get_maintenance_status(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get maintenance mode status"""
    return {"maintenance_mode": False}

@router.put("/settings/maintenance")
def toggle_maintenance_mode(
    maintenance_mode: bool,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Toggle maintenance mode"""
    return {
        "message": f"Maintenance mode {'enabled' if maintenance_mode else 'disabled'} successfully",
        "maintenance_mode": maintenance_mode
    }

@router.get("/settings/health")
def get_system_health(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Get system health status"""
    return {
        "status": "healthy",
        "uptime": "99.9%",
        "response_time": "142ms",
        "errors_24h": 0,
        "database": "connected",
        "cache": "healthy",
        "queue": "operational"
    }

# ==================== MONITORING ENDPOINTS ====================
@router.post("/monitoring/workflow-executions", response_model=WorkflowExecutionResponse, status_code=status.HTTP_201_CREATED)
def create_workflow_execution(payload: WorkflowExecutionCreate, db: Session = Depends(get_db)):
    execution = WorkflowExecution(
        workflow_name=payload.workflow_name,
        execution_status=payload.execution_status,
        execution_time_ms=payload.execution_time_ms,
        response_time_ms=payload.response_time_ms,
        started_at=datetime.utcnow(),
        completed_at=(datetime.utcnow() if payload.execution_status == "Completed" else None),
        execution_date=datetime.utcnow(),
        triggered_by=payload.triggered_by,
        project_id=payload.project_id,
        team_id=payload.team_id,
    )
    db.add(execution)
    db.commit()
    db.refresh(execution)

    return WorkflowExecutionResponse(
        id=execution.id,
        workflow_name=execution.workflow_name,
        execution_status=execution.execution_status,
        execution_time_ms=execution.execution_time_ms,
        response_time_ms=execution.response_time_ms,
        started_at=execution.started_at.strftime("%Y-%m-%d %H:%M:%S") if execution.started_at else None,
        completed_at=execution.completed_at.strftime("%Y-%m-%d %H:%M:%S") if execution.completed_at else None,
        execution_date=execution.execution_date.strftime("%Y-%m-%d %H:%M:%S") if execution.execution_date else None,
        triggered_by=execution.triggered_by,
        project_id=execution.project_id,
        team_id=execution.team_id,
    )

@router.post("/monitoring/execution-logs", response_model=ExecutionLogResponse, status_code=status.HTTP_201_CREATED)
def create_execution_log(payload: ExecutionLogCreate, db: Session = Depends(get_db)):
    if payload.workflow_execution_id is not None:
        parent = db.query(WorkflowExecution).filter(
            WorkflowExecution.id == payload.workflow_execution_id
        ).first()
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"WorkflowExecution id={payload.workflow_execution_id} not found.",
            )

    log = ExecutionLog(
        workflow_execution_id=payload.workflow_execution_id,
        title=payload.title,
        description=payload.description,
        log_level=payload.log_level,
        execution_status=payload.execution_status,
        execution_time=payload.execution_time,
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return ExecutionLogResponse(
        title=log.title,
        description=log.description or "",
        status=log.execution_status,
        execution_time=log.execution_time or "0s",
        created_at=(
            log.created_at.strftime("%Y-%m-%d %H:%M:%S")
            if log.created_at
            else datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        ),
    )

@router.get("/monitoring/summary", response_model=MonitoringSummary)
def get_monitoring_summary(db: Session = Depends(get_db)):
    try:
        total = db.query(WorkflowExecution).count()

        success_count = db.query(WorkflowExecution).filter(
            WorkflowExecution.execution_status == "Completed"
        ).count()

        success_rate = round((success_count / total) * 100, 1) if total > 0 else 0.0

        avg_resp_ms = db.query(func.avg(WorkflowExecution.response_time_ms)).scalar() or 0
        avg_resp_s = round(avg_resp_ms / 1000, 1)

        return {
            "success_rate": f"{success_rate}%",
            "average_response_time": f"{avg_resp_s}s",
            "sla_compliance": f"{success_rate}%",
            "total_executions": str(total),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compute monitoring summary: {str(exc)}",
        )

@router.get("/monitoring/workflow-completions")
def get_workflow_completions(db: Session = Depends(get_db)):
    try:
        result = (
            db.query(
                func.dayofweek(WorkflowExecution.execution_date).label("day"),
                func.sum(
                    case(
                        (WorkflowExecution.execution_status == "Completed", 1),
                        else_=0
                    )
                ).label("completed"),
                func.sum(
                    case(
                        (WorkflowExecution.execution_status == "Failed", 1),
                        else_=0
                    )
                ).label("failed"),
            )
            .filter(WorkflowExecution.execution_date.isnot(None))
            .group_by(func.dayofweek(WorkflowExecution.execution_date))
            .all()
        )

        day_order = [
            (1, "Sun"),
            (2, "Mon"),
            (3, "Tue"),
            (4, "Wed"),
            (5, "Thu"),
            (6, "Fri"),
            (7, "Sat"),
        ]

        db_lookup = {
            row.day: {
                "completed": int(row.completed or 0),
                "failed": int(row.failed or 0),
            }
            for row in result
        }

        return [
            {
                "day": day_name,
                "completed": db_lookup.get(day_num, {}).get("completed", 0),
                "failed": db_lookup.get(day_num, {}).get("failed", 0),
            }
            for day_num, day_name in day_order
        ]

    except Exception as e:
        import logging
        logging.error(f"Error in workflow-completions: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch workflow completions: {str(e)}"
        )

@router.get("/monitoring/response-time", response_model=List[ResponseTime])
def get_response_time(db: Session = Depends(get_db)):
    try:
        executions = (
            db.query(WorkflowExecution)
            .order_by(WorkflowExecution.execution_date.asc())
            .all()
        )

        return [
            {
                "time": execution.execution_date.strftime("%H:%M") if execution.execution_date else "",
                "value": execution.response_time_ms or 0,
            }
            for execution in executions
        ]
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch response time data: {str(exc)}",
        )

@router.get("/monitoring/status-overview", response_model=StatusOverview)
def get_status_overview(db: Session = Depends(get_db)):
    try:
        total = db.query(WorkflowExecution).count()

        active = db.query(WorkflowExecution).filter(
            WorkflowExecution.execution_status == "Active"
        ).count()

        inactive = db.query(WorkflowExecution).filter(
            WorkflowExecution.execution_status == "Inactive"
        ).count()

        failed = db.query(WorkflowExecution).filter(
            WorkflowExecution.execution_status == "Failed"
        ).count()

        return {
            "active": active,
            "inactive": inactive,
            "failed": failed,
            "total": total,
        }
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch status overview: {str(exc)}",
        )

@router.get("/monitoring/execution-logs", response_model=List[ExecutionLogResponse])
def get_execution_logs(db: Session = Depends(get_db)):
    try:
        logs = (
            db.query(ExecutionLog)
            .order_by(ExecutionLog.created_at.desc())
            .limit(10)
            .all()
        )

        return [
            {
                "title": log.title,
                "description": log.description or "",
                "status": log.execution_status,
                "execution_time": log.execution_time or "0s",
                "created_at": (
                    log.created_at.strftime("%Y-%m-%d %H:%M:%S")
                    if log.created_at
                    else ""
                ),
            }
            for log in logs
        ]
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch execution logs: {str(exc)}",
        )

# ==================== GLOBAL SEARCH ENDPOINT ====================
@router.get("/search")
def global_search(
    q: str = Query("", description="Search query string"),
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """
    Global search across Tickets, Products, Projects, Workflows, and Users.
    """
    query_str = (q or "").strip()
    if not query_str:
        return {"success": True, "query": "", "results": []}

    search_pattern = f"%{query_str}%"
    results = []

    # 1. Search Tickets
    try:
        ticket_query = db.query(Ticket).filter(
            (Ticket.issue_title.ilike(search_pattern)) |
            (Ticket.description.ilike(search_pattern)) |
            (Ticket.department.ilike(search_pattern)) |
            (Ticket.project.ilike(search_pattern)) |
            (cast(Ticket.id, String).ilike(search_pattern))
        ).limit(5).all()

        for t in ticket_query:
            results.append({
                "id": t.id,
                "title": f"Ticket #{t.id}: {t.issue_title}",
                "subtitle": f"Status: {t.status} | Priority: {t.priority} | Dept: {t.department or 'N/A'}",
                "category": "Tickets",
                "type": "ticket",
                "route": "/ticket"
            })
    except Exception as e:
        print("Ticket search error:", e)

    # 2. Search Products
    try:
        from fastapi_app.models.product import Product
        product_query = db.query(Product).filter(
            Product.name.ilike(search_pattern)
        ).limit(5).all()

        for p in product_query:
            results.append({
                "id": p.id,
                "title": p.name,
                "subtitle": "Product details",
                "category": "Products",
                "type": "product",
                "route": "/projects"
            })
    except Exception as e:
        print("Product search error:", e)

    # 3. Search Projects
    try:
        from fastapi_app.models.project import Project
        project_query = db.query(Project).filter(
            (Project.name.ilike(search_pattern)) |
            (Project.description.ilike(search_pattern))
        ).limit(5).all()

        for pr in project_query:
            results.append({
                "id": pr.id,
                "title": pr.name,
                "subtitle": f"Project | Status: {pr.status}",
                "category": "Products & Projects",
                "type": "project",
                "route": "/projects"
            })
    except Exception as e:
        print("Project search error:", e)

    # 4. Search Workflows
    try:
        workflow_query = db.query(Workflow).filter(
            (Workflow.name.ilike(search_pattern)) |
            (Workflow.description.ilike(search_pattern))
        ).limit(5).all()

        for w in workflow_query:
            results.append({
                "id": w.id,
                "title": w.name,
                "subtitle": f"Workflow | Status: {w.status}",
                "category": "Workflows",
                "type": "workflow",
                "route": "/work"
            })
    except Exception as e:
        print("Workflow search error:", e)

    # 5. Search Users
    try:
        user_query = db.query(User).filter(
            (User.full_name.ilike(search_pattern)) |
            (User.email.ilike(search_pattern)) |
            (User.role.ilike(search_pattern))
        ).limit(5).all()

        for u in user_query:
            results.append({
                "id": u.id,
                "title": u.full_name or u.email,
                "subtitle": f"User | Role: {u.role or 'User'} ({u.email})",
                "category": "Users",
                "type": "user",
                "route": "/users"
            })
    except Exception as e:
        print("User search error:", e)

    return {
        "success": True,
        "query": query_str,
        "results": results
    }


# ==================== ANALYTICS ENDPOINTS ====================
@router.get("/analytics/cards", response_model=AnalyticsCards)
def get_analytics_cards(db: Session = Depends(get_db), current_admin: User = Depends(get_current_admin)):
    """Get analytics cards data"""
    try:
        # Get counts to check if data exists
        total_perf = db.query(TeamPerformance).count()
        total_sla = db.query(SLARecord).count()
        
        # Default values if no data exists
        avg_sla = 0.0
        avg_res = 0.0
        total_res = 0
        avg_csat = 0.0
        
        if total_sla > 0:
            avg_sla = db.query(func.avg(SLARecord.compliance_percentage)).scalar() or 0.0
            
        if total_perf > 0:
            avg_res = db.query(func.avg(TeamPerformance.average_resolution_time)).scalar() or 0.0
            total_res = db.query(func.sum(TeamPerformance.tickets_resolved)).scalar() or 0
            avg_csat = db.query(func.avg(TeamPerformance.csat_score)).scalar() or 0.0
        
        return {
            "sla_compliance": round(avg_sla, 1),
            "average_resolution": round(avg_res, 1),
            "total_resolved": int(total_res),
            "average_csat": round(avg_csat, 1)
        }
    except Exception as exc:
        import logging
        logging.error(f"Error in analytics cards: {str(exc)}", exc_info=True)
        # Return default values instead of 500 error
        return {
            "sla_compliance": 0.0,
            "average_resolution": 0.0,
            "total_resolved": 0,
            "average_csat": 0.0
        }


@router.get("/analytics/sla-trend", response_model=List[SLATrend])
def get_sla_trend(db: Session = Depends(get_db)):
    try:
        records = db.query(SLARecord).order_by(SLARecord.created_at.asc()).all()
        return [
            {
                "week": r.period,
                "compliance_percentage": r.compliance_percentage
            }
            for r in records
        ]
    except Exception as exc:
        import logging
        logging.error(f"Error in SLA trend: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch SLA trend: {str(exc)}"
        )

@router.get("/analytics/overall-sla", response_model=OverallSLA)
def get_overall_sla(db: Session = Depends(get_db), current_admin: User = Depends(get_current_admin)):
    """Get overall SLA"""
    try:
        avg = db.query(func.avg(SLARecord.compliance_percentage)).scalar()
        
        if avg is None:
            return {
                "compliance": 0.0,
                "target": 90.0,
                "status": "No Data"
            }
        
        return {
            "compliance": round(avg, 1),
            "target": 90.0,
            "status": "On Track" if avg >= 90 else "Needs Improvement"
        }
    except Exception as exc:
        import logging
        logging.error(f"Error in overall SLA: {str(exc)}", exc_info=True)
        return {
            "compliance": 0.0,
            "target": 90.0,
            "status": "No Data"
        }

@router.get("/analytics/resolution-time", response_model=List[ResolutionTime])
def get_resolution_time(db: Session = Depends(get_db)):
    try:
        perfs = db.query(TeamPerformance).order_by(TeamPerformance.average_resolution_time.asc()).all()
        return [
            {
                "agent_name": p.agent_name,
                "average_resolution_time": p.average_resolution_time
            }
            for p in perfs
        ]
    except Exception as exc:
        import logging
        logging.error(f"Error in resolution time: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch resolution time: {str(exc)}"
        )

@router.get("/analytics/ticket-volume", response_model=List[TicketVolume])
def get_ticket_volume(db: Session = Depends(get_db)):
    try:
        vols = db.query(TicketAnalytics).order_by(TicketAnalytics.created_at.asc()).all()
        return [
            {
                "month": v.month,
                "low": v.low_priority,
                "medium": v.medium_priority,
                "high": v.high_priority
            }
            for v in vols
        ]
    except Exception as exc:
        import logging
        logging.error(f"Error in ticket volume: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch ticket volume: {str(exc)}"
        )

@router.get("/analytics/team-comparison", response_model=List[TeamComparison])
def get_team_comparison(db: Session = Depends(get_db)):
    try:
        perfs = db.query(TeamPerformance).order_by(TeamPerformance.tickets_resolved.desc()).all()
        return [
            {
                "agent_name": p.agent_name,
                "tickets_resolved": p.tickets_resolved,
                "average_resolution": p.average_resolution_time,
                "csat": p.csat_score,
                "performance": get_performance_label(p.performance_rating)
            }
            for p in perfs
        ]
    except Exception as exc:
        import logging
        logging.error(f"Error in team comparison: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch team comparison: {str(exc)}"
        )

@router.post("/analytics/sla-records", response_model=SLARecordResponse, status_code=status.HTTP_201_CREATED)
def create_sla_record(payload: SLARecordCreate, db: Session = Depends(get_db)):
    try:
        new_record = SLARecord(
            team_id=payload.team_id,
            compliance_percentage=payload.compliance_percentage,
            resolution_time_hours=payload.resolution_time_hours,
            period=payload.period,
        )
        db.add(new_record)
        db.commit()
        db.refresh(new_record)
        return new_record
    except Exception as exc:
        db.rollback()
        import logging
        logging.error(f"Failed to create SLA Record: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create SLA Record: {str(exc)}",
        )

@router.post("/analytics/team-performance", response_model=TeamPerformanceResponse, status_code=status.HTTP_201_CREATED)
def create_team_performance(payload: TeamPerformanceCreate, db: Session = Depends(get_db)):
    try:
        new_perf = TeamPerformance(
            user_id=payload.user_id,
            agent_name=payload.agent_name,
            tickets_resolved=payload.tickets_resolved,
            average_resolution_time=payload.average_resolution_time,
            csat_score=payload.csat_score,
            performance_rating=payload.performance_rating,
        )
        db.add(new_perf)
        db.commit()
        db.refresh(new_perf)
        return new_perf
    except Exception as exc:
        db.rollback()
        import logging
        logging.error(f"Failed to create Team Performance: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create Team Performance: {str(exc)}",
        )

@router.post("/analytics/ticket-analytics", response_model=TicketAnalyticsResponse, status_code=status.HTTP_201_CREATED)
def create_ticket_analytics(payload: TicketAnalyticsCreate, db: Session = Depends(get_db)):
    try:
        new_ticket = TicketAnalytics(
            month=payload.month,
            low_priority=payload.low_priority,
            medium_priority=payload.medium_priority,
            high_priority=payload.high_priority,
        )
        db.add(new_ticket)
        db.commit()
        db.refresh(new_ticket)
        return new_ticket
    except Exception as exc:
        db.rollback()
        import logging
        logging.error(f"Failed to create Ticket Analytics: {str(exc)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create Ticket Analytics: {str(exc)}",
        )
from sqlalchemy import desc
from fastapi_app.models.ticket import TicketAssignment
@router.get("/dashboard/admin-tickets")
def get_admin_tickets(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    """Return every ticket an admin can manage, with reporter and assignee details."""

    tickets = (
        db.query(Ticket)
        .order_by(desc(Ticket.created_at))
        .all()
    )

    result = []

    for ticket in tickets:
        # 1. Fetch the REPORTER (the person who created the ticket in Ticket.user_id)
        reporter_obj = None
        if ticket.user_id:
            reporter = db.query(User).filter(User.id == ticket.user_id).first()
            if reporter:
                reporter_obj = {
                    "id": reporter.id,
                    "full_name": reporter.full_name,
                    "email": reporter.email,
                    "role": reporter.role,
                    "profile_picture": reporter.profile_picture
                }

        # 2. Fetch the ASSIGNEE from the TicketAssignment table
        assignee_obj = None
        assignment = (
            db.query(TicketAssignment)
            .filter(TicketAssignment.ticket_id == ticket.id)
            .order_by(desc(TicketAssignment.created_at))
            .first()
        )
        
        if assignment and assignment.user_id:
            assignee = db.query(User).filter(User.id == assignment.user_id).first()
            if assignee:
                assignee_obj = {
                    "id": assignee.id,
                    "full_name": assignee.full_name,
                    "email": assignee.email,
                    "role": assignee.role,
                    "profile_picture": assignee.profile_picture
                }

        result.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "description": ticket.description,
            "priority": ticket.priority,
            "status": ticket.status,
            "department": ticket.department,
            "project": ticket.project,
            "screenshot": ticket.screenshot,
            "attachments": [attachment.filename for attachment in ticket.attachments],
            "created_at": ticket.created_at,
            "updated_at": ticket.updated_at,
            "user_id": ticket.user_id,                 # Reporter ID
            "created_by": reporter_obj,                # Full Reporter object
            "assigned_engineer": assignee_obj          # Full Assignee object
        })

    return {
        "success": True,
        "total": len(result),
        "tickets": result
    }
