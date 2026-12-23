from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from datetime import datetime, timedelta
from fastapi_app.core.database import get_db
from fastapi_app.models.ticket import Ticket, DraftTicket, TicketAssignment, TicketComment, TicketFeedback, TicketAttachment
from fastapi_app.models.user import User
from fastapi.responses import FileResponse
from fastapi_app.models.user_notification import Notification
from fastapi_app.models.user_activity_log import UserActivityLog
from fastapi_app.models.ticket_history import TicketHistory
from fastapi_app.models.admin_notification import AdminNotification
from fastapi_app.models.orchestration import OrchestrationLog, OrchestrationStep, OrchestrationEvent
try:
    import psutil
except ImportError:
    psutil = None
from fastapi import Request
from fastapi_app.models.department import Department
from fastapi_app.models.project import Project
from fastapi_app.models.project_team import ProjectTeam 
from fastapi_app.models.team import Team  
from fastapi_app.models.team_member import TeamMember  
from fastapi_app.routes.auth import get_current_user
from fastapi import UploadFile, File, Form
from pydantic import BaseModel
from typing import Optional, List
from typing import Literal
from uuid import uuid4
import shutil
import os
import re
import traceback
import unicodedata
from html import escape
from fastapi_app.services.email_service import EmailService
from fastapi_app.models.ai_insights import AIAssignmentLog, AISettings, AIRoutingRule
from fastapi_app.models.role_permission import Role
from fastapi_app.models.workflow import Workflow
from fastapi_app.core.permissions import module_permission_status, require_permission

# ✅ FIXED: Import WorkflowEngine from workflow_executors
try:
    from fastapi_app.models.workflow_executors import WorkflowEngine
except ImportError as e:
    print(f"⚠️ Error importing WorkflowEngine: {e}")
    # Fallback: define a minimal WorkflowEngine class
    class WorkflowEngine:
        def __init__(self, db):
            self.db = db
            self.context = {}
            self.workflow_id = None
        
        def execute_workflow(self, workflow, ticket_data=None, workflow_id=None):
            print(f"⚠️ Using fallback WorkflowEngine for: {workflow.get('name', 'Unnamed')}")
            return {
                "status": "completed",
                "execution_id": 9999,
                "steps": 1,
                "results": [{"status": "fallback"}]
            }


SENIORITY_TIERS_FOR_PRIORITY = {
    "critical": ["senior"],
    "high":     ["senior"],
    "medium":   ["mid", "senior"],
    "low":      ["junior", "mid"],
}

def _seniority_of(role):
    r = (role or "").lower()
    if re.search(r"\b(senior|sr|lead|principal|architect)\b", r):
        return "senior"
    if re.search(r"\b(junior|jr|intern|trainee|fresher)\b", r):
        return "junior"
    return "mid"

def _pick_by_seniority(candidates, priority):
    """Return (eligible_users, tier_used) for this ticket priority."""
    prio = (priority or "medium").strip().lower()
    tiers = SENIORITY_TIERS_FOR_PRIORITY.get(prio, ["mid"])
    for tier in tiers:
        matched = [u for u in candidates if _seniority_of(u.role) == tier]
        if matched:
            return matched, tier
    return [], tiers[0]

def _send_assignment_email(assignee, ticket, department, project, priority):
    try:
        if getattr(assignee, "notif_email", True) is False:
            print(f"   ℹ️ Email skipped - {assignee.email} has email notifications disabled")
            return
        if not assignee.email:
            print("   ⚠️ Email skipped - assignee has no email address")
            return

        is_admin = (assignee.role or "").lower() in ("admin", "super_admin")
        if is_admin:
            base = os.getenv("ADMIN_FRONTEND_URL", os.getenv("FRONTEND_URL", "http://localhost:5174"))
            url = f"{base}/admin/ticket"
        else:
            base = os.getenv("USER_FRONTEND_URL", "http://localhost:5173")
            url = f"{base}/ticket/{ticket.id}"

        body = f"""
        <h2>📋 Ticket Assigned to You</h2>
        <p><strong>Ticket ID:</strong> #{ticket.id}</p>
        <p><strong>Title:</strong> {escape(ticket.issue_title or '')}</p>
        <p><strong>Department:</strong> {escape(department or '')}</p>
        <p><strong>Project:</strong> {escape(project or 'Not specified')}</p>
        <p><strong>Priority:</strong> {escape(priority or '')}</p>
        <p><a href="{url}" class="button">View Ticket</a></p>
        """

        result = EmailService().send_email(
            to_email=assignee.email,
            subject=f"Ticket Assigned: {ticket.issue_title}",
            body=body,
            ticket_id=ticket.id,
        )
        ok = bool(result) and (result.get("success", True) if isinstance(result, dict) else True)
        print(f"   {'✅ Email sent to' if ok else '❌ Email service reported failure for'} {assignee.email}: {result if not ok else ''}")
    except Exception as e:
        print(f"   ❌ Assignment email failed: {e}")


MIN_TITLE_WORDS = 1
MIN_DESCRIPTION_WORDS = 3

_PLACEHOLDER_TEXTS = {
    "test", "testing", "tests", "test test", "trial", "sample", "dummy", "demo",
    "temp", "temporary", "asdf", "asdfgh", "qwerty", "abc", "abcd", "xyz",
    "random", "blah", "blah blah", "lorem ipsum", "none", "nothing", "nil",
    "null", "undefined", "na", "n a", "no", "yes", "ok", "okay", "hi", "hello",
    "hey", "help", "issue", "problem", "ticket", "title", "description", "text",
}

# Real technical abbreviations that legitimately contain no vowels.
_ALLOWED_NO_VOWEL_WORDS = {
    "html", "http", "https", "ctrl", "sftp", "smtp", "smtps", "dhcp", "ntfs",
    "mssql", "pgsql", "xlsx", "pptx", "grpc", "sshd", "vpns",
}

_KEYBOARD_ROWS = ("qwertyuiop", "asdfghjkl", "zxcvbnm")
_VOWELS = set("aeiouy")

_CJK_RE = re.compile("[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]")


def _extract_words(text):
    """Split text into words of letters/combining marks. Unicode-aware, so Hindi,
    Telugu etc. (which use combining vowel signs) are kept intact."""
    words, current = [], []
    for ch in text:
        if unicodedata.category(ch)[0] in ("L", "M"):
            current.append(ch)
        elif current:
            words.append("".join(current))
            current = []
    if current:
        words.append("".join(current))
    return words


def _is_gibberish_word(word):
    """Heuristic for keyboard-mash. Only plain Latin words are judged;
    words in other scripts are always accepted."""
    if len(word) < 4 or not re.fullmatch(r"[A-Za-z]+", word):
        return False
    lower = word.lower()
    if lower in _ALLOWED_NO_VOWEL_WORDS:
        return False
    if any(lower in row or lower in row[::-1] for row in _KEYBOARD_ROWS):
        return True                                  
    if len(word) <= 4 and word.isupper():
        return False                                  
    if not (set(lower) & _VOWELS):
        return True                                  
    if re.search(r"[^aeiouy]{6,}", lower):
        return True                                  
    if re.search(r"(.)\1{3,}", lower):
        return True                                   
    if re.fullmatch(r"(.{2,3})\1{2,}", lower):
        return True                                   
    return False


def validate_meaningful_text(value, label, min_words=1):
    """Return an error message if `value` is not meaningful text, else None."""
    text = (value or "").strip()
    words = _extract_words(text)
    real_words = [w for w in words if len(w) >= 2]

    if not any(len(w) >= 3 for w in real_words):
        return f"{label} must contain at least one real word"

    if " ".join(w.lower() for w in words) in _PLACEHOLDER_TEXTS:
        return f"{label} is too generic. Please describe the actual issue"

    if len(real_words) < min_words and not _CJK_RE.search(text):
        return f"{label} must contain at least {min_words} word{'s' if min_words > 1 else ''}"

    lowered = [w.lower() for w in real_words]
    if len(lowered) >= 3 and len(set(lowered)) / len(lowered) <= 0.34:
        return f"{label} repeats the same words. Please describe the issue clearly"

    gibberish = [w for w in real_words if _is_gibberish_word(w)]
    if gibberish and len(gibberish) * 2 >= len(real_words):
        return f'{label} contains text that does not look meaningful ("{gibberish[0]}")'

    return None


def validate_ticket_text(issue_title=None, description=None):
    """Strip and validate a ticket title and/or description.
    Pass None to skip a field. Raises HTTP 400 with a user-friendly message."""
    if issue_title is not None:
        issue_title = issue_title.strip()
        if not issue_title:
            raise HTTPException(status_code=400, detail="Issue title cannot be empty")
        if len(issue_title) < 3:
            raise HTTPException(status_code=400, detail="Issue title must be at least 3 characters long")
        error = validate_meaningful_text(issue_title, "Issue title", MIN_TITLE_WORDS)
        if error:
            print(f"❌ {error}: {issue_title}")
            raise HTTPException(status_code=400, detail=error)

    if description is not None:
        description = description.strip()
        if not description:
            raise HTTPException(status_code=400, detail="Description cannot be empty")
        if len(description) < 5:
            raise HTTPException(status_code=400, detail="Description must be at least 5 characters long")
        error = validate_meaningful_text(description, "Description", MIN_DESCRIPTION_WORDS)
        if error:
            print(f"❌ {error}: {description}")
            raise HTTPException(status_code=400, detail=error)

    return issue_title, description



ALLOWED_ATTACHMENT_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf", ".mp4"}
ATTACHMENT_FORMATS_LABEL = "JPEG, PNG, PDF, and MP4"


def _attachment_signature_ok(ext, header):
    """Check the file's real content (magic bytes), not just its name, so a
    renamed .exe/.gif/.zip cannot pass as .png/.pdf/.mp4."""
    if ext in (".jpg", ".jpeg"):
        return header.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".pdf":
        return b"%PDF-" in header[:1024]
    if ext == ".mp4":
        return header[4:8] == b"ftyp"
    return False


def validate_attachment_upload(upload):
    """Raise HTTP 400 unless `upload` is a real JPEG, PNG, PDF or MP4 file."""
    name = os.path.basename(upload.filename or "")
    ext = os.path.splitext(name)[1].lower()

    if ext not in ALLOWED_ATTACHMENT_EXTENSIONS:
        print(f"❌ Unsupported attachment rejected: {name}")
        raise HTTPException(
            status_code=400,
            detail=f'Unsupported file format: "{name}". Supported formats: {ATTACHMENT_FORMATS_LABEL}.'
        )

    header = upload.file.read(1024)
    upload.file.seek(0)
    if not _attachment_signature_ok(ext, header):
        print(f"❌ Attachment content does not match its extension: {name}")
        raise HTTPException(
            status_code=400,
            detail=f'Unsupported file format: "{name}" is not a valid {ext.lstrip(".").upper()} file. '
                   f'Supported formats: {ATTACHMENT_FORMATS_LABEL}.'
        )


router = APIRouter(prefix="/tickets", tags=["Ticket Management"])


ADMIN_DEPARTMENTS = [
    "admin query",
    "admin",
    "management",
    "administration",
    "it admin",
    "billing"
]


DEFAULT_PRIORITY_RULES = {
    "Critical": {"auto_assign": True, "sla_hours": 1, "queue_type": "immediate"},
    "High": {"auto_assign": True, "sla_hours": 4, "queue_type": "priority"},
    "Medium": {"auto_assign": True, "sla_hours": 8, "queue_type": "standard"},
    "Low": {"auto_assign": True, "sla_hours": 24, "queue_type": "standard"},
}


def validate_department_project_team(
    db: Session,
    department: str,
    project: Optional[str],
    team_id: Optional[int] = None,
):
    
    selected_team = None

    if team_id:
        selected_team = db.query(Team).filter(Team.id == team_id).first()
        if not selected_team:
            raise HTTPException(status_code=404, detail=f"Team with ID {team_id} not found")

        if selected_team.department and selected_team.department.strip().lower() != department.strip().lower():
            raise HTTPException(
                status_code=400,
                detail=f"Team '{selected_team.team_name}' belongs to the {selected_team.department} department"
            )
        print(f"ℹ️ Ticket routed to team '{selected_team.team_name}' (ID: {selected_team.id})")
        return selected_team

    
    if project:
        proj_for_team = db.query(Project).filter(Project.name == project).first()
        resolved_team = None
        if proj_for_team:
            project_team_link = db.query(ProjectTeam).filter(
                ProjectTeam.project_id == proj_for_team.id
            ).first()
            if project_team_link:
                resolved_team = db.query(Team).filter(Team.id == project_team_link.team_id).first()

        if not resolved_team:
            resolved_team = db.query(Team).filter(Team.project == project).first()
        if not resolved_team:
            resolved_team = db.query(Team).filter(
                func.lower(Team.project) == func.lower(project)
            ).first()

        if not resolved_team:
            print(f"❌ No team is linked to project '{project}' - cannot verify department "
                  f"'{department}' against a project team")
            raise HTTPException(
                status_code=400,
                detail=f"Department '{department}' does not exist in this project team"
            )

        team_member_has_department = db.query(TeamMember).join(
            User, User.id == TeamMember.user_id
        ).filter(
            TeamMember.team_id == resolved_team.id,
            User.department == department
        ).first()

        if not team_member_has_department:
            print(f"❌ Department '{department}' does not exist in project team '{resolved_team.team_name}'")
            raise HTTPException(
                status_code=400,
                detail=f"Department '{department}' does not exist in this project team"
            )
        print(f"ℹ️ Department '{department}' verified against project team '{resolved_team.team_name}' (ID: {resolved_team.id})")
        selected_team = resolved_team

    return selected_team


def get_effective_priority_rule(db: Session, priority: str):
    
    rule = db.query(AIRoutingRule).filter(
        func.lower(AIRoutingRule.priority) == str(priority).lower()
    ).first()
    if rule:
        return rule

    defaults = DEFAULT_PRIORITY_RULES.get(str(priority).title())
    if not defaults:
        return None

    class _DefaultRule:
        def __init__(self, priority, auto_assign, sla_hours, queue_type):
            self.priority = priority
            self.auto_assign = auto_assign
            self.sla_hours = sla_hours
            self.queue_type = queue_type

    return _DefaultRule(priority, defaults["auto_assign"], defaults["sla_hours"], defaults["queue_type"])

@router.get("/permissions")
def get_ticket_permissions(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
):
    return module_permission_status(db, current_user, "Ticket Management")

# ==================== SCHEMAS ====================
class CommentRequest(BaseModel):
    comment: str
    mention_ids: List[int] = []

class StatusUpdate(BaseModel):
    status: Literal["Pending", "Open", "InProgress", "Completed"] = "Pending"

def validate_ticket_tag(tag):
    tag = (tag or "").strip()
    if len(tag) > 50 or (tag and not re.fullmatch(r"[a-zA-Z0-9#]+", tag)):
        raise HTTPException(422, "Tag must be at most 50 characters and contain only letters, numbers, and #")
    return tag or None


class DraftCreate(BaseModel):
    department: Optional[str] = None
    project: Optional[str] = None
    priority: Optional[str] = None
    issue_title: Optional[str] = None
    description: Optional[str] = None
    tag: Optional[str] = None
    screenshot: Optional[str] = None

class UserResponse(BaseModel):
    id: int
    email: str
    role: str

    class Config:
        from_attributes = True

class TicketCreate(BaseModel):
    department: str 
    project: str  
    priority: str
    issue_title: str
    description: str

class ReporterTicketUpdate(BaseModel):
    department: str
    project: Optional[str] = None
    team_id: Optional[int] = None
    priority: str
    issue_title: str
    description: str
    remove_attachments: List[str] = []
    

class FeedbackIn(BaseModel):
    ticket_id: int
    rating: int
    comments: str


@router.get("/team-options")
def get_department_team_options(
    department: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    
    query = db.query(Team).filter(Team.department.isnot(None), Team.department != "")

    if department and department.strip():
        query = query.filter(func.lower(Team.department) == department.strip().lower())

    result = []
    for team in query.order_by(Team.team_name).all():
        members_count = db.query(TeamMember).filter(TeamMember.team_id == team.id).count()
        if members_count == 0:
            continue
        result.append({
            "team_id": team.id,
            "team_name": team.team_name,
            "department": team.department,
            "team_color": team.team_color,
            "members_count": members_count,
        })

    return result


# ==================== CREATE TICKET - WORKFLOW DRIVEN + AUTO-ASSIGNMENT ====================
@router.post("")
def create_ticket(
    department: str = Form(...),
    project: str = Form(None),  # Changed to optional
    team_id: Optional[int] = Form(None),  # Optional: a team created by department
    priority: str = Form(...),
    issue_title: str = Form(...),
    description: str = Form(...),
    tag: Optional[str] = Form(None),
    screenshot: UploadFile = File(None),
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("Ticket Management", "create", allow_user_panel=True)),
):
    print("=" * 60)
    print("CREATE TICKET API HIT")
    print(f"CURRENT USER: {current_user.email} (ID: {current_user.id}, Role: {current_user.role})")
    print(f"Department: {department}, Project: {project}")
    print(f"Priority: {priority}, Title: {issue_title}")
    print("=" * 60)

    # ========== DUPLICATE PREVENTION ==========
    # Check if user already created a ticket with the exact same title
    existing_ticket = db.query(Ticket).filter(
        Ticket.user_id == current_user.id,
        Ticket.issue_title == issue_title.strip()
    ).first()

    if existing_ticket:
        print(f"⚠️ Duplicate ticket detected for user {current_user.id} - Ticket #{existing_ticket.id}")
        raise HTTPException(
            status_code=409,
            detail=f"Duplicate ticket detected. You already created a ticket with this title: '{issue_title}'"
        )

    # ========== VALIDATE ISSUE TITLE + DESCRIPTION (incl. meaningful-text checks) ==========
    issue_title, description = validate_ticket_text(issue_title, description)

    user_id = current_user.id

    # Verify department exists
    dept = db.query(Department).filter(Department.department_name == department).first()
    if not dept:
        print(f"❌ Department '{department}' not found!")
        raise HTTPException(status_code=404, detail=f"Department '{department}' not found")

    # ========== VERIFY PROJECT EXISTS (ONLY IF PROVIDED) ==========
    if project:
        # Verify project exists
        proj = db.query(Project).filter(Project.name == project).first()
        if not proj:
            print(f"❌ Project '{project}' not found!")
            raise HTTPException(status_code=404, detail=f"Project '{project}' not found")

        if proj.status != "Active":
            raise HTTPException(
                status_code=400,
                detail=f"Project '{project}' is inactive and cannot accept new tickets"
            )
    else:
        # Project is optional - set default or handle accordingly
        project = None  # or you can set a default value
        print("ℹ️ No project provided - ticket created without project")

    # ========== VERIFY TEAM / DEPARTMENT-IN-PROJECT-TEAM ==========
    # Shared with submit_draft() so a draft can't skip this check and get
    # created (and silently left unassigned) via a different code path.
    selected_team = validate_department_project_team(db, department, project, team_id)

    # Keep the first filename for existing clients, and persist every attachment.
    uploaded_files = ([screenshot] if screenshot and screenshot.filename else [])
    uploaded_files += [file for file in (attachments or []) if file.filename]
    for upload in uploaded_files:
        validate_attachment_upload(upload)
    stored_filenames = []
    upload_dir = os.path.join("fastapi_app", "ticket_uploads")
    if uploaded_files:
        os.makedirs(upload_dir, exist_ok=True)
    for upload in uploaded_files:
        extension = os.path.splitext(upload.filename)[1].lower()
        unique_filename = f"ticket_{user_id}_{uuid4().hex}{extension}"
        with open(os.path.join(upload_dir, unique_filename), "wb") as buffer:
            shutil.copyfileobj(upload.file, buffer)
        stored_filenames.append(unique_filename)
    stored_filename = stored_filenames[0] if stored_filenames else None

    # CREATE TICKET
    new_ticket = Ticket(
        user_id=user_id,
        department=department,
        project=project,  # This can now be None
        team_id=selected_team.id if selected_team else None,
        priority=priority,
        issue_title=issue_title,
        tag=validate_ticket_tag(tag),
        description=description,
        screenshot=stored_filename,
        status="Pending",
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )

    new_ticket.attachments = [TicketAttachment(filename=name) for name in stored_filenames]
    db.add(new_ticket)
    db.commit()
    db.refresh(new_ticket)
    print(f"✅ Ticket #{new_ticket.id} created successfully in database")

    assignment_created = False
    assigned_engineer_name = None
    assigned_engineer_id = None
    is_admin_department = False

    # ========== MANUAL AUTO-ASSIGNMENT (fallback logic, only called if workflow fails) ==========
    def run_manual_autoassign():
       
        nonlocal is_admin_department
        created = False
        eng_name = None
        eng_id = None

        try:
            print("\n" + "=" * 60)
            print("🔍 STARTING MANUAL AUTO-ASSIGNMENT (workflow fallback)")
            print(f"📌 Ticket #{new_ticket.id} Details:")
            print(f"   - Project: {project if project else 'Not specified'}")
            print(f"   - Department: {department}")
            print(f"   - Priority: {priority}")
            print("=" * 60)

          
            ai_settings = db.query(AISettings).first()
            confidence_threshold = (ai_settings.confidence_threshold if ai_settings else 0) or 0

            if ai_settings and not ai_settings.auto_assignment:
                print("   ⛔ Auto-Assignment is disabled in AI Insights settings")
                print("   → Leaving ticket unassigned for manual routing")
                return False, None, None

            def _confidence_ok(confidence_score):
                return True

            is_admin_department = any(
                admin_dept.lower() in department.lower() for admin_dept in ADMIN_DEPARTMENTS
            )

            if is_admin_department:
                print(f"\n📌 ADMIN DEPARTMENT DETECTED: {department}")
                print("   → Assigning to least-loaded admin/super_admin")

                admin_users = db.query(User).filter(
                    User.role.in_(["admin", "super_admin"])
                ).all()

                if admin_users:
                    print(f"✅ Found {len(admin_users)} admin/super_admin users")

                    admin_loads = []
                    for admin_user in admin_users:
                        active_count = db.query(TicketAssignment).join(
                            Ticket, Ticket.id == TicketAssignment.ticket_id
                        ).filter(
                            TicketAssignment.user_id == admin_user.id,
                            Ticket.status.in_(["Pending", "InProgress"])
                        ).count()

                        admin_loads.append({"user": admin_user, "active_count": active_count})
                        print(f"   - {admin_user.full_name} ({admin_user.role}): {active_count} active tickets")

                    admin_loads.sort(key=lambda x: x["active_count"])
                    selected_admin = admin_loads[0]["user"]

                    print(f"\n✅ SELECTED: {selected_admin.full_name} with {admin_loads[0]['active_count']} active tickets")

                    if _confidence_ok(95):  
                        assignment = TicketAssignment(
                            ticket_id=new_ticket.id,
                            user_id=selected_admin.id,
                            assigned_by=current_user.id,
                            created_at=datetime.utcnow()
                        )
                        db.add(assignment)

                        ai_log = AIAssignmentLog(
                            ticket_id=new_ticket.id,
                            ticket_category=f"Admin: {department}",
                            assigned_agent=selected_admin.email,
                            confidence_score=95,
                            reason=f"Workflow did not complete - fallback assigned to least-loaded admin for {department} department",
                            assignment_method="AI",
                            was_reassigned=False,
                            created_at=datetime.utcnow()
                        )
                        db.add(ai_log)
                        db.commit()

                        created = True
                        eng_name = selected_admin.full_name
                        eng_id = selected_admin.id

                        print(f"\n✅ Ticket #{new_ticket.id} ASSIGNED to Admin: {selected_admin.full_name}")

                        try:
                            admin_notification = Notification(
                                user_id=selected_admin.id,
                                message=f"New admin ticket '#{new_ticket.id}' - '{issue_title}' has been assigned to you.\nDepartment: {department}\nProject: {project if project else 'Not specified'}\nPriority: {priority}",
                                is_read=False,
                                created_at=datetime.utcnow()
                            )
                            db.add(admin_notification)
                            db.commit()
                            print(f"🔔 Notification sent to {selected_admin.full_name}")
                            _send_assignment_email(selected_admin, new_ticket, department, project, priority)
                        except Exception as e:
                            print(f"⚠️ Notification failed: {str(e)}")
                else:
                    print("❌ No admin/super_admin users found in system!")

            else:
                print(f"\n📌 SUPPORT DEPARTMENT DETECTED: {department}")
                print("   → Assigning to least-loaded engineer in matching team")

                print("\n📌 STEP 1: Finding Team assigned to Project...")
                team = None

                if selected_team:
                    # A team was picked directly on the ticket form (department team)
                    team = selected_team
                    print(f"✅ Team chosen on ticket form: '{team.team_name}' (ID: {team.id})")

                # Only try to find team if project exists
                elif project:
                    project_obj = db.query(Project).filter(Project.name == project).first()

                    if project_obj:
                        print(f"✅ Found project: {project_obj.name} (ID: {project_obj.id})")

                        project_team = db.query(ProjectTeam).filter(
                            ProjectTeam.project_id == project_obj.id
                        ).first()

                        if project_team:
                            team = db.query(Team).filter(Team.id == project_team.team_id).first()
                            if team:
                                print(f"✅ Found Team via ProjectTeam: '{team.team_name}' (ID: {team.id})")

                    if not team:
                        print("⚠️ No team found via ProjectTeam, searching by project name...")
                        team = db.query(Team).filter(Team.project == project).first()

                        if team:
                            print(f"✅ Found Team with matching project name: '{team.team_name}' (ID: {team.id})")

                    if not team:
                        print("⚠️ No exact match, searching case-insensitive...")
                        team = db.query(Team).filter(
                            func.lower(Team.project) == func.lower(project)
                        ).first()

                        if team:
                            print(f"✅ Found Team with case-insensitive match: '{team.team_name}' (ID: {team.id})")

                    if not team:
                        print(f"❌ No team found for project '{project}'")
                        print("   Available teams with projects:")
                        teams_with_projects = db.query(Team).filter(Team.project.isnot(None)).all()
                        for t in teams_with_projects:
                            print(f"   - {t.team_name} -> Project: {t.project}")
                else:
                    print("ℹ️ No project provided - skipping team assignment")
                    print("   Assignment will be done based on department only")

                if team:
                    print(f"✅ Using Team: '{team.team_name}' (ID: {team.id})")

                    print(f"\n📌 STEP 2: Finding members in Team '{team.team_name}' with Department: {department}...")

                    team_members = db.query(TeamMember).filter(
                        TeamMember.team_id == team.id
                    ).all()
                    team_member_ids = [tm.user_id for tm in team_members]

                    if not team_member_ids:
                        print(f"⚠️ No members found in team '{team.team_name}'")
                    else:
                        dept_members = db.query(User).filter(
                            User.id.in_(team_member_ids),
                            func.lower(User.department) == department.lower(),
                            ~User.role.in_(["admin", "super_admin"])
                        ).all()

                        print(f"✅ Found {len(dept_members)} members in Team with Department: {department}")
                        for member in dept_members:
                            print(f"   - {member.full_name} (Role: {member.role})")

                        if not dept_members:
                            print(f"⚠️ No members of department '{department}' in team '{team.team_name}' "
                                  f"- NOT assigning to other departments, leaving unassigned")

                        if dept_members:
                            dept_members, tier = _pick_by_seniority(dept_members, priority)
                            if dept_members:
                                print(f"   🎯 Priority '{priority}' -> {tier} level: {[m.full_name for m in dept_members]}")
                            else:
                                print(f"   ⛔ Priority '{priority}' needs a {tier}-level engineer but none available - leaving unassigned")

                        if dept_members:
                            print("\n📌 STEP 3: Load balancing - checking active tickets...")

                            engineer_loads = []
                            for engineer in dept_members:
                                active_count = db.query(TicketAssignment).join(
                                    Ticket, Ticket.id == TicketAssignment.ticket_id
                                ).filter(
                                    TicketAssignment.user_id == engineer.id,
                                    Ticket.status.in_(["Pending", "InProgress"])
                                ).count()

                                engineer_loads.append({"engineer": engineer, "active_count": active_count})
                                print(f"   - {engineer.full_name}: {active_count} active tickets")

                            engineer_loads.sort(key=lambda x: (x["active_count"], x["engineer"].id))
                            selected_engineer = engineer_loads[0]["engineer"]

                            print(f"\n✅ SELECTED: {selected_engineer.full_name} with {engineer_loads[0]['active_count']} active tickets")

                            if _confidence_ok(95): 
                                assignment = TicketAssignment(
                                    ticket_id=new_ticket.id,
                                    user_id=selected_engineer.id,
                                    assigned_by=current_user.id,
                                    created_at=datetime.utcnow()
                                )
                                db.add(assignment)

                                ai_log = AIAssignmentLog(
                                    ticket_id=new_ticket.id,
                                    ticket_category=department,
                                    assigned_agent=selected_engineer.email,
                                    confidence_score=95,
                                    reason="Workflow did not complete - fallback assigned to least-loaded engineer based on load balancing",
                                    assignment_method="AI",
                                    was_reassigned=False,
                                    created_at=datetime.utcnow()
                                )
                                db.add(ai_log)
                                db.commit()

                                created = True
                                eng_name = selected_engineer.full_name
                                eng_id = selected_engineer.id

                                print(f"\n✅ Ticket #{new_ticket.id} ASSIGNED to {selected_engineer.full_name}")

                                try:
                                    engineer_notification = Notification(
                                        user_id=selected_engineer.id,
                                        message=f"New ticket '#{new_ticket.id}' - '{issue_title}' has been assigned to you.\nDepartment: {department}\nProject: {project if project else 'Not specified'}\nPriority: {priority}",
                                        is_read=False,
                                        created_at=datetime.utcnow()
                                    )
                                    db.add(engineer_notification)
                                    db.commit()
                                    print(f"🔔 Notification sent to {selected_engineer.full_name}")
                                    _send_assignment_email(selected_engineer, new_ticket, department, project, priority)
                                except Exception as e:
                                    print(f"⚠️ Notification failed: {str(e)}")
                        else:
                            print("❌ No suitable engineers found")
                else:
                    # If no team found, assign to any available engineer in the department
                    print(f"\n📌 No team found, looking for engineers in department: {department}")
                    dept_engineers = db.query(User).filter(
                        func.lower(User.department) == department.lower(),
                        ~User.role.in_(["admin", "super_admin"])
                    ).all()

                    if dept_engineers:
                        print(f"✅ Found {len(dept_engineers)} engineers in department: {department}")
                        for eng in dept_engineers:
                            print(f"   - {eng.full_name} (Role: {eng.role})")

                        dept_engineers, tier = _pick_by_seniority(dept_engineers, priority)
                        if dept_engineers:
                            print(f"   🎯 Priority '{priority}' -> {tier} level: {[e.full_name for e in dept_engineers]}")
                        else:
                            print(f"   ⛔ Priority '{priority}' needs a {tier}-level engineer but none available - leaving unassigned")

                        # Load balancing
                        engineer_loads = []
                        for engineer in dept_engineers:
                            active_count = db.query(TicketAssignment).join(
                                Ticket, Ticket.id == TicketAssignment.ticket_id
                            ).filter(
                                TicketAssignment.user_id == engineer.id,
                                Ticket.status.in_(["Pending", "InProgress"])
                            ).count()

                            engineer_loads.append({"engineer": engineer, "active_count": active_count})
                            print(f"   - {engineer.full_name}: {active_count} active tickets")

                        engineer_loads.sort(key=lambda x: (x["active_count"], x["engineer"].id))
                        selected_engineer = engineer_loads[0]["engineer"]

                        print(f"\n✅ SELECTED: {selected_engineer.full_name} with {engineer_loads[0]['active_count']} active tickets")

                        if _confidence_ok(80):  
                            assignment = TicketAssignment(
                                ticket_id=new_ticket.id,
                                user_id=selected_engineer.id,
                                assigned_by=current_user.id,
                                created_at=datetime.utcnow()
                            )
                            db.add(assignment)

                            ai_log = AIAssignmentLog(
                                ticket_id=new_ticket.id,
                                ticket_category=department,
                                assigned_agent=selected_engineer.email,
                                confidence_score=80,
                                reason="No team found - assigned to least-loaded engineer in department",
                                assignment_method="AI",
                                was_reassigned=False,
                                created_at=datetime.utcnow()
                            )
                            db.add(ai_log)
                            db.commit()

                            created = True
                            eng_name = selected_engineer.full_name
                            eng_id = selected_engineer.id

                            print(f"\n✅ Ticket #{new_ticket.id} ASSIGNED to {selected_engineer.full_name}")

                            try:
                                engineer_notification = Notification(
                                    user_id=selected_engineer.id,
                                    message=f"New ticket '#{new_ticket.id}' - '{issue_title}' has been assigned to you.\nDepartment: {department}\nProject: {project if project else 'Not specified'}\nPriority: {priority}",
                                    is_read=False,
                                    created_at=datetime.utcnow()
                                )
                                db.add(engineer_notification)
                                db.commit()
                                print(f"🔔 Notification sent to {selected_engineer.full_name}")
                                _send_assignment_email(selected_engineer, new_ticket, department, project, priority)
                            except Exception as e:
                                print(f"⚠️ Notification failed: {str(e)}")
                    else:
                        print(f"❌ No engineers found in department: {department}")

        except Exception as e:
            print(f"\n❌ Manual auto-assignment failed with error: {str(e)}")
            traceback.print_exc()
            db.rollback()

        if not created:
            print("\n⚠️ MANUAL AUTO-ASSIGNMENT FAILED")
            if is_admin_department:
                print("   No admin/super_admin users found in system!")
            else:
                if not project:
                    print("   No project provided - assignment based on department only")
                else:
                    print("   Available teams with projects:")
                    teams_with_projects = db.query(Team).filter(Team.project.isnot(None)).all()
                    if teams_with_projects:
                        for t in teams_with_projects:
                            print(f"   - {t.team_name} -> Project: {t.project}")
                    else:
                        print("   No teams have projects assigned")

        return created, eng_name, eng_id

    # ========== WORKFLOW TRIGGER (runs first) ==========
    workflow_triggered = False
    workflow_execution_id = None
    workflow_status = "pending"
    workflow_executions = []

    try:
        print("\n" + "=" * 60)
        print("🔍 CHECKING FOR WORKFLOW TO TRIGGER")
        print(f"📌 Ticket #{new_ticket.id} Details:")
        print(f"   - Project: {project if project else 'Not specified'}")
        print(f"   - Department: {department}")
        print(f"   - Priority: {priority}")
        print("=" * 60)

        active_workflows = db.query(Workflow).filter(
            Workflow.status == "active",
            Workflow.trigger_type == "event_based"
        ).all()

        print(f"📋 Found {len(active_workflows)} active event-based workflows")

        if not active_workflows:
            print("⚠️ No active event-based workflows found")
            print("   Please create a workflow with trigger_type = 'event_based'")
        else:
            for wf in active_workflows:
                print(f"   - {wf.name} (ID: {wf.id})")

        matching_workflows = []

        for workflow in active_workflows:
            if not workflow.nodes:
                continue

            workflow_matched = False
            for node in workflow.nodes:
                if node.get("type") == "TRIGGER":
                    config = node.get("config", {})
                    event_type = config.get("eventType", "")
                    filter_expr = config.get("filterExpression", "")

                    if event_type in ["ticket.created", "ticket.*", "manual"]:
                        match = True
                        if filter_expr:
                            try:
                                expr = filter_expr
                                if "project" in expr:
                                    # Handle None values
                                    project_val = project if project else ""
                                    expr = expr.replace("project", f'"{project_val}"')
                                if "department" in expr:
                                    expr = expr.replace("department", f'"{department}"')
                                if "priority" in expr:
                                    expr = expr.replace("priority", f'"{priority}"')
                                match = eval(expr)
                            except Exception as e:
                                print(f"      ⚠️ Filter evaluation failed: {e}")
                                match = False
                        else:
                            print(f"       '{workflow.name}' has no filter - matches all tickets globally")

                        if match:
                            workflow_matched = True
                            break

            if workflow_matched:
                matching_workflows.append(workflow)
                print(f"   ✅ Workflow '{workflow.name}' matches ticket #{new_ticket.id}")

        print(f"\n📋 {len(matching_workflows)} workflow(s) matched ticket #{new_ticket.id}")

        if matching_workflows:
            ticket_data = {
                "id": new_ticket.id,
                "issue_title": issue_title,
                "description": description,
                "department": department,
                "project": project,  # Can be None
                "team_id": new_ticket.team_id,
                "team_name": selected_team.team_name if selected_team else None,
                "priority": priority,
                "status": "Pending",
                "user_id": user_id,
                "created_at": new_ticket.created_at.isoformat() if new_ticket.created_at else None,
                "created_by": current_user.full_name or current_user.email,
                "created_by_name": current_user.full_name or current_user.email,
                "created_by_email": current_user.email,
                "ticket_creator_email": current_user.email,
                "assigned_to": assigned_engineer_name,
                "assigned_to_id": assigned_engineer_id,
            }

            for matching_workflow in matching_workflows:
                print(f"\n🚀 Executing workflow: {matching_workflow.name}")

                try:
                    engine = WorkflowEngine(db)
                    result = engine.execute_workflow(
                        workflow={
                            "name": matching_workflow.name,
                            "nodes": matching_workflow.nodes,
                            "edges": matching_workflow.edges
                        },
                        ticket_data=ticket_data,
                        workflow_id=matching_workflow.id,
                        triggered_by_id=current_user.id
                    )

                    exec_id = result.get("execution_id")
                    exec_status = result.get("status", "completed")

                    matching_workflow.execution_count = (matching_workflow.execution_count or 0) + 1
                    matching_workflow.last_run = datetime.utcnow()

                    if exec_status == "completed":
                        matching_workflow.failed_count = matching_workflow.failed_count or 0
                    else:
                        matching_workflow.failed_count = (matching_workflow.failed_count or 0) + 1

                    matching_workflow.update_success_rate()
                    db.commit()

                    print(f"✅ Workflow execution completed: {exec_status}")
                    if exec_id and isinstance(exec_id, int):
                        print(f"   Execution ID: EX-{exec_id:04d}")
                    else:
                        print(f"   Execution ID: {exec_id or 'N/A'}")

                    workflow_executions.append({
                        "workflow_id": matching_workflow.id,
                        "workflow_name": matching_workflow.name,
                        "execution_id": exec_id,
                        "status": exec_status,
                    })

                    if not workflow_triggered:
                        workflow_triggered = True
                        workflow_execution_id = exec_id
                        workflow_status = exec_status

                except Exception as e:
                    print(f"❌ Workflow execution failed: {str(e)}")
                    traceback.print_exc()
                    workflow_executions.append({
                        "workflow_id": matching_workflow.id,
                        "workflow_name": matching_workflow.name,
                        "execution_id": None,
                        "status": "failed",
                        "error": str(e),
                    })
                    if not workflow_triggered:
                        workflow_triggered = True
                        workflow_status = "failed"

            # Overall status: "completed" only if EVERY matched workflow
            # completed successfully - so downstream manual-fallback-assignment
            # logic only kicks in if nothing actually ran to completion.
            if workflow_executions:
                all_completed = all(w["status"] == "completed" for w in workflow_executions)
                workflow_status = "completed" if all_completed else "failed"
        else:
            print("⚠️ No matching workflows found for this ticket")
            print("   Make sure you have a workflow with:")
            print("   - status = 'active'")
            print("   - trigger_type = 'event_based'")
            print("   - A TRIGGER node with eventType = 'ticket.created'")

    except Exception as e:
        print(f"⚠️ Workflow trigger check failed: {str(e)}")
        traceback.print_exc()
        workflow_status = "failed"

    existing_assignment = db.query(TicketAssignment).filter(
        TicketAssignment.ticket_id == new_ticket.id
    ).first()

    if existing_assignment:
        assigned_user = db.query(User).filter(User.id == existing_assignment.user_id).first()
        assignment_created = True
        assigned_engineer_name = assigned_user.full_name if assigned_user else None
        assigned_engineer_id = existing_assignment.user_id
        print(f"\n✅ Assignment already exists (from workflow): {assigned_engineer_name} - skipping manual auto-assignment")
    else:
        print("\n" + "=" * 60)
        if not workflow_triggered:
            print("⚠️ No workflow was triggered -> falling back to manual auto-assignment")
        elif workflow_status != "completed":
            print(f"⚠️ Workflow status was '{workflow_status}' -> falling back to manual auto-assignment")
        else:
            print("⚠️ Workflow completed but produced no valid assignment -> falling back to manual auto-assignment")
        print("=" * 60)

        assignment_created, assigned_engineer_name, assigned_engineer_id = run_manual_autoassign()

    workflow_succeeded = workflow_triggered and workflow_status == "completed"

    # ========== ORCHESTRATION LOG ==========
    def _cpu_mem():
        if psutil:
            try:
                return int(psutil.cpu_percent(interval=0.05)), int(psutil.virtual_memory().percent)
            except Exception:
                pass
        return 0, 0

    cpu_now, mem_now = _cpu_mem()

   
    if not workflow_succeeded:
        orch = OrchestrationLog(
            workflow_name="Ticket Creation - Auto-Assign & Workflow",
            status="completed" if workflow_succeeded else ("running" if workflow_triggered else "pending"),
            priority=priority.upper(),
            progress=100 if workflow_succeeded else 10,
            triggered_by_id=current_user.id,
            tickets_processed=1,
            retries=0,
            ticket_id=new_ticket.id,
            current_step="Workflow Completed" if workflow_succeeded else ("Workflow Triggered" if workflow_triggered else "Manual Fallback Assignment"),
            total_steps=1,
            current_step_number=1,
            cpu_usage=cpu_now,
            memory_usage=mem_now,
        )
        db.add(orch)
        db.commit()
        db.refresh(orch)

        def _log_event(level, message):
            db.add(OrchestrationEvent(execution_id=orch.id, level=level, message=message))

        if workflow_triggered:
            _log_event("INFO", f"Workflow triggered for ticket #{new_ticket.id}")
            _log_event("INFO", f"Execution ID: {workflow_execution_id}")
            _log_event("INFO", f"Workflow status: {workflow_status}")
        else:
            _log_event("WARN", f"No workflow triggered for ticket #{new_ticket.id}")

        if assignment_created:
            _log_event("INFO", f"Manual fallback assignment: ticket #{new_ticket.id} assigned to {assigned_engineer_name}")
        else:
            _log_event("WARN", f"Manual fallback assignment failed for ticket #{new_ticket.id}")

        db.commit()

    # ========== ADMIN NOTIFICATION ==========
    admin_notification = AdminNotification(
        title="New Ticket Created",
        message=f"Ticket #{new_ticket.id} created by {current_user.full_name or current_user.email}\nDepartment: {department}\nProject: {project if project else 'Not specified'}\nAssigned to: {assigned_engineer_name or 'Awaiting assignment'}\nWorkflow: {'Triggered - ' + workflow_status if workflow_triggered else 'Not triggered'}",
        category=department,
        type="info",
        created_at=datetime.utcnow()
    )
    db.add(admin_notification)
    db.commit()

    # ========== USER ACTIVITY LOG ==========
    log = UserActivityLog(
        user_id=current_user.id,
        ticket_id=new_ticket.id,
        action_type="create",
        description=f"Ticket '{issue_title}' created - Department: {department}, Project: {project if project else 'Not specified'}"
    )
    db.add(log)
    db.commit()

    # ========== USER NOTIFICATION ==========
    try:
        user_notification = Notification(
            user_id=current_user.id,
            message=f"Your ticket '#{new_ticket.id}' - '{issue_title}' has been created successfully.\nDepartment: {department}\nProject: {project if project else 'Not specified'}\nAssigned to: {assigned_engineer_name or 'Awaiting assignment'}\nWorkflow: {'Triggered - ' + workflow_status if workflow_triggered else 'Awaiting workflow processing'}",
            is_read=False,
            created_at=datetime.utcnow()
        )
        db.add(user_notification)
        db.commit()
    except Exception as e:
        print(f"⚠️ Notification skipped: {str(e)}")

    print("\n" + "=" * 60)
    print("🎉 TICKET CREATION COMPLETE!")
    print(f"   Ticket ID: {new_ticket.id}")
    print(f"   Department: {department}")
    print(f"   Project: {project if project else 'Not specified'}")
    print(f"   Assigned: {'Yes - ' + assigned_engineer_name if assignment_created else 'No'}")
    print(f"   Workflow: {'Triggered - ' + workflow_status if workflow_triggered else 'Not triggered'}")
    if workflow_triggered and workflow_execution_id:
        if isinstance(workflow_execution_id, int):
            print(f"   Execution ID: EX-{workflow_execution_id:04d}")
        else:
            print(f"   Execution ID: {workflow_execution_id}")
    print("=" * 60)

    return {
        "message": "Ticket created successfully",
        "ticket_id": new_ticket.id,
        "department": department,
        "project": project,  # Can be None
        "team_id": new_ticket.team_id,
        "team_name": selected_team.team_name if selected_team else None,
        "assigned": assignment_created,
        "assigned_to": assigned_engineer_name if assignment_created else None,
        "assigned_to_id": assigned_engineer_id if assignment_created else None,
        "workflow_triggered": workflow_triggered,
        "workflow_execution_id": workflow_execution_id,
        "workflow_status": workflow_status if workflow_triggered else "not_triggered",
        "workflow_executions": workflow_executions,
        "status": "Workflow triggered" if workflow_triggered else "Manual assignment applied"
    }

# ==================== GET ALL TICKETS ====================
@router.get("")
def get_tickets(
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("Ticket Management", "view", allow_user_panel=True))
):
    query = db.query(Ticket)

    # Super Admin sees all tickets
    if current_user.role == "super_admin":
        pass

    # Every user sees tickets they created plus tickets assigned to them. Do not
    # rely on exact role spelling here: admins can assign tickets to custom roles
    # and those assignments must still appear in the user's Assigned view.
    else:
        assigned_ticket_ids = db.query(TicketAssignment.ticket_id).filter(
            TicketAssignment.user_id == current_user.id
        )
        query = query.filter(or_(
            Ticket.user_id == current_user.id,
            Ticket.id.in_(assigned_ticket_ids)
        ))

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Ticket.issue_title.ilike(term),
                Ticket.description.ilike(term),
                Ticket.project.ilike(term),
                Ticket.department.ilike(term),
                Ticket.priority.ilike(term),
                Ticket.status.ilike(term)
            )
        )

    tickets = query.order_by(Ticket.created_at.desc()).all()

    result = []
    for ticket in tickets:
        creator = db.query(User).filter(User.id == ticket.user_id).first() if ticket.user_id else None
        comments_count = db.query(TicketComment).filter(
            TicketComment.ticket_id == ticket.id
        ).count()
        
        assignment = db.query(TicketAssignment).filter(
            TicketAssignment.ticket_id == ticket.id
        ).first()
        
        assigned_engineer = None
        if assignment:
            engineer = db.query(User).filter(User.id == assignment.user_id).first()
            if engineer:
                assigned_engineer = {
                    "id": engineer.id,
                    "full_name": engineer.full_name,
                    "email": engineer.email,
                    "role": engineer.role,
                    "level": getattr(engineer, 'level', None),
                    "profile_picture": engineer.profile_picture if hasattr(engineer, 'profile_picture') else None
                }
        
        assignments = db.query(TicketAssignment).filter(
            TicketAssignment.ticket_id == ticket.id
        ).all()
        
        assigned_users = []
        for a in assignments:
            user = db.query(User).filter(User.id == a.user_id).first()
            if user:
                assigned_users.append({
                    "id": user.id,
                    "full_name": user.full_name,
                    "email": user.email,
                    "role": user.role,
                })
        
        orch = db.query(OrchestrationLog).filter(
            OrchestrationLog.ticket_id == ticket.id
        ).first()
        
        result.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "tag": ticket.tag,
            "description": ticket.description,
            "priority": ticket.priority,
            "status": ticket.status,
            "department": ticket.department,
            "project": ticket.project,
            "team_id": ticket.team_id,
            "screenshot": ticket.screenshot,
            "attachments": [a.filename for a in ticket.attachments] or ([ticket.screenshot] if ticket.screenshot else []),
            "created_at": ticket.created_at,
            "updated_at": ticket.updated_at,
            "user_id": ticket.user_id,
            "created_by_name": creator.full_name if creator else "Unknown User",
            "created_by": {
                "id": creator.id if creator else None,
                "full_name": creator.full_name if creator else "Unknown User",
                "email": creator.email if creator else None,
                "role": creator.role if creator else None,
                "profile_picture": creator.profile_picture if creator else None,
            },
            "assigned_engineer": assigned_engineer,
            "assigned_users": assigned_users,
            "comments_count": comments_count,
            "has_attachment": ticket.screenshot is not None,
            "orchestration_status": orch.status if orch else None
        })
    
    return result

# ==================== GET RECENT TICKETS ====================
@router.get("/recent")
def get_recent_tickets(
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("Ticket Management", "view", allow_user_panel=True))
):
    query = db.query(Ticket).filter(Ticket.user_id == current_user.id)

    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Ticket.issue_title.ilike(term),
                Ticket.description.ilike(term),
                Ticket.project.ilike(term),
                Ticket.department.ilike(term),
                Ticket.priority.ilike(term),
                Ticket.status.ilike(term)
            )
        )

    tickets = query.order_by(Ticket.created_at.desc()).limit(10).all()

    result = []
    for ticket in tickets:
        creator = db.query(User).filter(User.id == ticket.user_id).first() if ticket.user_id else None
        result.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "tag": ticket.tag,
            "description": ticket.description,
            "priority": ticket.priority,
            "status": ticket.status,
            "department": ticket.department,
            "project": ticket.project,
            "screenshot": ticket.screenshot,
            "attachments": [a.filename for a in ticket.attachments] or ([ticket.screenshot] if ticket.screenshot else []),
            "created_at": ticket.created_at,
            "updated_at": ticket.updated_at,
            "user_id": ticket.user_id,
            "created_by_name": creator.full_name if creator else "Unknown User"
        })
    
    return result

# ==================== DRAFT ENDPOINTS ====================
@router.get("/drafts")
def get_drafts(
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("Ticket Management", "view", allow_user_panel=True))
):
    """Get all drafts for the current user"""
    try:
        if not current_user:
            raise HTTPException(status_code=401, detail="User not authenticated")
            
        drafts = db.query(DraftTicket).filter(
            DraftTicket.user_id == current_user.id
        ).order_by(DraftTicket.updated_at.desc()).all()
        
        result = []
        for draft in drafts:
            result.append({
                "id": draft.id,
                "department": draft.department,
                "project": draft.project,
                "priority": draft.priority,
                "issue_title": draft.issue_title,
                "tag": draft.tag,
                "description": draft.description,
                "screenshot": draft.screenshot,
                "created_at": draft.created_at,
                "updated_at": draft.updated_at
            })
        
        return result
    except Exception as e:
        print(f"Error fetching drafts: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/drafts")
def save_draft(
    data: DraftCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("Ticket Management", "edit", allow_user_panel=True))
):
    """Save a new draft for the current user - ONLY if it has meaningful content"""
    print("SAVE DRAFT API HIT")
    print(f"User: {current_user.email} (ID: {current_user.id})")
    
    # ========== VALIDATE DRAFT HAS CONTENT ==========
    # Check if draft has any meaningful content
    has_issue_title = data.issue_title and data.issue_title.strip()
    has_description = data.description and data.description.strip()
    has_department = data.department and data.department.strip()
    has_project = data.project and data.project.strip()
    
    # If draft is empty (only has "Untitled" or is completely empty), reject it
    if not has_issue_title and not has_description and not has_department and not has_project:
        print("❌ Cannot save empty draft - no meaningful content")
        raise HTTPException(
            status_code=400, 
            detail="Cannot save empty draft. Please add ticket information before saving."
        )
    
    # If issue_title is "Untitled Draft" or similar meaningless titles, reject
    if has_issue_title and data.issue_title.strip().lower() in ["untitled", "untitled draft", "draft", ""]:
        print(f"❌ Cannot save draft with meaningless title: {data.issue_title}")
        raise HTTPException(
            status_code=400,
            detail="Please provide a meaningful title for your draft."
        )
    
    try:
        draft = DraftTicket(
            user_id=current_user.id,
            department=data.department,
            project=data.project,
            priority=data.priority,
            issue_title=data.issue_title,
            tag=validate_ticket_tag(data.tag),
            description=data.description,
            screenshot=data.screenshot,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        
        db.add(draft)
        db.commit()
        db.refresh(draft)
        
        print(f"✅ Draft saved! ID: {draft.id}")
        
        return {
            "message": "Draft saved successfully",
            "draft_id": draft.id,
            "draft": {
                "id": draft.id,
                "department": draft.department,
                "project": draft.project,
                "priority": draft.priority,
                "issue_title": draft.issue_title,
                "tag": draft.tag,
                "description": draft.description,
                "screenshot": draft.screenshot,
                "created_at": draft.created_at,
                "updated_at": draft.updated_at
            }
        }
        
    except Exception as e:
        print(f"❌ Error saving draft: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to save draft: {str(e)}")

@router.put("/drafts/{draft_id}")
def update_draft(
    draft_id: int, 
    data: DraftCreate, 
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Update an existing draft (user must own it)"""
    try:
        draft = db.query(DraftTicket).filter(
            DraftTicket.id == draft_id,
            DraftTicket.user_id == current_user.id
        ).first()

        if not draft:
            raise HTTPException(status_code=404, detail="Draft not found or you don't have permission")

        if data.department is not None:
            draft.department = data.department
        if data.project is not None:
            draft.project = data.project
        if data.priority is not None:
            draft.priority = data.priority
        if data.issue_title is not None:
            draft.issue_title = data.issue_title
        if data.tag is not None:
            draft.tag = validate_ticket_tag(data.tag)
        if data.description is not None:
            draft.description = data.description
        if data.screenshot is not None:
            draft.screenshot = data.screenshot
        
        draft.updated_at = datetime.utcnow()

        db.commit()
        db.refresh(draft)
        
        return {
            "message": "Draft updated successfully",
            "draft": {
                "id": draft.id,
                "department": draft.department,
                "project": draft.project,
                "priority": draft.priority,
                "issue_title": draft.issue_title,
                "tag": draft.tag,
                "description": draft.description,
                "screenshot": draft.screenshot,
                "updated_at": draft.updated_at
            }
        }
    except Exception as e:
        print(f"❌ Error updating draft: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to update draft: {str(e)}")

@router.delete("/drafts/{draft_id}")
def delete_draft(
    draft_id: int, 
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Delete a draft (user must own it)"""
    try:
        draft = db.query(DraftTicket).filter(
            DraftTicket.id == draft_id,
            DraftTicket.user_id == current_user.id
        ).first()

        if not draft:
            raise HTTPException(status_code=404, detail="Draft not found or you don't have permission")

        db.delete(draft)
        db.commit()
        
        return {"message": "Draft deleted successfully"}
    except Exception as e:
        print(f"❌ Error deleting draft: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete draft: {str(e)}")

@router.post("/drafts/{draft_id}/submit")
def submit_draft(
    draft_id: int, 
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Submit a draft as a new ticket (user must own it)"""
    try:
        draft = db.query(DraftTicket).filter(
            DraftTicket.id == draft_id,
            DraftTicket.user_id == current_user.id
        ).first()

        if not draft:
            raise HTTPException(status_code=404, detail="Draft not found or you don't have permission")

        # Verify department exists
        dept = db.query(Department).filter(Department.department_name == draft.department).first()
        if not dept:
            raise HTTPException(status_code=404, detail=f"Department '{draft.department}' not found")

        # Verify project exists / is active (only if the draft has one)
        if draft.project:
            proj = db.query(Project).filter(Project.name == draft.project).first()
            if not proj:
                raise HTTPException(status_code=404, detail=f"Project '{draft.project}' not found")
            if proj.status != "Active":
                raise HTTPException(
                    status_code=400,
                    detail=f"Project '{draft.project}' is inactive and cannot accept new tickets"
                )

        
        selected_team = validate_department_project_team(db, draft.department, draft.project)
        clean_title, clean_description = validate_ticket_text(draft.issue_title or "", draft.description or "")

        ticket = Ticket(
            user_id=current_user.id, 
            department=draft.department,
            project=draft.project,
            team_id=selected_team.id if selected_team else None,
            priority=draft.priority,
            issue_title=clean_title,
            tag=validate_ticket_tag(draft.tag),
            description=clean_description,
            screenshot=draft.screenshot,
            status="Pending",
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )

        db.add(ticket)
        db.commit()
        db.refresh(ticket)

        db.delete(draft)
        db.commit()

        return {
            "message": "Draft submitted successfully",
            "ticket_id": ticket.id,
            "ticket": {
                "id": ticket.id,
                "department": ticket.department,
                "project": ticket.project,
                "priority": ticket.priority,
                "issue_title": ticket.issue_title,
                "tag": ticket.tag,
                "description": ticket.description,
                "screenshot": ticket.screenshot,
            "attachments": [a.filename for a in ticket.attachments] or ([ticket.screenshot] if ticket.screenshot else []),
                "status": ticket.status,
                "created_at": ticket.created_at
            }
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        print(f"❌ Error submitting draft: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to submit draft: {str(e)}")

# ==================== GET SINGLE TICKET ====================
@router.get("/{ticket_id}")
def get_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    creator = db.query(User).filter(User.id == ticket.user_id).first() if ticket.user_id else None
    
    assignment = db.query(TicketAssignment).filter(
        TicketAssignment.ticket_id == ticket_id
    ).first()
    
    assigned_engineer = None
    if assignment:
        engineer = db.query(User).filter(User.id == assignment.user_id).first()
        if engineer:
            assigned_engineer = {
                "id": engineer.id,
                "full_name": engineer.full_name,
                "email": engineer.email,
                "role": engineer.role,
                "level": getattr(engineer, 'level', None),
                "profile_picture": engineer.profile_picture if hasattr(engineer, 'profile_picture') else None,
            }

    orch = db.query(OrchestrationLog).filter(
        OrchestrationLog.ticket_id == ticket_id
    ).first()

    return {
        "id": ticket.id,
        "issue_title": ticket.issue_title,
        "tag": ticket.tag,
        "description": ticket.description,
        "priority": ticket.priority,
        "status": ticket.status,
        "department": ticket.department,
        "project": ticket.project,
        "screenshot": ticket.screenshot,
            "attachments": [a.filename for a in ticket.attachments] or ([ticket.screenshot] if ticket.screenshot else []),
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "user_id": ticket.user_id,
        "created_by": {
            "id": creator.id if creator else None,
            "full_name": creator.full_name if creator else "Unknown User",
            "email": creator.email if creator else None,
            "role": creator.role if creator else None,
            "profile_picture": creator.profile_picture if creator else None,
        },
        "assigned_engineer": assigned_engineer,
        "has_attachment": ticket.screenshot is not None,
        "orchestration_status": orch.status if orch else None
    }

# ==================== DELETE TICKET ====================
@router.delete("/{ticket_id}")
def delete_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    notification = Notification(
    user_id=current_user.id,
    message=(
        f"Your ticket '#{ticket.id}' - "
        f"'{ticket.issue_title}' has been deleted successfully."
    ),
    is_read=False,
    created_at=datetime.utcnow()
)

    db.add(notification)
    db.flush()

    db.query(TicketHistory).filter(TicketHistory.ticket_id == ticket_id).delete()
    db.query(TicketComment).filter(TicketComment.ticket_id == ticket_id).delete()
    db.query(TicketAssignment).filter(TicketAssignment.ticket_id == ticket_id).delete()
    db.query(UserActivityLog).filter(UserActivityLog.ticket_id == ticket_id).delete()

    db.delete(ticket)
    db.commit()

    return {"message": "Ticket deleted successfully"}

# ==================== GET TICKETS BY STATUS ====================
@router.get("/pending")
def get_pending_tickets(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    tickets = db.query(Ticket).filter(Ticket.status == "Pending").order_by(Ticket.created_at.desc()).all()
    result = []
    for ticket in tickets:
        creator = db.query(User).filter(User.id == ticket.user_id).first() if ticket.user_id else None
        result.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "tag": ticket.tag,
            "priority": ticket.priority,
            "status": ticket.status,
            "department": ticket.department,
            "project": ticket.project,
            "created_at": ticket.created_at,
            "created_by_name": creator.full_name if creator else "Unknown User"
        })
    return result

@router.get("/inprogress")
def get_inprogress_tickets(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    tickets = db.query(Ticket).filter(Ticket.status == "InProgress").order_by(Ticket.created_at.desc()).all()
    result = []
    for ticket in tickets:
        creator = db.query(User).filter(User.id == ticket.user_id).first() if ticket.user_id else None
        result.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "tag": ticket.tag,
            "priority": ticket.priority,
            "status": ticket.status,
            "department": ticket.department,
            "project": ticket.project,
            "created_at": ticket.created_at,
            "created_by_name": creator.full_name if creator else "Unknown User"
        })
    return result

@router.get("/completed")
def get_completed_tickets(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    tickets = db.query(Ticket).filter(Ticket.status == "Completed").order_by(Ticket.created_at.desc()).all()
    result = []
    for ticket in tickets:
        creator = db.query(User).filter(User.id == ticket.user_id).first() if ticket.user_id else None
        result.append({
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "tag": ticket.tag,
            "priority": ticket.priority,
            "status": ticket.status,
            "department": ticket.department,
            "project": ticket.project,
            "created_at": ticket.created_at,
            "created_by_name": creator.full_name if creator else "Unknown User"
        })
    return result

# ==================== DOWNLOAD ATTACHMENT ====================
@router.get("/{ticket_id}/download")
def download_attachment(
    ticket_id: int,
    filename: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    
    if not ticket:
        raise HTTPException(status_code=404, detail="File not found")
    
    available = [a.filename for a in ticket.attachments] or [ticket.screenshot]
    comment_attachments = db.query(TicketComment).filter(
        TicketComment.ticket_id == ticket_id,
        TicketComment.attachment.isnot(None)
    ).all()
    available += [comment.attachment for comment in comment_attachments]
    available = [filename for filename in available if filename]
    if not available:
        raise HTTPException(status_code=404, detail="File not found")
    selected_filename = filename or ticket.screenshot
    if selected_filename not in available:
        raise HTTPException(status_code=404, detail="File not found")
    file_path = os.path.join("fastapi_app", "ticket_uploads", selected_filename)
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(
        path=file_path,
        filename=selected_filename,
        media_type='application/octet-stream',
        headers={
            "Content-Disposition": f"attachment; filename={selected_filename}"
        }
    )

# ==================== TICKET COUNTS ====================
@router.get("/tickets-count")
def get_ticket_counts(
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    pending = db.query(Ticket).filter(Ticket.status == "Pending").count()
    inprogress = db.query(Ticket).filter(Ticket.status == "InProgress").count()
    completed = db.query(Ticket).filter(Ticket.status == "Completed").count()
    total = db.query(Ticket).count()

    return {
        "pending": pending,
        "inprogress": inprogress,
        "completed": completed,
        "total": total
    }

# ==================== UPDATE TICKET ====================
@router.put("/{ticket_id}/reporter-edit")
def reporter_edit_ticket(
    ticket_id: int,
    department: str = Form(...),
    project: Optional[str] = Form(None),
    team_id: Optional[int] = Form(None),
    priority: str = Form(...),
    issue_title: str = Form(...),
    description: str = Form(...),
    tag: Optional[str] = Form(None),
    remove_attachments: Optional[List[str]] = Form(None),
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user),
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if ticket.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the ticket creator can edit this ticket")

    issue_title, description = validate_ticket_text(issue_title, description)
    for upload in attachments or []:
        if upload.filename:
            validate_attachment_upload(upload)

    requested_removals = set(remove_attachments or [])
    removed_filenames = set()
    if requested_removals:
        current_attachments = db.query(TicketAttachment).filter(
            TicketAttachment.ticket_id == ticket.id,
            TicketAttachment.filename.in_(requested_removals),
        ).all()
        for attachment in current_attachments:
            removed_filenames.add(attachment.filename)
            db.delete(attachment)
        if ticket.screenshot in requested_removals:
            removed_filenames.add(ticket.screenshot)
            ticket.screenshot = None

    ticket.tag = validate_ticket_tag(tag)
    ticket.department = department
    ticket.project = project
    ticket.team_id = team_id
    ticket.priority = priority
    ticket.issue_title = issue_title
    ticket.description = description
    ticket.updated_at = datetime.utcnow()

    upload_dir = os.path.join("fastapi_app", "ticket_uploads")
    for upload in attachments or []:
        if not upload.filename:
            continue
        extension = os.path.splitext(os.path.basename(upload.filename))[1].lower()
        filename = f"ticket_{current_user.id}_{uuid4().hex}{extension}"
        os.makedirs(upload_dir, exist_ok=True)
        with open(os.path.join(upload_dir, filename), "wb") as buffer:
            shutil.copyfileobj(upload.file, buffer)
        db.add(TicketAttachment(ticket_id=ticket.id, filename=filename))

    db.commit()
    db.refresh(ticket)

    upload_dir = os.path.abspath(upload_dir)
    for filename in removed_filenames:
        safe_name = os.path.basename(filename)
        file_path = os.path.abspath(os.path.join(upload_dir, safe_name))
        still_referenced = db.query(TicketAttachment).filter(
            TicketAttachment.filename == safe_name
        ).first() or db.query(Ticket).filter(Ticket.screenshot == safe_name).first()
        if safe_name == filename and os.path.commonpath([upload_dir, file_path]) == upload_dir and not still_referenced:
            try:
                if os.path.isfile(file_path):
                    os.remove(file_path)
            except OSError:
                pass
    return {"message": "Ticket updated successfully", "id": ticket.id}


@router.put("/{ticket_id}")
def update_ticket(
    ticket_id: int,
    issue_title: str = None,
    description: str = None,
    priority: str = None,
    status: str = None,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    issue_title, description = validate_ticket_text(issue_title or None, description or None)

    old_status = ticket.status
    old_priority = ticket.priority
    old_description = ticket.description
    old_title = ticket.issue_title

    if issue_title:
        ticket.issue_title = issue_title
    if description:
        ticket.description = description
    if priority:
        ticket.priority = priority
    if status:
        valid_status = ["Pending", "Open", "InProgress", "Review", "Completed"]
        if status not in valid_status:
            raise HTTPException(status_code=400, detail="Invalid status")
        ticket.status = status

    db.commit()
    db.refresh(ticket)

    if status and old_status != ticket.status:
        db.add(TicketHistory(
            ticket_id=ticket.id,
            changed_by=current_user.id,
            field_changed="status",
            old_value=old_status,
            new_value=ticket.status
        ))
        if status == "Completed" and old_status != "Completed":
            db.add(UserActivityLog(
                user_id=current_user.id,
                ticket_id=ticket.id,
                action_type="resolved_ticket",
                description=ticket.issue_title or f"Ticket #{ticket.id}",
            ))
            orch = db.query(OrchestrationLog).filter(OrchestrationLog.ticket_id == ticket.id).first()
            if orch and orch.status != "completed":
                for step in orch.steps:
                    if step.status != "completed":
                        step.status = "completed"
                        step.duration_label = "done"
                        step.completed_at = datetime.utcnow()
                orch.status = "completed"
                orch.progress = 100                
                orch.current_step = "Ticket Resolved"
                orch.current_step_number = orch.total_steps
                orch.completed_at = datetime.utcnow()
                db.add(OrchestrationEvent(
                    execution_id=orch.id,
                    level="INFO",
                    message=f"Execution EX-{orch.id:04d} completed - ticket resolved"
                ))
                db.commit()

            
            already_logged_resolution = db.query(AIAssignmentLog).filter(
                AIAssignmentLog.ticket_id == ticket.id,
                AIAssignmentLog.assignment_method == "Resolved"
            ).first()
            if not already_logged_resolution:
                latest_assignment = db.query(AIAssignmentLog).filter(
                    AIAssignmentLog.ticket_id == ticket.id,
                    AIAssignmentLog.assignment_method.in_(["AI", "Feedback"])
                ).order_by(AIAssignmentLog.id.desc()).first()
                if latest_assignment:
                    db.add(AIAssignmentLog(
                        ticket_id=ticket.id,
                        ticket_category=latest_assignment.ticket_category,
                        assigned_agent=latest_assignment.assigned_agent,
                        confidence_score=latest_assignment.confidence_score,
                        reason=f"Ticket resolved while assigned to {latest_assignment.assigned_agent}.",
                        assignment_method="Resolved",
                        was_reassigned=False,
                    ))
                    db.commit()

        # ========== TRIGGER "ticket.updated" WORKFLOWS ON STATUS CHANGE ==========
        print("\n" + "=" * 60)
        print("🔍 CHECKING FOR STATUS-UPDATE WORKFLOW TO TRIGGER")
        print(f"📌 Ticket #{ticket.id} status: {old_status} -> {ticket.status}")
        print("=" * 60)

        try:
            reporter = db.query(User).filter(User.id == ticket.user_id).first()
            reporter_email = reporter.email if reporter else None

            update_active_workflows = db.query(Workflow).filter(
                Workflow.status == "active",
                Workflow.trigger_type == "event_based"
            ).all()

            update_matching_workflows = []
            for workflow in update_active_workflows:
                if not workflow.nodes:
                    continue

                workflow_matched = False
                for node in workflow.nodes:
                    if node.get("type") != "TRIGGER":
                        continue
                    config = node.get("config", {})
                    event_type = config.get("eventType", "")
                    filter_expr = config.get("filterExpression", "")

                    if event_type in ["ticket.updated", "ticket.status_changed", "ticket.*"]:
                        match = True
                        if filter_expr:
                            try:
                                expr = filter_expr
                                if "project" in expr:
                                    expr = expr.replace("project", f'"{ticket.project}"')
                                if "department" in expr:
                                    expr = expr.replace("department", f'"{ticket.department}"')
                                if "priority" in expr:
                                    expr = expr.replace("priority", f'"{ticket.priority}"')
                                if "status" in expr:
                                    expr = expr.replace("status", f'"{ticket.status}"')
                                match = eval(expr)
                            except Exception as e:
                                print(f"      ⚠️ Filter evaluation failed: {e}")
                                match = False
                        if match:
                            workflow_matched = True
                            break

                if workflow_matched:
                    update_matching_workflows.append(workflow)
                    print(f"   ✅ Workflow '{workflow.name}' matches ticket #{ticket.id} status update")

            if update_matching_workflows:
                update_ticket_data = {
                    "id": ticket.id,
                    "issue_title": ticket.issue_title,
                    "tag": ticket.tag,
                    "description": ticket.description,
                    "department": ticket.department,
                    "project": ticket.project,
                    "priority": ticket.priority,
                    "status": ticket.status,
                    "old_status": old_status,
                    "user_id": ticket.user_id,
                    "created_by_email": reporter_email,
                    "created_by_name": reporter.full_name if reporter else "Unknown User",
                    "ticket_creator_email": reporter_email,
                    "changed_by": current_user.full_name or current_user.email,
                }

                for matching_workflow in update_matching_workflows:
                    print(f"\n🚀 Executing status-update workflow: {matching_workflow.name}")
                    try:
                        engine = WorkflowEngine(db)
                        result = engine.execute_workflow(
                            workflow={
                                "name": matching_workflow.name,
                                "nodes": matching_workflow.nodes,
                                "edges": matching_workflow.edges
                            },
                            ticket_data=update_ticket_data,
                            workflow_id=matching_workflow.id,
                            triggered_by_id=current_user.id
                        )

                        matching_workflow.execution_count = (matching_workflow.execution_count or 0) + 1
                        matching_workflow.last_run = datetime.utcnow()
                        if result.get("status") == "completed":
                            matching_workflow.failed_count = matching_workflow.failed_count or 0
                        else:
                            matching_workflow.failed_count = (matching_workflow.failed_count or 0) + 1
                        matching_workflow.update_success_rate()
                        db.commit()

                        print(f"✅ Status-update workflow completed: {result.get('status')}")
                    except Exception as e:
                        print(f"❌ Status-update workflow execution failed: {str(e)}")
                        traceback.print_exc()
            else:
                print("⚠️ No matching status-update workflows found")
        except Exception as e:
            print(f"⚠️ Status-update workflow check failed (non-fatal): {str(e)}")
            traceback.print_exc()

    if priority and old_priority != ticket.priority:
        db.add(TicketHistory(
            ticket_id=ticket.id,
            changed_by=current_user.id,
            field_changed="priority",
            old_value=old_priority,
            new_value=ticket.priority
        ))

    if description and old_description != ticket.description:
        db.add(TicketHistory(
            ticket_id=ticket.id,
            changed_by=current_user.id,
            field_changed="description",
            old_value=old_description,
            new_value=ticket.description
        ))

    if issue_title and old_title != ticket.issue_title:
        db.add(TicketHistory(
            ticket_id=ticket.id,
            changed_by=current_user.id,
            field_changed="issue_title",
            old_value=old_title,
            new_value=ticket.issue_title
        ))

    changed_fields = []
    if status and old_status != ticket.status:
        changed_fields.append(f"status from {old_status} to {ticket.status}")
    if priority and old_priority != ticket.priority:
        changed_fields.append(f"priority from {old_priority} to {ticket.priority}")
    if issue_title and old_title != ticket.issue_title:
        changed_fields.append("title")
    if description and old_description != ticket.description:
        changed_fields.append("description")

    if changed_fields:
        assigned_user_ids = {
            row.user_id for row in db.query(TicketAssignment.user_id).filter(
                TicketAssignment.ticket_id == ticket.id
            ).all()
        }
        recipient_ids = assigned_user_ids | {ticket.user_id}
        recipient_ids.discard(current_user.id)

        is_resolved = ticket.status == "Completed" and old_status != "Completed"
        notification_type = "ticket_resolved" if is_resolved else "ticket_updated"
        notification_title = (
            f"Ticket #{ticket.id} resolved"
            if is_resolved
            else f"Ticket #{ticket.id} updated"
        )
        changed_summary = ", ".join(changed_fields)

        for recipient_id in recipient_ids:
            db.add(Notification(
                user_id=recipient_id,
                title=notification_title,
                message=(
                    f"{current_user.full_name or current_user.email} updated "
                    f"ticket #{ticket.id} - '{ticket.issue_title}': {changed_summary}."
                ),
                type=notification_type,
                ticket=str(ticket.id),
                is_read=False,
                created_at=datetime.utcnow()
            ))

    db.commit()

    return {"message": "Ticket updated successfully"}

# ==================== ASSIGN USERS TO TICKET ====================
@router.post("/{ticket_id}/assign")
def assign_users(
    ticket_id: int,
    user_ids: List[int],
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    # Validate the whole request before writing anything, and de-duplicate IDs so
    # one admin action cannot create duplicate assignments or notifications.
    unique_user_ids = list(dict.fromkeys(user_ids))
    users = db.query(User).filter(User.id.in_(unique_user_ids)).all()
    users_by_id = {user.id: user for user in users}
    missing_user_ids = [uid for uid in unique_user_ids if uid not in users_by_id]
    if missing_user_ids:
        raise HTTPException(
            status_code=404,
            detail=f"User(s) not found: {', '.join(map(str, missing_user_ids))}"
        )

    existing_user_ids = {
        row.user_id for row in db.query(TicketAssignment.user_id).filter(
            TicketAssignment.ticket_id == ticket_id,
            TicketAssignment.user_id.in_(unique_user_ids)
        ).all()
    }
    assigned_user_ids = []

    for uid in unique_user_ids:
        if uid in existing_user_ids:
            continue

        assignment = TicketAssignment(
            ticket_id=ticket_id,
            user_id=uid,
            assigned_by=current_user.id,
            created_at=datetime.utcnow()
        )
        db.add(assignment)

        db.add(Notification(
            user_id=uid,
            title=f"Ticket #{ticket.id} assigned to you",
            message=(
                f"{current_user.full_name or current_user.email} assigned ticket "
                f"#{ticket.id} - '{ticket.issue_title}' to you."
            ),
            type="ticket_assigned",
            ticket=str(ticket.id),
            is_read=False,
            created_at=datetime.utcnow()
        ))
        assigned_user_ids.append(uid)

   
    if assigned_user_ids:
        ai_settings = db.query(AISettings).first()
        if ai_settings and ai_settings.learning_enabled:
            original_assignment = db.query(AIAssignmentLog).filter(
                AIAssignmentLog.ticket_id == ticket_id,
                AIAssignmentLog.assignment_method == "AI"
            ).order_by(AIAssignmentLog.id.desc()).first()

            if original_assignment:
                for uid in assigned_user_ids:
                    new_agent_email = users_by_id[uid].email
                    if new_agent_email and new_agent_email != original_assignment.assigned_agent:
                        db.add(AIAssignmentLog(
                            ticket_id=ticket_id,
                            ticket_category=original_assignment.ticket_category,
                            assigned_agent=new_agent_email,
                            confidence_score=original_assignment.confidence_score,
                            reason=(
                                f"Learned from manual reassignment: "
                                f"{current_user.full_name or current_user.email} reassigned "
                                f"ticket #{ticket_id} from {original_assignment.assigned_agent} "
                                f"to {new_agent_email}"
                            ),
                            assignment_method="Feedback",
                            was_reassigned=True,
                            created_at=datetime.utcnow()
                        ))
                        original_assignment.was_reassigned = True
                        original_assignment.assigned_agent = new_agent_email
                        # Only record one feedback event per reassignment action
                        break

    db.commit()
    return {
        "message": "Users assigned successfully",
        "assigned_user_ids": assigned_user_ids,
        "already_assigned_user_ids": [
            uid for uid in unique_user_ids if uid in existing_user_ids
        ]
    }

# ==================== GET ASSIGNED USERS ====================
@router.get("/{ticket_id}/assigned-users")
def get_assigned_users(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    assignments = db.query(TicketAssignment).filter(
        TicketAssignment.ticket_id == ticket_id
    ).all()

    result = []
    for a in assignments:
        user = db.query(User).filter(User.id == a.user_id).first()
        if user:
            result.append({
                "user_id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "assigned_at": a.created_at
            })

    return result

# ==================== REMOVE ASSIGNMENT ====================
@router.delete("/{ticket_id}/assign/{user_id}")
def remove_assignment(
    ticket_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    assignment = db.query(TicketAssignment).filter(
        TicketAssignment.ticket_id == ticket_id,
        TicketAssignment.user_id == user_id
    ).first()

    if not assignment:
        raise HTTPException(404, "Assignment not found")

    db.delete(assignment)

    log = UserActivityLog(
        user_id=current_user.id,
        ticket_id=ticket_id,
        action_type="unassign",
        description=f"User {user_id} removed from ticket"
    )
    db.add(log)
    db.commit()

    return {"message": "User removed from ticket"}

# ==================== TICKET HISTORY ====================
@router.get("/{ticket_id}/history")
def get_ticket_history(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    return db.query(TicketHistory)\
        .filter(TicketHistory.ticket_id == ticket_id)\
        .order_by(TicketHistory.changed_at.desc())\
        .all()

def mention_users_query(db):
    return db.query(User).filter(User.is_active.is_(True))


def require_comment_access(db, ticket, current_user):
    assigned = db.query(TicketAssignment).filter(
        TicketAssignment.ticket_id == ticket.id,
        TicketAssignment.user_id == current_user.id,
    ).first()
    if ticket.user_id != current_user.id and current_user.role != "super_admin" and not assigned:
        raise HTTPException(403, "You do not have access to this ticket")


@router.get("/{ticket_id}/mention-users")
def get_mention_users(
    ticket_id: int,
    search: str = "",
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(404, "Ticket not found")

    require_comment_access(db, ticket, current_user)

    query = mention_users_query(db)

    if search.strip():
        term = f"%{search.strip()}%"
        compact_search = re.sub(r"\s+", "", search)
        compact_term = f"%{compact_search}%"
        query = query.filter(
            or_(
                User.full_name.ilike(term),
                User.email.ilike(term),
                func.replace(User.full_name, " ", "").ilike(compact_term),
            )
        )

    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
        }
        for user in query.order_by(User.full_name, User.id).limit(20).all()
    ]


# ==================== COMMENTS ====================
@router.post("/{ticket_id}/comments")
def add_comment(
    ticket_id: int,
    data: CommentRequest,
    db: Session = Depends(get_db),
    current_user = Depends(require_permission("Ticket Management", "create", allow_user_panel=True))
):
    return save_ticket_comment(ticket_id, data, db, current_user)


@router.post("/{ticket_id}/comments/attachment")
def add_comment_attachment(
    ticket_id: int,
    comment: str = Form(...),
    attachment: UploadFile = File(...),
    mention_ids: List[int] = Form([]),
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Ticket Management", "create", allow_user_panel=True)),
):
    return save_ticket_comment(ticket_id, CommentRequest(comment=comment, mention_ids=mention_ids), db, current_user, attachment)


def save_ticket_comment(ticket_id, data, db, current_user, attachment=None):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()

    if not ticket:
        raise HTTPException(404, "Ticket not found")

    require_comment_access(db, ticket, current_user)
    if not data.comment.strip() or len(data.comment) > 5000:
        raise HTTPException(422, "Comment must contain 1 to 5000 characters")
    mention_ids = set(data.mention_ids)
    mentioned = mention_users_query(db).filter(User.id.in_(mention_ids)).all() if mention_ids else []
    if len(mentioned) != len(mention_ids):
        raise HTTPException(422, "One or more tagged users are unavailable")
    mentioned = [user for user in mentioned if re.search(
        r"(?<!\S)@" + re.escape(user.email) + r"(?=$|\s|[,.!?;:])", data.comment)]

    stored_attachment = None
    if attachment and attachment.filename:
        extension = os.path.splitext(attachment.filename)[1].lower()
        if extension not in {".png", ".jpg", ".jpeg", ".gif", ".pdf", ".txt", ".doc", ".docx", ".xls", ".xlsx"}:
            raise HTTPException(422, "Unsupported attachment type")
        attachment.file.seek(0, 2)
        size = attachment.file.tell()
        attachment.file.seek(0)
        if size > 50 * 1024 * 1024:
            raise HTTPException(422, "Attachment must be 50MB or smaller")
        stored_attachment = f"comment_{ticket_id}_{uuid4().hex}{extension}"
        upload_dir = os.path.join("fastapi_app", "ticket_uploads")
        os.makedirs(upload_dir, exist_ok=True)
        with open(os.path.join(upload_dir, stored_attachment), "wb") as buffer:
            shutil.copyfileobj(attachment.file, buffer)

    comment = TicketComment(
        ticket_id=ticket_id,
        user_id=current_user.id,
        comment_text=data.comment,
        attachment=stored_attachment,
        created_at=datetime.utcnow()
    )

    db.add(comment)
    db.commit()

    if ticket.user_id != current_user.id:
        notification = Notification(
            user_id=ticket.user_id,
            message=f"{current_user.full_name or current_user.email} commented on your ticket: '{ticket.issue_title}'",
            is_read=False,
            created_at=datetime.utcnow()
        )
        db.add(notification)
        db.commit()

    email_results = []
    if mentioned:
        from fastapi_app.services.email_service import EmailService
        mailer = EmailService()
        for user in mentioned:
            db.add(Notification(user_id=user.id, message=f"{current_user.full_name or current_user.email} mentioned you on ticket #{ticket_id}: {ticket.issue_title}", is_read=False, created_at=datetime.utcnow()))
            if user.notif_email is False or user.notif_mention is False:
                email_results.append({"user_id": user.id, "status": "disabled_by_user"})
                continue
            result = mailer.send_email(
                to_email=user.email,
                subject=f"You were mentioned on ticket #{ticket_id}",
                body=f"<p>{escape(current_user.full_name or current_user.email)} mentioned you on ticket #{ticket_id}: {escape(ticket.issue_title or '')}</p><p>{escape(data.comment)}</p>",
                ticket_id=ticket_id,
            )
            email_results.append({"user_id": user.id, "status": result.get("status", "failed")})
        db.commit()
    return {"message": "Comment added successfully", "mention_emails": email_results}


@router.get("/{ticket_id}/comments")
def get_comments(
    ticket_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()

    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    comments = (
        db.query(TicketComment)
        .filter(TicketComment.ticket_id == ticket_id)
        .order_by(TicketComment.created_at.desc())
        .all()
    )

    # ADD THIS LINE
    BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")

    result = []

    for comment in comments:
        user = db.query(User).filter(User.id == comment.user_id).first()

        result.append({
            "id": comment.id,
            "user_id": comment.user_id,
            "comment": comment.comment_text,
            "attachment": comment.attachment,
            "user_name": user.full_name if user else "Unknown",
            "user_email": user.email if user else "Unknown",
            "user_image": (
                f"{BACKEND_URL}/profilepic_uploads/{os.path.basename(user.profile_picture)}"
                if user and user.profile_picture
                else None
            ),
            "created_at": comment.created_at,
             "can_edit": comment.user_id == current_user.id,
            "can_delete": comment.user_id == current_user.id,
        })

    return result

@router.get("/{ticket_id}/comments/count")
def comments_count(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    count = db.query(TicketComment).filter(
        TicketComment.ticket_id == ticket_id
    ).count()
    return {"comments_count": count}

@router.post("/tickets/{ticket_id}/feedback")
def submit_ticket_feedback(
    ticket_id: int,
    payload: FeedbackIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    if ticket.status != "Completed":
        raise HTTPException(status_code=400, detail="Feedback can only be submitted for completed tickets")

    existing = db.query(TicketFeedback).filter(TicketFeedback.ticket_id == ticket_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Feedback already submitted for this ticket")

    feedback = TicketFeedback(
        ticket_id=ticket_id,
        submitted_by=current_user.id,
        rating=payload.rating,
        comment=payload.comments,
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)

    return {
        "id": feedback.id,
        "ticket_id": feedback.ticket_id,
        "rating": feedback.rating,
        "comment": feedback.comment,
    }

@router.put("/{ticket_id}/comments/{comment_id}")
def update_comment(
    ticket_id: int,
    comment_id: int,
    data: CommentRequest,
    db: Session = Depends(get_db),
    current_user=Depends(
        require_permission("Ticket Management", "create", allow_user_panel=True)
    )
):
    comment = (
        db.query(TicketComment)
        .filter(
            TicketComment.id == comment_id,
            TicketComment.ticket_id == ticket_id
        )
        .first()
    )

    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    if comment.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You can edit only your own comments"
        )

    if not data.comment.strip() or len(data.comment) > 5000:
        raise HTTPException(
            status_code=422,
            detail="Comment must contain 1 to 5000 characters"
        )

    comment.comment_text = data.comment.strip()

    db.commit()
    db.refresh(comment)

    return {
        "message": "Comment updated successfully",
        "comment": comment.comment_text
    }


@router.delete("/{ticket_id}/comments/{comment_id}")
def delete_comment(
    ticket_id: int,
    comment_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(
        require_permission("Ticket Management", "create", allow_user_panel=True)
    )
):
    comment = (
        db.query(TicketComment)
        .filter(
            TicketComment.id == comment_id,
            TicketComment.ticket_id == ticket_id
        )
        .first()
    )

    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")

    if comment.user_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You can delete only your own comments"
        )

    db.delete(comment)
    db.commit()

    return {
        "message": "Comment deleted successfully"
    }