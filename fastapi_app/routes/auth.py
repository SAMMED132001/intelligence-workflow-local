# from fastapi import APIRouter, Depends, HTTPException, Request, Response
# from sqlalchemy.orm import Session
# from datetime import datetime, timedelta
# from fastapi.security import HTTPBearer
# from jose import jwt, JWTError
# from passlib.context import CryptContext
# from pydantic import BaseModel, EmailStr
# from email.mime.text import MIMEText
# from dotenv import load_dotenv
# from fastapi import Form
# from fastapi.responses import HTMLResponse
# import smtplib
# import os
# import random
# import uuid
# from pathlib import Path

# from fastapi_app.core.database import get_db
# from fastapi_app.models.user import User
# from fastapi_app.models.module import Module
# from fastapi_app.models.role_permission import RolePermission
# from fastapi_app.models.otp import OTP
# router = APIRouter(
#     prefix="/auth",
#     tags=["Authentication"]
# )

# @router.get("/test-cookie")
# def test_cookie(response: Response):

#     response.set_cookie(
#         key="test_cookie",
#         value="hello",
#         httponly=True,
#         secure=False,
#         samesite="lax",
#         path="/"
#     )

#     return {"message": "cookie set"}


# BASE_DIR = Path(__file__).resolve().parent.parent
# load_dotenv(BASE_DIR / ".env")

# EMAIL_HOST = os.getenv("EMAIL_HOST")
# EMAIL_PORT = int(os.getenv("EMAIL_PORT"))
# EMAIL_USERNAME = os.getenv("EMAIL_USERNAME")
# EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")
# SECRET_KEY = os.environ["SECRET_KEY"]
# ALGORITHM = "HS256"
# ACCESS_TOKEN_EXPIRE_MINUTES = 60

# pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# class UserCreate(BaseModel):
#     email: EmailStr
#     password: str
#     full_name: str
#     department: str

# class LoginRequest(BaseModel):
#     email: str
#     password: str

# class OTPRequest(BaseModel):
#     email: EmailStr

# class VerifyOTPRequest(BaseModel):
#     email: EmailStr
#     otp: str

# class ResetPasswordRequest(BaseModel):
#     email: EmailStr
#     new_password: str
#     confirm_password: str

# class ChangePasswordRequest(BaseModel):
#     old_password: str
#     new_password: str
#     confirm_password: str

# def hash_password(password: str):
#     hashed = pwd_context.hash(password)
#     print("HASHED PASSWORD:", hashed)   # 🔥 DEBUG LINE
#     return hashed

# def verify_password(plain_password, hashed_password):
#     return pwd_context.verify(plain_password, hashed_password)

# def create_access_token(data: dict):
#     to_encode = data.copy()

#     expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
#     to_encode.update({"exp": expire})
    
#     return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

# def generate_otp():
#     return str(random.randint(100000, 999999))

# security = HTTPBearer()

# def get_current_user(request: Request, db: Session = Depends(get_db)):
#     token = request.cookies.get("access_token")

#     if not token:
#         raise HTTPException(status_code=401, detail="Not authenticated")

#     try:
#         payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
#         email = payload.get("sub")

#         if email is None:
#             raise HTTPException(status_code=401, detail="Invalid token")

#         user = db.query(User).filter(User.email == email).first()

#         if not user:
#             raise HTTPException(status_code=404, detail="User not found")

#         return user

#     except JWTError:
#         raise HTTPException(status_code=401, detail="Invalid token")

# def create_refresh_token(data: dict):
#     to_encode = data.copy()
#     expire = datetime.utcnow() + timedelta(days=7)  # long expiry
#     to_encode.update({"exp": expire})
#     return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

# def send_email(to_email: str, subject: str, body: str):
#     msg = MIMEText(body)
#     msg["Subject"] = subject
#     msg["From"] = EMAIL_USERNAME
#     msg["To"] = to_email

#     try:
#         print("Connecting to SMTP server...")
#         server = smtplib.SMTP(EMAIL_HOST, EMAIL_PORT)
    
#         print("Starting TLS...")
#         server.starttls()
    
#         print("Logging in...")
#         server.login(EMAIL_USERNAME, EMAIL_PASSWORD)
    
#         print("Sending email...")
#         server.sendmail(EMAIL_USERNAME, to_email, msg.as_string())
    
#         server.quit()
#         print("Email sent successfully")

#     except Exception as e:
#         print("Email failed:", str(e))

# @router.post("/create-super-admin", include_in_schema=False)
# def create_super_admin(data: UserCreate, db: Session = Depends(get_db)):
    
#     print("RAW PASSWORD:", data.password)

#     hashed_pwd = hash_password(data.password)

#     print("HASHED PASSWORD:", hashed_pwd)

#     new_user = User(
#     email=data.email,
#     password=hashed_pwd,
#     full_name=data.full_name,
#     department=data.department,
#     role="superadmin"
# )

#     db.add(new_user)
#     db.commit()
#     db.refresh(new_user)

#     return {"message": "Super admin created"}


# # ✅ LOGIN
# @router.post("/login")
# def login(data: LoginRequest, response: Response, db: Session = Depends(get_db)):

#     user = db.query(User).filter(User.email == data.email).first()

#     if not user:
#        raise HTTPException(status_code=400, detail="User not found")

#     if not user.password:
#        raise HTTPException(status_code=400, detail="Password not set. Check email invite.")

#     if not verify_password(data.password, user.password):
#        raise HTTPException(status_code=400, detail="Invalid password")
    
#     user.last_login_at = datetime.utcnow()
#     db.commit()

#     user.is_online = True
#     db.commit()

#     access_token = create_access_token({"sub": user.email})
#     refresh_token = create_refresh_token({"sub": user.email,"role": user.role})

#     # ✅ Store in cookies
#     response.set_cookie(
#         key="access_token",
#         value=access_token,
#         httponly=True,  
#         secure=False, 
#         samesite="lax",
#         max_age=900,
#         path="/"
#     )

#     response.set_cookie(
#         key="refresh_token",
#         value=refresh_token,
#         httponly=True,
#         secure=False,
#         samesite="lax",
#         max_age=900,
#         path="/"
#     )
#     return {
#     "message": "Login successful",
#     "user": {
#         "id": user.id,
#         "full_name": user.full_name,
#         "email": user.email,
#         "role": user.role,
#         "department": user.department
#     }
# }
#     # return {"message": "Login successful"}


# # ✅ SEND OTP
# @router.post("/send-otp")
# def send_otp(email: str, db: Session = Depends(get_db)):

#     user = db.query(User).filter(User.email == email).first()
#     if not user:
#         raise HTTPException(status_code=400, detail="User not found")

#     otp_code = generate_otp()

#     new_otp = OTP(
#         email=email,
#         otp=otp_code,
#         expiry_time=datetime.utcnow() + timedelta(minutes=5),
#         is_used=False
#     )

#     db.add(new_otp)
#     db.commit()

#     send_email(
#         to_email=email,
#         subject="Your OTP Code",
#         body=f"Your OTP is: {otp_code}"
#     )

#     return {"message": "OTP sent successfully"}


# @router.get("/set-password", response_class=HTMLResponse)
# def set_password_page(token: str):
#     return f"""
#     <html>
#     <body>
#         <h1>Set Your Password</h1>

#         <form method="post" action="/set-password?token={token}">
#             Password:<br>
#             <input type="password" name="password"><br><br>

#             Confirm Password:<br>
#             <input type="password" name="confirm_password"><br><br>

#             <button type="submit">Submit</button>
#         </form>
#     </body>
#     </html>
#     """

# @router.post("/set-password")
# def set_password(
#     token: str,
#     password: str = Form(...),
#     confirm_password: str = Form(...),
#     db: Session = Depends(get_db)
# ):
#     if password != confirm_password:
#         raise HTTPException(status_code=400, detail="Passwords do not match")

#     user = db.query(User).filter(User.invite_token == token).first()

#     if not user:
#         raise HTTPException(status_code=400, detail="Invalid token")

#     user.password = hash_password(password)
#     user.invite_token = None
#     db.commit()

#     return HTMLResponse("""
#     <h2>Password set successfully ✅</h2>
#     <p>You can now close this page and login.</p>
#     """)


# @router.post("/verify-otp")
# def verify_otp(email: str, otp: str, db: Session = Depends(get_db)):

#     otp_record = db.query(OTP).filter(
#         OTP.email == email,
#         OTP.otp == otp
#     ).first()

#     if not otp_record:
#         raise HTTPException(status_code=400, detail="Invalid OTP")

#     if otp_record.is_used:
#         raise HTTPException(status_code=400, detail="OTP already used")

#     if otp_record.expiry_time is None or otp_record.expiry_time < datetime.utcnow():
#         raise HTTPException(status_code=400, detail="OTP expired")

#     otp_record.is_used = True
#     db.commit()

#     return {"message": "OTP verified successfully"}

#     otp_record = db.query(OTP).filter(
#     OTP.email == data.email,
#     OTP.is_used == True
#     ).order_by(OTP.created_at.desc()).first()

# @router.post("/reset-password")
# def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):

#     if data.new_password != data.confirm_password:
#         raise HTTPException(status_code=400, detail="Passwords do not match")

#     otp_record = db.query(OTP).filter(
#         OTP.email == data.email,
#         OTP.is_used == True
#     ).first()

#     if not otp_record:
#         raise HTTPException(
#             status_code=400,
#             detail="You must verify OTP before resetting password"
#         )

#     user = db.query(User).filter(User.email == data.email).first()

#     if not user:
#         raise HTTPException(status_code=400, detail="User not found")

#     user.password = hash_password(data.new_password)
#     db.commit()

#     return {"message": "Password reset successful"}

# # ✅ RESEND OTP
# @router.post("/resend-otp")
# def resend_otp(email: str, db: Session = Depends(get_db)):

#     user = db.query(User).filter(User.email == email).first()
#     if not user:
#         raise HTTPException(status_code=404, detail="User not found")

#     # invalidate old OTPs
#     old_otps = db.query(OTP).filter(
#         OTP.email == email,
#         OTP.is_used == False
#     ).all()

#     for otp in old_otps:
#         otp.is_used = True

#     otp_code = generate_otp()

#     new_otp = OTP(
#         email=email,
#         otp=otp_code,
#         expiry_time=datetime.utcnow() + timedelta(minutes=5),
#         is_used=False
#     )

#     db.add(new_otp)
#     db.commit()

#     print("New OTP:", otp_code)

#     return {"message": "OTP resent successfully"}


# # ✅ PROTECTED ROUTE
# @router.get("/protected", include_in_schema=False)
# def protected_route(current_user: str = Depends(get_current_user)):
#     return {"message": f"Hello {current_user}, you are authorized!"}
    
# @router.post("/refresh-token")
# def refresh_token(request: Request, response: Response):

#     refresh_token = request.cookies.get("refresh_token")

#     if not refresh_token:
#         raise HTTPException(status_code=401, detail="No refresh token")

#     try:
#         payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
#         email = payload.get("sub")

#         if email is None:
#             raise HTTPException(status_code=401, detail="Invalid refresh token")

#         # create new access token
#         new_access_token = create_access_token({"sub": email})

#         # update cookie
#         response.set_cookie(
#             key="access_token",
#             value=new_access_token,
#             httponly=True,
#             secure=False,
#             samesite="lax"
#         )

#         return {"message": "Access token refreshed"}

#     except JWTError:
#         raise HTTPException(status_code=401, detail="Invalid refresh token")

# @router.post("/logout")
# def logout(
#     response: Response,
#     db: Session = Depends(get_db),
#     current_user = Depends(get_current_user)
# ):
#     current_user.is_online = False
#     db.commit()

#     response.delete_cookie("access_token")
#     response.delete_cookie("refresh_token")

#     return {"message": "Logged out successfully"}

# @router.post("/change-password")
# def change_password(
#     data: ChangePasswordRequest,
#     db: Session = Depends(get_db),
#     current_user: str = Depends(get_current_user)
# ):

#     user = db.query(User).filter(User.email == current_user).first()

#     if not user:
#         raise HTTPException(status_code=404, detail="User not found")

#     # ✅ check old password
#     if not verify_password(data.old_password, user.password):
#         raise HTTPException(status_code=400, detail="Old password is incorrect")

#     # ✅ check new & confirm match
#     if data.new_password != data.confirm_password:
#         raise HTTPException(status_code=400, detail="Passwords do not match")

#     # ✅ update password
#     user.password = hash_password(data.new_password)
#     db.commit()

#     return {"message": "Password changed successfully"}

# def require_roles(allowed_roles: list):
#     def role_checker(current_user = Depends(get_current_user)):
#         if current_user.role not in allowed_roles:
#             raise HTTPException(status_code=403, detail="Not authorized")
#         return current_user
#     return role_checker

# def check_permission(module_name: str):
#     def permission_checker(
#         current_user = Depends(get_current_user),
#         db: Session = Depends(get_db)
#     ):
#         module = db.query(Module).filter(Module.name == module_name).first()

#         if not module:
#             raise HTTPException(status_code=404, detail="Module not found")

#         permission = db.query(RolePermission).filter(
#             RolePermission.role == current_user.role,
#             RolePermission.module_id == module.id
#         ).first()

#         if not permission or not permission.is_enabled:
#             raise HTTPException(status_code=403, detail="Access denied")

#         return current_user

#     return permission_checker

# @router.post("/forgot-password")
# def forgot_password(email: str, db: Session = Depends(get_db)):

#     user = db.query(User).filter(User.email == email).first()

#     if not user:
#         raise HTTPException(status_code=404, detail="User not found")

#     # generate token
#     reset_token = str(uuid.uuid4())

#     user.invite_token = reset_token
#     db.commit()

#     # reset link
#     reset_link = f"http://127.0.0.1:8000/set-password?token={reset_token}"

#     # send email
#     send_email(
#         to_email=user.email,
#         subject="Reset Your Password",
#         body=f"Click this link to reset password:\n\n{reset_link}"
#     )

#     return {"message": "Password reset link sent to email"}
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from fastapi.security import HTTPBearer
from jose import jwt, JWTError
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr
from email.mime.text import MIMEText
from dotenv import load_dotenv
from fastapi import Form
from fastapi.responses import HTMLResponse
import smtplib
import os
import random
import time
import uuid
from pathlib import Path

from fastapi_app.core.database import get_db
from fastapi_app.models.user import User
from fastapi_app.models.module import Module
from fastapi_app.models.role_permission import RolePermission
from fastapi_app.models.otp import OTP
from fastapi_app.models.login_history import LoginHistory  # ← ADD THIS
FRONTEND_URL = os.getenv("FRONTEND_URL")

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


def get_client_info(request: Request):
    """Extract client information from request for login history"""
    
    # Get IP address
    ip_address = request.headers.get("x-forwarded-for")
    if not ip_address:
        ip_address = request.client.host if request.client else "unknown"
    
    # Get user agent
    user_agent = request.headers.get("user-agent", "")
    
    # Device detection
    device_type = "Desktop"
    if "Mobile" in user_agent or "Android" in user_agent or "iPhone" in user_agent:
        device_type = "Mobile"
    elif "Tablet" in user_agent or "iPad" in user_agent:
        device_type = "Tablet"
    
    # Browser detection
    browser = "Unknown"
    if "Chrome" in user_agent:
        browser = "Chrome"
    elif "Firefox" in user_agent:
        browser = "Firefox"
    elif "Safari" in user_agent:
        browser = "Safari"
    elif "Edge" in user_agent:
        browser = "Edge"
    elif "Opera" in user_agent:
        browser = "Opera"
    
    # OS detection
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


@router.get("/test-cookie")
def test_cookie(response: Response):
    response.set_cookie(
        key="test_cookie",
        value="hello",
        httponly=True,
        secure=False,
        samesite="lax",
        path="/"
    )
    return {"message": "cookie set"}


BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

EMAIL_HOST = os.getenv("EMAIL_HOST")
EMAIL_PORT = int(os.getenv("EMAIL_PORT"))
EMAIL_USERNAME = os.getenv("EMAIL_USERNAME")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")
SECRET_KEY = os.environ["SECRET_KEY"]
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    department: str

class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: bool = False

class OTPRequest(BaseModel):
    email: EmailStr

class VerifyOTPRequest(BaseModel):
    email: EmailStr
    otp: str

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    new_password: str
    confirm_password: str

class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str
    confirm_password: str

# ✅ NEW: Forgot Password Request Model
class ForgotPasswordRequest(BaseModel):
    email: EmailStr

# ✅ NEW: Resend OTP Request Model
class ResendOTPRequest(BaseModel):
    email: EmailStr

# ✅ NEW: Reset Password with Token Request Model
class ResetPasswordWithTokenRequest(BaseModel):
    token: str
    new_password: str
    confirm_password: str


def hash_password(password: str):
    hashed = pwd_context.hash(password)
    print("HASHED PASSWORD:", hashed)
    return hashed


def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict, expires_minutes: int = ACCESS_TOKEN_EXPIRE_MINUTES):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def generate_otp():
    return str(random.randint(100000, 999999))


security = HTTPBearer()


from fastapi import Request, Depends, HTTPException
from jose import jwt, JWTError
from sqlalchemy.orm import Session
from jose import jwt, JWTError

def get_current_user(request: Request, db: Session = Depends(get_db)):
    # The panel header selects credentials only; the admin validator still
    # verifies the token signature, type, account status and panel access.
    if request.headers.get("X-IWF-Panel", "").strip().lower() == "admin":
        from fastapi_app.routes.admin_dashboard import get_current_admin

        user = get_current_admin(request, db)
        request.state.auth_panel = "admin"
        return user

    token = None

    # 1. Authorization Header
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.split(" ")[1]

    # 2. User cookie
    if not token:
        token = request.cookies.get("iwf_user_access_token")

    # 3. Admin cookie
    if not token:
        token = request.cookies.get("iwf_admin_access_token")

    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    try:
        print("=" * 50)
        print("AUTH HEADER:", request.headers.get("Authorization"))
        print("TOKEN:", token[:40] if token else "None")
        print("USING USER SECRET_KEY:", SECRET_KEY)

        # Try USER token first
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            request.state.auth_panel = "user"
            print("✅ Decoded with USER secret")

        except JWTError:
            print("⚠️ Failed with USER secret, trying ADMIN secret...")

            from fastapi_app.routes.admin_dashboard import (
                ADMIN_SECRET_KEY,
                ADMIN_ALGORITHM,
            )

            payload = jwt.decode(
                token,
                ADMIN_SECRET_KEY,
                algorithms=[ADMIN_ALGORITHM],
            )
            request.state.auth_panel = "admin"

            print("✅ Decoded with ADMIN secret")

        print("DECODED PAYLOAD:", payload)

        email = payload.get("sub")

        if not email:
            raise HTTPException(status_code=401, detail="Invalid token")

        user = db.query(User).filter(User.email == email).first()

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        if not user.is_active:
            raise HTTPException(status_code=401, detail="User account is inactive or logged out")

        return user

    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

    except Exception as e:
        print("JWT ERROR:", str(e))
        raise

def create_refresh_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=7)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def send_email(to_email: str, subject: str, body: str):
    msg = MIMEText(body, "html")  # ← Change to "html"
    msg["Subject"] = subject
    msg["From"] = EMAIL_USERNAME
    msg["To"] = to_email
    try:
        print("Connecting to SMTP server...")
        server = smtplib.SMTP(EMAIL_HOST, EMAIL_PORT)
        print("Starting TLS...")
        server.starttls()
        print("Logging in...")
        server.login(EMAIL_USERNAME, EMAIL_PASSWORD)
        print("Sending email...")
        server.sendmail(EMAIL_USERNAME, to_email, msg.as_string())
        server.quit()
        print("Email sent successfully")
    except Exception as e:
        print("Email failed:", str(e))


# ✅ NEW: Send OTP Email with HTML Template
def send_otp_email(to_email: str, otp_code: str, user_name: str = "User", is_resend: bool = False):
    """Send OTP via email with HTML template"""
    
    subject = "🔄 New OTP - Support Hub" if is_resend else "🔐 Password Reset OTP - Support Hub"
    title = "New OTP Request" if is_resend else "Password Reset"
    
    html_body = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <style>
            body {{ font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa; }}
            .container {{ background: white; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }}
            .header {{ background: linear-gradient(135deg, #2B7FFF 0%, #4F39F6 100%); padding: 30px; text-align: center; }}
            .header h2 {{ color: white; margin: 0; font-size: 24px; }}
            .content {{ padding: 30px; }}
            .otp-box {{ background: #f0f4ff; padding: 25px; text-align: center; border-radius: 8px; margin: 25px 0; border: 2px dashed #4F39F6; }}
            .otp-code {{ font-size: 42px; font-weight: bold; letter-spacing: 10px; color: #4F39F6; font-family: monospace; }}
            .alert {{ background: #fff3cd; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ffc107; }}
            .alert p {{ color: #856404; font-size: 14px; margin: 0; }}
            .footer {{ text-align: center; padding: 20px; color: #666; font-size: 12px; border-top: 1px solid #e0e0e0; }}
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h2>🔐 {title}</h2>
            </div>
            <div class="content">
                <h3 style="color: #333;">Hello {user_name}!</h3>
                <p style="color: #555; font-size: 16px; line-height: 1.6;">
                    We received a request to reset your password. Use the OTP below to verify your identity:
                </p>
                
                <div class="otp-box">
                    <span class="otp-code">{otp_code}</span>
                </div>
                
                <div class="alert">
                    <p>⏰ This OTP will expire in <strong>1 minute</strong></p>
                </div>
                
                <p style="color: #555; font-size: 14px;">
                    If you didn't request this, please ignore this email.
                </p>
            </div>
            <div class="footer">
                <p>Best regards,<br><strong style="color: #4F39F6;">Support Hub Team</strong></p>
            </div>
        </div>
    </body>
    </html>
    """
    
    try:
        send_email(to_email, subject, html_body)
        return True
    except Exception as e:
        print(f"Failed to send OTP email: {str(e)}")
        return False


@router.post("/create-super-admin", include_in_schema=False)
def create_super_admin(data: UserCreate, db: Session = Depends(get_db)):
    print("RAW PASSWORD:", data.password)
    hashed_pwd = hash_password(data.password)
    print("HASHED PASSWORD:", hashed_pwd)

    new_user = User(
        email=data.email,
        password=hashed_pwd,
        full_name=data.full_name,
        department=data.department,
        role="superadmin"
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {"message": "Super admin created"}

# ✅ LOGIN WITH HISTORY RECORDING AND ALERTS
@router.post("/login")
def login(data: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()

    if not user:
        raise HTTPException(status_code=400, detail="User not found")

    if not user.password:
        raise HTTPException(status_code=400, detail="Password not set. Check email invite.")

    if data.password != data.password.strip():
        raise HTTPException(
            status_code=400,
            detail="Password cannot contain leading or trailing spaces"
        )

    if not verify_password(data.password, user.password):
        raise HTTPException(status_code=400, detail="Invalid password")
    
    user.last_login_at = datetime.utcnow()
    user.is_active = True
    db.commit()

    # Initialize variable
    is_new_device = False
    
    # ✅ RECORD LOGIN HISTORY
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
        
        print("=" * 50)
        print(f"✅ Login recorded for user: {user.email}")
        print(f"   Device: {client_info['device_type']}")
        print(f"   Browser: {client_info['browser']}")
        print(f"   OS: {client_info['operating_system']}")
        print(f"   IP: {client_info['ip_address']}")
        print(f"   Login Alerts Enabled: {user.login_alerts}")
        print("=" * 50)
        
        # ✅ SEND LOGIN ALERT EMAIL (if enabled)
        if user.login_alerts:
            print("📧 Login alerts are ENABLED, checking device...")
            
            # Check if this is a new device
            existing_device = db.query(LoginHistory).filter(
                LoginHistory.user_id == user.id,
                LoginHistory.device_type == client_info["device_type"],
                LoginHistory.browser == client_info["browser"],
                LoginHistory.operating_system == client_info["operating_system"],
                LoginHistory.id != login_record.id
            ).first()

            is_new_device = existing_device is None
            
            # Only send email if it's a new device
            if is_new_device:
                print("📧 SENDING LOGIN ALERT EMAIL...")
                import secrets
                restriction_token = secrets.token_urlsafe(32)
                
                email_body = f"""
                <!DOCTYPE html>
                <html>
                <head>
                    <style>
                        body {{ font-family: Arial, sans-serif; }}
                        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                        .header {{ background: linear-gradient(135deg, #dc2626, #ef4444); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }}
                        .content {{ padding: 20px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px; }}
                        .device-details {{ background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 15px 0; }}
                        .restrict-btn {{ display: inline-block; background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; margin: 10px 0; }}
                        .restrict-btn:hover {{ background: #b91c1c; }}
                        .footer {{ text-align: center; padding: 20px; color: #666; font-size: 12px; }}
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="header">
                            <h2>⚠️ Security Alert: New Login Detected</h2>
                        </div>
                        <div class="content">
                            <p>Hello <strong>{user.full_name or user.email}</strong>,</p>
                            
                            <p>Someone just logged into your account from a new device.</p>
                            
                            <div class="device-details">
                                <h3>📍 Login Details:</h3>
                                <p><strong>Time:</strong> {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}</p>
                                <p><strong>Device:</strong> {client_info['device_type']}</p>
                                <p><strong>Browser:</strong> {client_info['browser']}</p>
                                <p><strong>Operating System:</strong> {client_info['operating_system']}</p>
                                <p><strong>IP Address:</strong> {client_info['ip_address']}</p>
                            </div>
                            
                            <div style="text-align: center;">
                                <a href="http://localhost:5173/restrict-device?token={restriction_token}&device={client_info['device_type']}" class="restrict-btn">
                                    🚫 Restrict This Device
                                </a>
                            </div>
                            
                            <p style="margin-top: 20px;">
                                If it was not you, Kindly use Restrict the device button and change your password for security purpose..!
                            </p>
                            
                            <hr style="margin: 20px 0;">
                            
                            <p style="color: #9ca3af; font-size: 12px;">
                                This is an automated message from Support Hub. If you didn't request this, please change your password immediately.
                            </p>
                        </div>
                    </div>
                </body>
                </html>
                """
                
                send_email(
                    to_email=user.email,
                    subject="⚠️ Security Alert: Someone logged into your account",
                    body=email_body
                )
                print(f"✅ Login alert email sent to {user.email}")
            else:
                print(f"📧 NOT sending email - Same device login")
        else:
            print(f"📧 Login alerts DISABLED for {user.email} - no email sent")
            
    except Exception as e:
        print(f"❌ ERROR in login history/alert: {str(e)}")
        import traceback
        traceback.print_exc()

       # ✅ Remember me = 7 days, otherwise = 30 minutes
    token_expire_minutes = 7 * 24 * 60 if data.remember_me else ACCESS_TOKEN_EXPIRE_MINUTES

    access_token = create_access_token(
        {"sub": user.email},
        expires_minutes=token_expire_minutes
    )
    refresh_token = create_refresh_token({"sub": user.email, "role": user.role})

    # ✅ Cookie age depends on Remember Me
    if data.remember_me:
        access_cookie_age = 7 * 24 * 60 * 60        # 7 days
        refresh_cookie_age = 30 * 24 * 60 * 60      # 30 days
    else:
        access_cookie_age = ACCESS_TOKEN_EXPIRE_MINUTES * 60   # 30 min
        refresh_cookie_age = 7 * 24 * 60 * 60                  # 7 days

    response.set_cookie(
        key="iwf_user_access_token",
        value=access_token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=access_cookie_age,
        path="/"
    )

    response.set_cookie(
        key="iwf_user_refresh_token",
        value=refresh_token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=refresh_cookie_age,
        path="/"
    )

    return {
        "message": "Login successful",
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "department": user.department
        },
        "is_new_device": is_new_device
    }

# ✅ SEND OTP (Existing - Keep this)
@router.post("/send-otp")
def send_otp(email: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=400, detail="User not found")

    otp_code = generate_otp()

    new_otp = OTP(
        email=email,
        otp=otp_code,
        expiry_time=datetime.utcnow() + timedelta(minutes=5),
        is_used=False
    )

    db.add(new_otp)
    db.commit()

    send_email(
        to_email=email,
        subject="Your OTP Code",
        body=f"Your OTP is: {otp_code}"
    )

    return {"message": "OTP sent successfully"}


@router.get("/set-password", response_class=HTMLResponse)
def set_password_page(token: str):
    return f"""
    <html>
    <body>
        <h1>Set Your Password</h1>
        <form method="post" action="/set-password?token={token}">
            Password:<br>
            <input type="password" name="password"><br><br>
            Confirm Password:<br>
            <input type="password" name="confirm_password"><br><br>
            <button type="submit">Submit</button>
        </form>
    </body>
    </html>
    """


@router.post("/set-password")
def set_password(
    token: str,
    password: str = Form(...),
    confirm_password: str = Form(...),
    db: Session = Depends(get_db)
):
    if password != confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    user = db.query(User).filter(User.invite_token == token).first()

    if not user:
        raise HTTPException(status_code=400, detail="Invalid token")

    user.password = hash_password(password)
    user.invite_token = None
    db.commit()

    return HTMLResponse("""
    <h2>Password set successfully ✅</h2>
    <p>You can now close this page and login.</p>
    """)


@router.post("/verify-otp")
def verify_otp(email: str, otp: str, db: Session = Depends(get_db)):
    otp_record = db.query(OTP).filter(
        OTP.email == email,
        OTP.otp == otp
    ).first()

    if not otp_record:
        raise HTTPException(status_code=400, detail="Invalid OTP")

    if otp_record.is_used:
        raise HTTPException(status_code=400, detail="OTP already used")

    if otp_record.expiry_time is None or otp_record.expiry_time < datetime.utcnow():
        raise HTTPException(status_code=400, detail="OTP expired")

    otp_record.is_used = True
    db.commit()

    return {"message": "OTP verified successfully"}


@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    if data.new_password != data.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    otp_record = db.query(OTP).filter(
        OTP.email == data.email,
        OTP.is_used == True
    ).first()

    if not otp_record:
        raise HTTPException(
            status_code=400,
            detail="You must verify OTP before resetting password"
        )

    user = db.query(User).filter(User.email == data.email).first()

    if not user:
        raise HTTPException(status_code=400, detail="User not found")

    user.password = hash_password(data.new_password)
    db.commit()

    return {"message": "Password reset successful"}


# ✅ RESEND OTP (Existing - Keep this)
@router.post("/resend-otp")
def resend_otp(email: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    old_otps = db.query(OTP).filter(
        OTP.email == email,
        OTP.is_used == False
    ).all()

    for otp in old_otps:
        otp.is_used = True

    otp_code = generate_otp()

    new_otp = OTP(
        email=email,
        otp=otp_code,
        expiry_time=datetime.utcnow() + timedelta(minutes=5),
        is_used=False
    )

    db.add(new_otp)
    db.commit()

    return {"message": "OTP resent successfully"}


# ✅ NEW: Forgot Password - Sends OTP instead of link
# ✅ NEW: Forgot Password - Sends OTP instead of link
@router.post("/forgot-password")
def forgot_password(
    request: ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    """Send OTP to user's email for password reset"""
    
    user = db.query(User).filter(User.email == request.email).first()
    
    if not user:
        raise HTTPException(
            status_code=404,
            detail="No account found with this email address."
        )
    
    # Mark old OTPs as used
    old_otps = db.query(OTP).filter(
        OTP.email == request.email,
        OTP.is_used == False
    ).all()
    
    for otp in old_otps:
        otp.is_used = True
    
    t_start = time.time()
    
    # Generate OTP
    otp_code = generate_otp()
    
    # Send OTP via email
    email_sent = send_otp_email(
        to_email=user.email,
        otp_code=otp_code,
        user_name=user.full_name or "User",
        is_resend=False
    )
    
    if not email_sent:
        print("❌ Failed to send password reset OTP")
        raise HTTPException(
            status_code=500,
            detail="Failed to send OTP email. Please try again."
        )
    
    print("✅ Password reset OTP sent")
    
    server_now = datetime.utcnow()
    expiry_time = server_now + timedelta(seconds=60)
    
    # Save OTP to database
    new_otp = OTP(
        email=request.email,
        otp=otp_code,
        expiry_time=expiry_time,
        is_used=False
    )
    db.add(new_otp)
    db.commit()
    
    server_processing_time_ms = int((time.time() - t_start) * 1000)
    
    return {
        "message": "OTP sent successfully",
        "expires_in": 60,
        "expiry_time": expiry_time.isoformat() + "Z",
        "server_time": server_now.isoformat() + "Z",
        "server_processing_time_ms": server_processing_time_ms
    }


# ✅ NEW: Verify OTP and Generate Reset Token
@router.post("/verify-otp-for-reset")
def verify_otp_for_reset(
    request: VerifyOTPRequest,
    db: Session = Depends(get_db)
):
    """Verify OTP and generate reset token for password reset"""
    
    # Find the OTP
    otp_record = db.query(OTP).filter(
        OTP.email == request.email,
        OTP.otp == request.otp
    ).order_by(OTP.id.desc()).first()
    
    if not otp_record:
        raise HTTPException(
            status_code=400,
            detail="Invalid OTP"
        )

    if otp_record.is_used:
        raise HTTPException(
            status_code=400,
            detail="OTP already used"
        )

    if otp_record.expiry_time is None or otp_record.expiry_time <= datetime.utcnow():
        raise HTTPException(
            status_code=400,
            detail="OTP has expired. Please request a new one."
        )
    
    # Mark OTP as used
    otp_record.is_used = True
    db.commit()
    
    # Generate reset token for password reset
    reset_token = str(uuid.uuid4())
    user = db.query(User).filter(User.email == request.email).first()
    
    if not user:
        raise HTTPException(
            status_code=404,
            detail="No account found with this email address."
        )
    
    # Save reset token to user
    user.reset_token = reset_token
    user.reset_token_expires = datetime.utcnow() + timedelta(hours=1)
    db.commit()
    
    return {
        "message": "OTP verified successfully",
        "reset_token": reset_token
    }


# ✅ NEW: Resend OTP for Password Reset
@router.post("/resend-otp-for-reset")
def resend_otp_for_reset(
    request: ResendOTPRequest,
    db: Session = Depends(get_db)
):
    """Resend OTP to user's email for password reset"""
    
    user = db.query(User).filter(User.email == request.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email address.")
    
    # Mark old OTPs as used
    old_otps = db.query(OTP).filter(
        OTP.email == request.email,
        OTP.is_used == False
    ).all()
    
    for otp in old_otps:
        otp.is_used = True
    
    t_start = time.time()
    
    # Generate new OTP
    otp_code = generate_otp()
    
    # Send OTP via email
    email_sent = send_otp_email(
        to_email=user.email,
        otp_code=otp_code,
        user_name=user.full_name or "User",
        is_resend=True
    )
    
    if not email_sent:
        print("❌ Failed to resend password reset OTP")
        raise HTTPException(
            status_code=500,
            detail="Failed to send OTP email. Please try again."
        )
    
    print("✅ Password reset OTP resent")
    
    server_now = datetime.utcnow()
    expiry_time = server_now + timedelta(seconds=60)
    
    new_otp = OTP(
        email=request.email,
        otp=otp_code,
        expiry_time=expiry_time,
        is_used=False
    )
    db.add(new_otp)
    db.commit()
    
    server_processing_time_ms = int((time.time() - t_start) * 1000)
    
    return {
        "message": "OTP resent successfully.",
        "expires_in": 60,
        "expiry_time": expiry_time.isoformat() + "Z",
        "server_time": server_now.isoformat() + "Z",
        "server_processing_time_ms": server_processing_time_ms
    }


# ✅ NEW: Reset Password with Token
@router.post("/reset-password-with-token")
def reset_password_with_token(
    request: ResetPasswordWithTokenRequest,
    db: Session = Depends(get_db)
):
    """Reset password using token from verified OTP"""
    
    # Check if passwords match
    if request.new_password != request.confirm_password:
        raise HTTPException(
            status_code=400,
            detail="Passwords do not match"
        )
    
    # Validate password strength
    import re
    pattern = r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$'
    if not re.match(pattern, request.new_password):
        raise HTTPException(
            status_code=400,
            detail="Password must be at least 8 characters with uppercase, lowercase, number, and special character"
        )
    
    # Find user with valid token
    user = db.query(User).filter(
        User.reset_token == request.token,
        User.reset_token_expires > datetime.utcnow()
    ).first()
    
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired reset token"
        )
    
    # Hash new password
    user.password = hash_password(request.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    
    return {"message": "Password reset successfully"}


# ✅ NEW: Verify Reset Token
@router.get("/verify-reset-token")
def verify_reset_token(
    token: str,
    db: Session = Depends(get_db)
):
    """Verify if reset token is valid"""
    
    user = db.query(User).filter(
        User.reset_token == token,
        User.reset_token_expires > datetime.utcnow()
    ).first()
    
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired reset token"
        )
    
    return {"valid": True, "email": user.email}


@router.get("/protected", include_in_schema=False)
def protected_route(current_user: str = Depends(get_current_user)):
    return {"message": f"Hello {current_user}, you are authorized!"}


@router.post("/refresh-token")
def refresh_token(request: Request, response: Response, db: Session = Depends(get_db)):
    refresh_token = request.cookies.get("iwf_user_refresh_token")

    if not refresh_token:
        raise HTTPException(status_code=401, detail="No refresh token")

    try:
        payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get("sub")

        if email is None:
            raise HTTPException(status_code=401, detail="Invalid refresh token")

        user = db.query(User).filter(User.email == email).first()
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="User account is inactive or logged out")

        new_access_token = create_access_token({"sub": email})

        response.set_cookie(
            key="iwf_user_access_token",
            value=new_access_token,
            httponly=True,
            secure=False,
            samesite="lax",
            max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            path="/"
        )

        return {
            "message": "Access token refreshed",
            "access_token": new_access_token
        }

    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")


@router.post("/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    # Set user offline
    current_user.is_active = False
    db.commit()

    # Delete cookies
    response.delete_cookie("iwf_user_access_token", path="/", samesite="lax")
    response.delete_cookie("iwf_user_refresh_token", path="/", samesite="lax")

    return {
        "message": "Logged out successfully"
    }


@router.get("/me")
def get_current_user_info(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns current authenticated user's info.
    If user is authenticated (valid cookie), returns user data.
    If not authenticated (invalid/expired cookie), returns 401.
    """
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "role": current_user.role,
        "department": current_user.department
    }


@router.post("/change-password")
def change_password(
    data: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # ✅ check old password
    if not verify_password(data.old_password, current_user.password):
        raise HTTPException(status_code=400, detail="Old password is incorrect")

    # ✅ check new & confirm match
    if data.new_password != data.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    # ✅ update password
    current_user.password = hash_password(data.new_password)
    db.commit()

    return {"message": "Password changed successfully"}


def require_roles(allowed_roles: list):
    def role_checker(current_user = Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(status_code=403, detail="Not authorized")
        return current_user
    return role_checker


def check_permission(module_name: str):
    def permission_checker(
        current_user = Depends(get_current_user),
        db: Session = Depends(get_db)
    ):
        module = db.query(Module).filter(Module.name == module_name).first()

        if not module:
            raise HTTPException(status_code=404, detail="Module not found")

        permission = db.query(RolePermission).filter(
            RolePermission.role == current_user.role,
            RolePermission.module_id == module.id
        ).first()

        if not permission or not permission.is_enabled:
            raise HTTPException(status_code=403, detail="Access denied")

        return current_user

    return permission_checker
