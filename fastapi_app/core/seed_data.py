#fastapi_app/core/seed_data.py
from sqlalchemy.orm import Session
from sqlalchemy import func

from fastapi_app.models.module import Module
from fastapi_app.models.role_permission import Role, RolePermission


def seed_modules(db: Session):

    sidebar_modules = [
        ("Overview", "System dashboard"),
        ("Department Management", "Manage departments & priorities"),
        ("Project Management", "Manage projects & timelines"),
        ("User Management", "Manage users & roles"),
        ("Role Permissions", "Manage roles & permissions"),
        ("Ticket Management", "Assign & track tickets"),
        ("Team Management", "Teams, leaders & members"),
        ("Workflows", "Automation workflows"),
        ("Orchestration", "Execution engine"),
        ("AI Insights", "ML analytics"),
        ("Monitoring & Analytics", "System metrics & Performance"),
        ("Notifications", "Alert management"),
        ("Admin Settings", "System config"),
    ]

    for name, description in sidebar_modules:

        exists = db.query(Module).filter(
            func.lower(Module.name) == func.lower(name)
        ).first()

        if not exists:
            db.add(
                Module(
                    name=name,
                    description=description,
                    is_core=True
                )
            )

    db.commit()


def seed_roles(db: Session):

    modules = db.query(Module).all()

    default_roles = [
        ("Super Admin", True),
        ("Admin", True),
    ]

    for role_name, is_admin in default_roles:

        role = db.query(Role).filter(
            func.lower(Role.name) == func.lower(role_name)
        ).first()

        if not role:
            role = Role(
                name=role_name,
                is_admin=is_admin
            )
            db.add(role)
            db.flush()

        for module in modules:

            permission = db.query(RolePermission).filter(
                RolePermission.role_id == role.id,
                RolePermission.module_id == module.id
            ).first()

            if not permission:
                db.add(
                    RolePermission(
                        role_id=role.id,
                        module_id=module.id,
                        is_enabled=True,
                        can_view=True,
                        can_create=True,
                        can_edit=True,
                        can_delete=True,
                    )
                )

    db.commit()