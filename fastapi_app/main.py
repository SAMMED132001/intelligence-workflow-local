# from fastapi import FastAPI
# from fastapi.staticfiles import StaticFiles
# from fastapi_app.core.database import Base, engine
# from fastapi_app.models import ai_insights
# from fastapi.middleware.cors import CORSMiddleware
# import os

# # =========================
# # IMPORT ALL MODELS
# # =========================
# import fastapi_app.models.user
# import fastapi_app.models.otp
# import fastapi_app.models.ticket
# import fastapi_app.models.product
# import fastapi_app.models.user_notification
# import fastapi_app.models.admin_notification
# import fastapi_app.models.orchestration
# import fastapi_app.models.workflow
# import fastapi_app.models.workflow_execution_log
# import fastapi_app.models.user_activity_log
# import fastapi_app.models.ticket_history
# import fastapi_app.routes.my_tasks as my_tasks

# # =========================
# # IMPORT ROUTES
# # =========================
# from fastapi_app.routes import auth
# from fastapi_app.routes import ticket
# from fastapi_app.routes import activity
# from fastapi_app.routes import my_tasks
# from fastapi_app.routes import team
# from fastapi_app.routes import workflow
# from fastapi_app.routes import user_notification
# from fastapi_app.routes import admin_notification
# from fastapi_app.routes import orchestration
# from fastapi_app.routes import ai_insights

# import fastapi_app.routes.users as users

# app = FastAPI(
#     title="Ticket Management System API",
#     description="Authentication, Ticket, and Product Management APIs",
#     version="1.0.0",
#     openapi_tags=[
#         {"name": "Users"},
#         {"name": "Authentication"},
#         {"name": "Ticket Management"},
#     ]
# )

# Base.metadata.create_all(bind=engine)

# BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# app.mount(
#     "/ticket_uploads",
#     StaticFiles(
#         directory=os.path.join(BASE_DIR, "fastapi_app", "ticket_uploads")
#     ),
#     name="ticket_uploads"
# )

# app.include_router(ticket.router)
# app.include_router(auth.router)
# app.include_router(users.router)
# app.include_router(user_notification.router)
# app.include_router(activity.router)
# app.include_router(my_tasks.router)
# app.include_router(team.router)
# app.include_router(workflow.router)
# app.include_router(admin_notification.router)
# app.include_router(orchestration.router)
# app.include_router(ai_insights.router)
# app.include_router(my_tasks.router)

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=[
#         "http://localhost:5173", 
#     ],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# @app.get("/")
# def home():
#     return {"message": "IWF Project Running 🚀"}

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi_app.core.database import Base, engine
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import os


# =========================
# IMPORT ALL MODELS
# =========================
import fastapi_app.models.user
import fastapi_app.models.otp
import fastapi_app.models.ticket
import fastapi_app.models.product
import fastapi_app.models.user_notification
import fastapi_app.models.admin_notification
import fastapi_app.models.orchestration
import fastapi_app.models.workflow
import fastapi_app.models.workflow_execution_log
import fastapi_app.models.user_activity_log
import fastapi_app.models.ticket_history
import fastapi_app.models.department
import fastapi_app.models.project
import fastapi_app.models.team
import fastapi_app.models.team_member
import fastapi_app.models.project_team
import fastapi_app.models.module
import fastapi_app.models.role_permission
import fastapi_app.models.admin_settings

# =========================
# IMPORT ROUTES
# =========================
from fastapi_app.routes import auth
from fastapi_app.routes import ticket
from fastapi_app.routes import activity
from fastapi_app.routes import my_tasks
from fastapi_app.routes import team
from fastapi_app.routes import workflow
from fastapi_app.routes import user_notification
from fastapi_app.routes import admin_notification
from fastapi_app.routes import orchestration
from fastapi_app.routes import ai_insights
from fastapi_app.routes import sla_dashboard
from fastapi_app.routes import reports
from fastapi_app.routes import department
from fastapi_app.routes import project
from fastapi_app.routes import admin_user_management  # ← CHANGED from 'users' to 'user_management'
from fastapi_app.routes import team_member
from fastapi_app.routes import project_teams
from fastapi_app.routes import users
from fastapi_app.routes import role_permission


# for Role permissions imported one
from fastapi_app.core.database import SessionLocal
from fastapi_app.core.seed_data import seed_modules, seed_roles
from fastapi_app.services.daily_admin_report import weekly_report_scheduler

# fastapi_app/main.py
from fastapi_app.routes.admin_dashboard import router as admin_dashboard_router
from fastapi_app.routes.ai import router as ai_router
from fastapi_app.routes import workflow_builder
from fastapi_app.services.scheduler_service import start_scheduler, stop_scheduler

# Add to your app


app = FastAPI(
    title="Ticket Management System API",
    description="Authentication, Ticket, and Product Management APIs",
    version="1.0.0",
    openapi_tags=[
        {"name": "User Management"},
        {"name": "Authentication"},
        {"name": "Ticket Management"},
        {"name": "Teams"},
        {"name": "Projects"},
        {"name": "Departments"},
    ]
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[ "*",
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
         "http://localhost:5174",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Create database tables
Base.metadata.create_all(bind=engine)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Create directories if they don't exist
ticket_uploads_dir = os.path.join(BASE_DIR, "fastapi_app", "ticket_uploads")
os.makedirs(ticket_uploads_dir, exist_ok=True)

profile_uploads_dir = os.path.join(BASE_DIR, "fastapi_app", "profilepic_uploads")
os.makedirs(profile_uploads_dir, exist_ok=True)

# Mount static files
app.mount(
    "/ticket_uploads",
    StaticFiles(directory=ticket_uploads_dir),
    name="ticket_uploads"
)

app.mount(
    "/profilepic_uploads",
    StaticFiles(directory=profile_uploads_dir),
    name="profilepic_uploads"
)

@app.on_event("startup")
def on_startup():
    start_scheduler()

@app.on_event("shutdown")
def on_shutdown():
    stop_scheduler()

# Include routers
app.include_router(auth.router)
app.include_router(admin_user_management.router)  # ← CHANGED from 'users.router' to 'user_management.router'
app.include_router(ticket.router)
app.include_router(user_notification.router)
app.include_router(activity.router)
app.include_router(my_tasks.router)
app.include_router(team.router)
app.include_router(workflow.router)
app.include_router(admin_notification.router)
app.include_router(orchestration.router)
app.include_router(ai_insights.router)
app.include_router(reports.router)
app.include_router(sla_dashboard.router)
app.include_router(department.router)
app.include_router(project.router)
app.include_router(team_member.router)
app.include_router(project_teams.router)
app.include_router(users.router)
app.include_router(admin_dashboard_router)
app.include_router(role_permission.router)
app.include_router(ai_router)
app.include_router(workflow_builder.router)




# print("\n========= REGISTERED ROUTES =========")

# for route in app.routes:
#     methods = ",".join(route.methods) if hasattr(route, "methods") else ""
#     print(methods, route.path)

# print("=====================================\n")

# =========================
# ROOT ENDPOINT
# =========================
@app.get("/")
def home():
    return {"message": "IWF Project Running "}

# =========================
# HEALTH CHECK
# =========================
@app.get("/health")
def health_check():
    from datetime import datetime
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat()
    }

weekly_report_task = None


@app.on_event("startup")
async def startup():
    global weekly_report_task

    db = SessionLocal()

    try:
        seed_modules(db)
        seed_roles(db)
    finally:
        db.close()

    weekly_report_task = asyncio.create_task(weekly_report_scheduler())


@app.on_event("shutdown")
async def shutdown():
    if weekly_report_task:
        weekly_report_task.cancel()
        try:
            await weekly_report_task
        except asyncio.CancelledError:
            pass
