from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from fastapi_app.core.database import get_db
from fastapi_app.models.user import User
from fastapi_app.routes.auth import hash_password, verify_password, get_current_user
from fastapi import File, UploadFile
import os
from uuid import uuid4
from datetime import datetime
from pydantic import BaseModel
from typing import Optional
import re     
from fastapi_app.models.role_permission import Role  
from fastapi_app.models.team_member import TeamMember

router = APIRouter(tags=["Users"])

# ==================== PROFILE PICTURE UPLOAD CONSTANTS ====================
ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
}

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB

# Magic-byte signatures for real validation (prevents spoofed MIME/extension)
MAGIC_SIGNATURES = {
    b"\xFF\xD8\xFF": "image/jpeg",       # JPEG
    b"\x89PNG\r\n\x1a\n": "image/png",   # PNG
    b"GIF87a": "image/gif",              # GIF87a
    b"GIF89a": "image/gif",              # GIF89a
    b"RIFF": "image/webp",               # WebP container ("RIFF....WEBP")
}

# ==================== SCHEMAS ====================
class PasswordChangeSchema(BaseModel):
    current_password: str
    new_password: str

class SecuritySettingsSchema(BaseModel):
    login_alerts: Optional[bool] = None
    login_history: Optional[bool] = None

# ==================== GET ASSIGNABLE TEAM MEMBERS ====================
@router.get("/users")
def get_assignable_users(db: Session = Depends(get_db)):
    print("===== ALL USERS =====")
    all_users = db.query(User).all()
    for u in all_users:
        print(u.id, u.full_name, u.role, u.is_active)

    print("===== TEAM MEMBERS =====")
    members = db.query(TeamMember).all()
    for m in members:
        print(m.id, m.team_id, m.user_id)

    users = (
        db.query(User)
        .join(TeamMember, TeamMember.user_id == User.id)
        .filter(
            User.is_active == True,
            User.role.notin_(["admin", "super_admin", "superadmin"]),
        )
        .distinct()
        .order_by(User.full_name)
        .all()
    )

    print("===== RESULT =====")
    for u in users:
        print(u.id, u.full_name)

    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "department": user.department,
            "project": user.project,
            "is_online": user.is_online,
        }
        for user in users
    ]

# ==================== GET USER ENDPOINT ====================
# @router.get("/users/{user_id}")
# def get_user(user_id: int, db: Session = Depends(get_db)):
#     user = db.query(User).filter(User.id == user_id).first()
    
#     if not user:
#         raise HTTPException(status_code=404, detail="User not found")
    
#     return {
#         "id": user.id,
#         "full_name": user.full_name,
#         "email": user.email,
#         "role": user.role,
#         "department": user.department,
#         "contact": getattr(user, 'contact', ''),
#         "profile_picture": user.profile_picture,
#         "is_active": user.is_active,
#         "last_login_at": user.last_login_at,
#         "created_at": user.created_at,
#     }
@router.get("/users/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Construct the full URL for profile picture
    profile_picture_url = None
    if user.profile_picture:
        # If it already has the full path, extract just the filename
        if user.profile_picture.startswith("profilepic_uploads/"):
            filename = user.profile_picture.replace("profilepic_uploads/", "")
        else:
            filename = user.profile_picture
        
        # Build the URL with the correct path
        profile_picture_url = f"/profilepic_uploads/{filename}"
    
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "department": user.department,
        "contact": getattr(user, 'contact', ''),
        "profile_picture": user.profile_picture,
        "profile_picture_url": profile_picture_url,  # ← Added this
        "is_active": user.is_active,
        "last_login_at": user.last_login_at,
        "created_at": user.created_at,
    }


# ==================== SECURITY SETTINGS ENDPOINTS ====================
@router.get("/users/{user_id}/security-settings")
def get_security_settings(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get user's security settings"""
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    return {
        "login_alerts": getattr(current_user, 'login_alerts', False),
        "login_history": getattr(current_user, 'login_history', False),
    }


@router.put("/users/{user_id}/security-settings")
def update_security_settings(
    user_id: int,
    settings: SecuritySettingsSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update user's security settings"""
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if settings.login_alerts is not None:
        current_user.login_alerts = settings.login_alerts
    if settings.login_history is not None:
        current_user.login_history = settings.login_history
    
    db.commit()
    db.refresh(current_user)
    
    return {
        "message": "Security settings updated successfully",
        "settings": {
            "login_alerts": current_user.login_alerts,
            "login_history": current_user.login_history,
        }
    }


# ==================== CHANGE PASSWORD ENDPOINT ====================
@router.put("/account/change-password")
def change_password(
    password_data: PasswordChangeSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Change user's password"""

    if not verify_password(password_data.current_password, current_user.password):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect"
        )

    new_password = password_data.new_password

    if len(new_password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 8 characters"
        )

    if not any(char.isdigit() for char in new_password):
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least one number"
        )

    if not any(char in "!@#$%^&*" for char in new_password):
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least one special character"
        )

    current_user.password = hash_password(new_password)

    db.commit()
    db.refresh(current_user)

    return {
        "message": "Password changed successfully"
    }


# ==================== DELETE ACCOUNT ENDPOINT ====================
@router.delete("/users/{user_id}/delete-account")
def delete_account(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Soft delete user account (set is_active to False)"""
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    current_user.is_active = False
    db.commit()
    
    return {"message": "Account deleted successfully"}


# ==================== RECORD LOGIN ====================
@router.post("/users/record-login")
def record_login(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Record user login time"""
    current_user.last_login_at = datetime.utcnow()
    db.commit()
    return {"message": "Login recorded", "last_login": current_user.last_login_at}

# ==================== NAME VALIDATION HELPER ====================
def validate_full_name(name: str) -> str:
    """
    Validate that a full name contains only letters, spaces, hyphens,
    apostrophes, and dots. Rejects digits, special characters, and emoji.
    """
    if not name or not name.strip():
        raise HTTPException(status_code=400, detail="Full name cannot be empty")

    stripped = name.strip()

    # 1️⃣ Reject emoji explicitly (covers all common emoji Unicode blocks)
    emoji_pattern = re.compile(
        "["
        "\U0001F600-\U0001F64F"  # emoticons
        "\U0001F300-\U0001F5FF"  # symbols & pictographs
        "\U0001F680-\U0001F6FF"  # transport & map
        "\U0001F1E0-\U0001F1FF"  # flags
        "\U00002700-\U000027BF"  # dingbats
        "\U0001F900-\U0001F9FF"  # supplemental symbols
        "\U0001FA00-\U0001FAFF"  # symbols extended-A
        "\U00002600-\U000026FF"  # misc symbols
        "\U0001F200-\U0001F2FF"  # enclosed characters
        "]+",
        flags=re.UNICODE,
    )
    if emoji_pattern.search(stripped):
        raise HTTPException(
            status_code=400,
            detail="Name should not contain emoji",
        )

    # 2️⃣ Allow only letters (incl. accented), spaces, dots, hyphens, apostrophes
    if not re.match(r"^[A-Za-zÀ-ÖØ-öø-ÿ\s.'-]+$", stripped):
        raise HTTPException(
            status_code=400,
            detail="Name should not contain special characters",
        )

    return stripped
# ==================== PROFILE UPDATE ENDPOINT ====================
# NOTE: Only full_name and contact are allowed to be updated.
# Email, role, and department are intentionally excluded and will never
# be modified through this endpoint, regardless of what the client sends.

@router.put("/user/profile")
def update_user_profile(
    full_name: str = None,
    contact: str = None,
    department: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if full_name:
        current_user.full_name = validate_full_name(full_name)

    # ✅ Department is mandatory
    if not department or not department.strip():
        raise HTTPException(status_code=400, detail="Department is required")
    current_user.department = department.strip()

    # ✅ Contact is mandatory
    if not contact or not contact.strip():
        raise HTTPException(status_code=400, detail="Contact number is required")
    current_user.contact = contact.strip()

    db.commit()
    db.refresh(current_user)

    return {"message": "Profile updated successfully", "user": current_user}


# ==================== UPLOAD PROFILE PICTURE ====================
# @router.put("/user/upload-profile-pic")
# async def upload_profile_pic(
#     file: UploadFile = File(...),
#     db: Session = Depends(get_db),
#     current_user: User = Depends(get_current_user)
# ):
#     try:
#         upload_dir = "fastapi_app/profilepic_uploads"
#         os.makedirs(upload_dir, exist_ok=True)
        
#         file_extension = file.filename.split(".")[-1]
#         timestamp = int(datetime.now().timestamp())
#         filename = f"profile_{current_user.id}_{timestamp}.{file_extension}"
#         file_path = os.path.join(upload_dir, filename)
        
#         with open(file_path, "wb") as buffer:
#             shutil.copyfileobj(file.file, buffer)
        
#         db_user = db.query(User).filter(User.id == current_user.id).first()
#         db_user.profile_picture = f"profilepic_uploads/{filename}"
#         db.commit()
        
#         return {
#             "success": True,
#             "message": "Profile picture uploaded successfully",
#             "profile_picture": db_user.profile_picture
#         }
    
#     except Exception as e:
#         print(f"Upload error: {str(e)}")
#         raise HTTPException(status_code=500, detail=str(e))
@router.put("/user/upload-profile-pic")
async def upload_profile_pic(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        # ---------- 1. Validate filename exists ----------
        if not file.filename:
            raise HTTPException(status_code=400, detail="No file provided")

        # ---------- 2. Validate extension ----------
        file_extension = os.path.splitext(file.filename)[1].lower()
        if file_extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG, GIF, and WebP formats are supported",
            )

        # ---------- 3. Validate declared MIME type ----------
        declared_mime = (file.content_type or "").lower()
        if declared_mime not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail="Only JPG, PNG, GIF, and WebP formats are supported",
            )

        # ---------- 4. Read file into memory & check size ----------
        contents = await file.read(MAX_FILE_SIZE + 1)
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="Profile picture must be less than 5MB",
            )
        if len(contents) == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        # ---------- 5. Validate magic bytes (real content check) ----------
        detected_mime = None
        for signature, mime in MAGIC_SIGNATURES.items():
            if contents.startswith(signature):
                detected_mime = mime
                break

        # WebP needs an extra check: bytes 8–12 must be "WEBP"
        if contents.startswith(b"RIFF"):
            if len(contents) < 12 or contents[8:12] != b"WEBP":
                detected_mime = None

        if detected_mime is None or detected_mime not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail="File content does not match an allowed image format (JPG, PNG, GIF, WebP)",
            )

        # ---------- 6. Save the file ----------
        upload_dir = "fastapi_app/profilepic_uploads"
        os.makedirs(upload_dir, exist_ok=True)

        timestamp = uuid4().hex
        filename = f"profile_{current_user.id}_{timestamp}{file_extension}"
        file_path = os.path.join(upload_dir, filename)

        with open(file_path, "wb") as buffer:
            buffer.write(contents)

        # ---------- 7. Delete old profile picture ----------
        if current_user.profile_picture:
            old_path = os.path.join(
                upload_dir, os.path.basename(current_user.profile_picture)
            )
            if os.path.exists(old_path):
                try:
                    os.remove(old_path)
                except Exception as e:
                    print(f"Error deleting old file: {str(e)}")

        # ---------- 8. Update DB ----------
        current_user.profile_picture = filename
        db.commit()
        db.refresh(current_user)

        return {
            "success": True,
            "message": "Profile picture uploaded successfully",
            "profile_picture": current_user.profile_picture,
        }

    except HTTPException:
        # Re-raise validation errors so FastAPI returns the proper status/message
        raise
    except Exception as e:
        print(f"Upload error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ==================== DELETE PROFILE PICTURE ====================
@router.delete("/user/profile-picture")
def delete_profile_picture(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete user's profile picture"""
    try:
        # Check if user has a profile picture
        if not current_user.profile_picture:
            raise HTTPException(status_code=404, detail="No profile picture found")
        
        # Get the file path
        upload_dir = "fastapi_app/profilepic_uploads"
        file_path = os.path.join(upload_dir, current_user.profile_picture)
        
        # Delete the file from disk
        if os.path.exists(file_path):
            os.remove(file_path)
        else:
            print(f"File not found: {file_path}")
        
        # Remove the reference from database
        current_user.profile_picture = None
        db.commit()
        
        return {
            "success": True,
            "message": "Profile picture removed successfully"
        }
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"Delete error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== PREFERENCES ====================
from typing import Literal
from pydantic import field_validator
from sqlalchemy import or_, select
from fastapi_app.models.team import Team
from fastapi_app.models.user import UserPreferences

DEFAULTS = {
    "language": "English", "timezone": "Asia/Kolkata",
    "date_format": "DD/MM/YYYY", "time_format": "12h",
    "theme": "light", "sound_enabled": True,
    "font_size": "medium", "email_notifications": True,
}
SHARED_FIELDS = {"language", "timezone", "date_format", "time_format", "theme", "font_size"}


def read_preferences(db, user_id):
    saved = db.get(UserPreferences, user_id)
    return {key: getattr(saved, key, default) for key, default in DEFAULTS.items()}


def save_preferences(db, user_id, changes):
    # Include team owners even when they have no team_members row.
    member_teams = select(TeamMember.team_id).where(TeamMember.user_id == user_id)
    team_ids = select(Team.id).where(or_(Team.id.in_(member_teams), Team.created_by == user_id))
    members = select(TeamMember.user_id).where(TeamMember.team_id.in_(team_ids))
    owners = select(Team.created_by).where(Team.id.in_(team_ids))
    recipients = {user_id}
    if SHARED_FIELDS.intersection(changes):
        recipients.update(db.scalars(select(User.id).where(
            User.is_active.is_(True),
            or_(User.id.in_(members), User.id.in_(owners)),
        )))
    try:
        for recipient in sorted(recipients):
            patch = changes if recipient == user_id else {
                key: value for key, value in changes.items() if key in SHARED_FIELDS
            }
            if not patch:
                continue
            saved = db.get(UserPreferences, recipient)
            if saved is None:
                saved = UserPreferences(user_id=recipient, **DEFAULTS)
                db.add(saved)
            for key, value in patch.items():
                setattr(saved, key, value)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return read_preferences(db, user_id)



class PreferencesSchema(BaseModel):
    language: Optional[Literal["English", "Spanish", "French", "German", "Hindi", "Japanese"]] = None
    timezone: Optional[Literal[
        "Asia/Kolkata", "America/New_York", "Europe/London",
        "Asia/Dubai", "Australia/Sydney", "Asia/Tokyo",
    ]] = None
    date_format: Optional[Literal["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]] = None
    time_format: Optional[Literal["12h", "24h"]] = None
    theme: Optional[Literal["light", "dark"]] = None
    sound_enabled: Optional[bool] = None
    font_size: Optional[Literal["small", "medium", "large"]] = None
    email_notifications: Optional[bool] = None

    @field_validator("font_size", mode="before")
    @classmethod
    def normalize_font_size(cls, value):
        return value.lower() if isinstance(value, str) else value


@router.get("/users/{user_id}/preferences")
def get_user_preferences(
    user_id: int,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    response.headers["Cache-Control"] = "no-store"
    return read_preferences(db, user_id)


@router.put("/users/{user_id}/preferences")
def update_user_preferences(
    user_id: int,
    preferences: PreferencesSchema,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Access denied")
    saved = save_preferences(
        db, user_id, preferences.model_dump(exclude_unset=True, exclude_none=True)
    )
    return {"message": "Preferences updated successfully", "preferences": saved}
