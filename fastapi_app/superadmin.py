import sys
import os

sys.path.append(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
)

from sqlalchemy import func

from fastapi_app.core.database import SessionLocal, Base, engine
from fastapi_app.models.user import User
from fastapi_app.routes.auth import hash_password
from fastapi_app.core.seed_data import seed_modules, seed_roles

# Import models required for table creation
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
import fastapi_app.models.ai_insights
import fastapi_app.models.department
import fastapi_app.models.project
import fastapi_app.models.team
import fastapi_app.models.team_member
import fastapi_app.models.project_team
import fastapi_app.models.module
import fastapi_app.models.role_permission
import fastapi_app.models.admin_settings

# Create missing database tables
Base.metadata.create_all(bind=engine)


def create_super_admin():
    db = SessionLocal()

    try:
        # STEP 1: Fallback seed modules
        print("Checking modules...")
        seed_modules(db)

        # STEP 2: Fallback seed roles and permissions
        print("Checking roles and permissions...")
        seed_roles(db)

        print("Modules, roles and permissions checked.")

        # STEP 3: Get Super Admin credentials
        email = input("Enter email: ").strip()
        password = input("Enter password: ")

        if not email or not password:
            print("Email and password are required.")
            return

        # STEP 4: Check whether user already exists
        existing_user = db.query(User).filter(
            func.lower(User.email) == email.lower()
        ).first()

        if existing_user:
            print("User already exists.")
            return

        # STEP 5: Hash password
        hashed_pwd = hash_password(password)

        # STEP 6: Create Super Admin user
        new_user = User(
            email=email,
            password=hashed_pwd,
            role="super_admin"
        )

        db.add(new_user)
        db.commit()

        print("Super admin created successfully.")

    except Exception as e:
        db.rollback()
        print(f"Error: {e}")

    finally:
        db.close()


if __name__ == "__main__":
    create_super_admin()
