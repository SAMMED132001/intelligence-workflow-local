from fastapi import Depends, HTTPException, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

from fastapi_app.core.database import get_db
from fastapi_app.models.module import Module
from fastapi_app.models.role_permission import Role, RolePermission, UserPermission
from fastapi_app.models.user import User
from fastapi_app.routes.auth import get_current_user


def normalize_role(value: str) -> str:
    return (value or "").strip().lower().replace(" ", "_").replace("-", "_")


def get_module_permission(db: Session, current_user: User, module_name: str):
    """Return the role and optional permission row for a module."""
    user_role = normalize_role(current_user.role)
    role = db.query(Role).filter(
        func.lower(
            func.replace(func.replace(Role.name, " ", "_"), "-", "_")
        ) == user_role
    ).first()

    module = db.query(Module).filter(Module.name == module_name).first()

    if not role or not module:
        raise HTTPException(status_code=403, detail="Permission setup not found")

    if not role.is_admin:
        user_override = db.query(UserPermission).filter(
            UserPermission.user_id == current_user.id,
            UserPermission.module_id == module.id,
        ).first()
        if user_override:
            return role, module, user_override

    permission = db.query(RolePermission).filter(
        RolePermission.role_id == role.id,
        RolePermission.module_id == module.id,
    ).first()

    return role, module, permission


def module_permission_status(db: Session, current_user: User, module_name: str) -> dict:
    """Return action flags; every authenticated user has read-only access."""
    role, module, permission = get_module_permission(db, current_user, module_name)

    if role.is_admin:
        return {
            "module_id": module.id,
            "module_name": module.name,
            "is_enabled": True,
            "can_view": True,
            "can_create": True,
            "can_edit": True,
            "can_delete": True,
        }

    return {
        "module_id": module.id,
        "module_name": module.name,
        "is_enabled": bool(permission and permission.is_enabled),
        "can_view": True,
        "can_create": bool(permission and permission.is_enabled and permission.can_create),
        "can_edit": bool(permission and permission.is_enabled and permission.can_edit),
        "can_delete": bool(permission and permission.is_enabled and permission.can_delete),
    }


def require_permission(module_name: str, action: str, *, allow_user_panel: bool = False):
    def checker(
        request: Request,
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ):
        # Only explicitly shared user operations bypass admin module settings.
        # The panel comes from verified authentication, never a client header.
        if allow_user_panel and getattr(request.state, "auth_panel", None) == "user":
            return current_user

        role, _, permission = get_module_permission(db, current_user, module_name)

        if role.is_admin:
            return current_user

        # Every authenticated user can view modules. Role permissions grant
        # only write actions, leaving disabled modules read-only.
        if action == "view":
            return current_user

        if not permission or not permission.is_enabled:
            raise HTTPException(status_code=403, detail="Module action denied")

        action_column = {
            "view": permission.can_view,
            "create": permission.can_create,
            "edit": permission.can_edit,
            "delete": permission.can_delete,
        }.get(action)

        if action_column is not True:
            raise HTTPException(
                status_code=403,
                detail=f"You do not have {action} permission for {module_name}"
            )

        return current_user

    return checker
