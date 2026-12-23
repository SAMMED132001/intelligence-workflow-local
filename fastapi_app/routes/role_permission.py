from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func
from sqlalchemy.orm import Session
import logging

from fastapi_app.core.database import get_db
from fastapi_app.models.module import Module
from fastapi_app.models.role_permission import Role, RolePermission, UserPermission
from fastapi_app.models.user import User
from fastapi_app.models.user_activity_log import UserActivityLog
from fastapi import Request
from fastapi_app.core.permissions import require_permission

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(tags=["Role Permissions"])


class RoleOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    total_modules: int
    core_modules: int

    model_config = ConfigDict(from_attributes=True)


class PermissionOut(BaseModel):
    id: int
    module_id: int
    module_name: str
    module_description: Optional[str] = None
    is_core: bool
    is_enabled: bool
    can_view: bool
    can_create: bool
    can_edit: bool
    can_delete: bool

    model_config = ConfigDict(from_attributes=True)


class PermissionToggleRequest(BaseModel):
    is_enabled: bool
    can_view: bool
    can_create: bool
    can_edit: bool
    can_delete: bool


class BulkPermissionItem(BaseModel):
    permission_id: int
    is_enabled: bool
    can_view: bool
    can_create: bool
    can_edit: bool
    can_delete: bool


class BulkPermissionSaveRequest(BaseModel):
    permissions: List[BulkPermissionItem]


class RolePermissionsResponse(BaseModel):
    role_id: int
    role_name: str
    permissions: List[PermissionOut]

    model_config = ConfigDict(from_attributes=True)


class UserPermissionOut(BaseModel):
    id: int
    module_id: int
    module_name: str
    module_description: Optional[str] = None
    is_core: bool
    is_enabled: bool
    can_view: bool
    can_create: bool
    can_edit: bool
    can_delete: bool
    is_overridden: bool = False

    model_config = ConfigDict(from_attributes=True)


class UserPermissionsResponse(BaseModel):
    user_id: int
    user_name: Optional[str] = None
    role_id: Optional[int] = None
    role_name: Optional[str] = None
    has_overrides: bool = False
    permissions: List[UserPermissionOut]

    model_config = ConfigDict(from_attributes=True)


class UserBulkPermissionItem(BaseModel):
    module_id: int
    is_enabled: bool
    can_view: bool
    can_create: bool
    can_edit: bool
    can_delete: bool


class UserBulkPermissionSaveRequest(BaseModel):
    permissions: List[UserBulkPermissionItem]


class CreateRoleRequest(BaseModel):
    name: str
    description: Optional[str] = None


class CreateRoleResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    message: str


class UpdateRoleRequest(BaseModel):
    description: Optional[str] = None


class CreateModuleRequest(BaseModel):
    name: str
    description: Optional[str] = None
    is_core: bool = False


_ROLE_PERMISSION_PAGE_ROLES = {"team leader", "business user", "viewer"}


def _get_all_roles(db: Session) -> List[RoleOut]:
    """Get all roles with module counts"""
    try:
        # Get all roles (including admin)
        all_roles = db.query(Role).order_by(Role.id).all()
        
        # Get all modules count for reference
        total_modules_count = db.query(Module).count()
        
        result = []
        for role in all_roles:
            # Count total permissions for this role
            total_modules = (
                db.query(func.count(RolePermission.id))
                .filter(RolePermission.role_id == role.id)
                .scalar() or 0
            )
            
            # Count enabled permissions
            core_modules = (
                db.query(func.count(RolePermission.id))
                .filter(
                    RolePermission.role_id == role.id,
                    RolePermission.is_enabled == True,
                )
                .scalar() or 0
            )
            
            # If no permissions exist, use total modules count
            if total_modules == 0:
                total_modules = total_modules_count
                core_modules = 0

            result.append(
                RoleOut(
                    id=role.id,
                    name=role.name,
                    description=role.description,
                    total_modules=total_modules,
                    core_modules=core_modules,
                )
            )

        return result
    except Exception as e:
        logger.error(f"Error in _get_all_roles: {str(e)}")
        return []


def _get_role_permissions(db: Session, role_id: int) -> List[PermissionOut]:
    """Get permissions for a specific role"""
    try:
        role = db.query(Role).filter(Role.id == role_id).first()
        if not role:
            raise HTTPException(status_code=404, detail="Role not found")

        # Get all modules
        all_modules = db.query(Module).order_by(Module.id).all()
        
        if not all_modules:
            return []

        result = []

        # For admin/super_admin roles - ALL permissions TRUE
        if role.is_admin:
            for mod in all_modules:
                result.append(
                    PermissionOut(
                        id=mod.id,
                        module_id=mod.id,
                        module_name=mod.name,
                        module_description=mod.description,
                        is_core=mod.is_core,
                        is_enabled=True,
                        can_view=True,
                        can_create=True,
                        can_edit=True,
                        can_delete=True,
                    )
                )
            return result

        # For non-admin roles, get existing permissions or create defaults
        existing_perms = (
            db.query(RolePermission)
            .filter(RolePermission.role_id == role.id)
            .all()
        )
        
        # Create a map of module_id -> permission
        perm_map = {perm.module_id: perm for perm in existing_perms}
        
        for mod in all_modules:
            if mod.id in perm_map:
                perm = perm_map[mod.id]
                result.append(
                    PermissionOut(
                        id=perm.id,
                        module_id=mod.id,
                        module_name=mod.name,
                        module_description=mod.description,
                        is_core=mod.is_core,
                        is_enabled=perm.is_enabled,
                        can_view=perm.can_view,
                        can_create=perm.can_create,
                        can_edit=perm.can_edit,
                        can_delete=perm.can_delete,
                    )
                )
            else:
                # Create default permission (all disabled)
                try:
                    new_perm = RolePermission(
                        role_id=role.id,
                        module_id=mod.id,
                        is_enabled=True,
                        can_view=True,
                        can_create=False,
                        can_edit=False,
                        can_delete=False
                    )
                    db.add(new_perm)
                    db.flush()  # Get the ID without committing
                    
                    result.append(
                        PermissionOut(
                            id=new_perm.id,
                            module_id=mod.id,
                            module_name=mod.name,
                            module_description=mod.description,
                            is_core=mod.is_core,
                            is_enabled=False,
                            can_view=True,
                            can_create=False,
                            can_edit=False,
                            can_delete=False,
                        )
                    )
                except Exception as e:
                    logger.warning(f"Could not create default permission for module {mod.id}: {str(e)}")
                    # Still add a placeholder permission
                    result.append(
                        PermissionOut(
                            id=0,  # Temporary ID
                            module_id=mod.id,
                            module_name=mod.name,
                            module_description=mod.description,
                            is_core=mod.is_core,
                            is_enabled=True,
                            can_view=True,
                            can_create=False,
                            can_edit=False,
                            can_delete=False,
                        )
                    )
        
        # Commit after processing all modules
        db.commit()
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in _get_role_permissions for role {role_id}: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to get permissions: {str(e)}")


def _update_single_permission(
    db: Session, role_id: int, permission_id: int, request: PermissionToggleRequest
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if role.is_admin:
        raise HTTPException(
            status_code=403,
            detail="Cannot modify permissions for an Administrator role",
        )

    permission = (
        db.query(RolePermission)
        .filter(
            RolePermission.id == permission_id,
            RolePermission.role_id == role_id,
        )
        .first()
    )

    if not permission:
        raise HTTPException(status_code=404, detail="Permission not found")

    try:
        permission.is_enabled = request.is_enabled
        permission.can_view = request.can_view
        permission.can_create = request.can_create
        permission.can_edit = request.can_edit
        permission.can_delete = request.can_delete
        db.commit()
        db.refresh(permission)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

    return permission


def _bulk_save_permissions(db: Session, role_id: int, permissions: List[BulkPermissionItem], activity_log=None):
    try:
        saved_count = 0
        for item in permissions:
            permission = (
                db.query(RolePermission)
                .filter(
                    RolePermission.id == item.permission_id,
                    RolePermission.role_id == role_id
                )
                .first()
            )
            if not permission:
                logger.warning(f"Permission with id {item.permission_id} not found for role {role_id}")
                continue

            # Check if role is admin
            role = db.query(Role).filter(Role.id == permission.role_id).first()
            if role and role.is_admin:
                raise HTTPException(
                    status_code=403,
                    detail="Cannot modify permissions for an Administrator role",
                )

            # Check for Business User core modules
            if role and role.name == "Business User":
                module = db.query(Module).filter(Module.id == permission.module_id).first()
                if module and module.is_core and item.is_enabled == False:
                    raise HTTPException(
                        status_code=403,
                        detail="Cannot disable core module for Business User",
                    )

            # Update all fields
            permission.is_enabled = item.is_enabled
            permission.can_view = item.can_view
            permission.can_create = item.can_create
            permission.can_edit = item.can_edit
            permission.can_delete = item.can_delete
            saved_count += 1

        if activity_log is not None and saved_count:
            db.add(activity_log)
        db.commit()
        logger.info(f"Successfully updated {len(permissions)} permissions for role {role_id}")
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error in _bulk_save_permissions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to save permissions: {str(e)}")


def _reset_role_permissions(db: Session, role_id: int, activity_log=None):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if role.is_admin:
        raise HTTPException(
            status_code=403,
            detail="Cannot reset permissions for an Administrator role",
        )

    try:
        db.query(RolePermission).filter(RolePermission.role_id == role_id).update(
            {"is_enabled": False, "can_view": False, "can_create": False, "can_edit": False, "can_delete": False}, 
            synchronize_session=False
        )
        if activity_log is not None:
            db.add(activity_log)
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


def _role_activity(user_id, action, role_name, details):
    # Roles have no creation timestamp column; persist the actual save time.
    return UserActivityLog(
        user_id=user_id,
        action_type=action,
        description=f"Role '{role_name}' {details}",
        created_at=datetime.now(timezone.utc),
    )


# ==================== ENDPOINTS ====================

@router.get("/roles", response_model=List[RoleOut])
def api_get_all_roles(db: Session = Depends(get_db)):
    """Get all roles with module counts"""
    return _get_all_roles(db)


@router.get("/roles/{role_id}/permissions", response_model=RolePermissionsResponse)
def api_get_role_permissions(role_id: int, db: Session = Depends(get_db)):
    """Get permissions for a specific role"""
    try:
        logger.info(f"Fetching permissions for role {role_id}")
        
        role = db.query(Role).filter(Role.id == role_id).first()
        if not role:
            logger.warning(f"Role {role_id} not found")
            raise HTTPException(status_code=404, detail=f"Role with id {role_id} not found")
        
        logger.info(f"Found role: {role.name}, is_admin: {role.is_admin}")
        
        permissions = _get_role_permissions(db, role_id)
        logger.info(f"Retrieved {len(permissions)} permissions for role {role_id}")
        
        return RolePermissionsResponse(
            role_id=role_id,
            role_name=role.name,
            permissions=permissions,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in api_get_role_permissions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to get role permissions: {str(e)}")


@router.patch("/roles/{role_id}/permissions/{permission_id}")
def api_update_single_permission(
    role_id: int,
    permission_id: int,
    request: PermissionToggleRequest,
    db: Session = Depends(get_db),
):
    _update_single_permission(db, role_id, permission_id, request)
    return {"message": "Permission updated successfully"}


@router.put("/roles/{role_id}/permissions")
def api_bulk_save_permissions(
    role_id: int,
    request: BulkPermissionSaveRequest,
    db: Session = Depends(get_db),
     current_user=Depends(
        require_permission("Role Permissions", "create")
    )
):
    """
    Bulk save permissions for a role.
    Expects: { "permissions": [ { "permission_id": 1, "is_enabled": true, "can_view": true, "can_create": false, "can_edit": false, "can_delete": false } ] }
    """
    # Log the request for debugging
    logger.info(f"Received bulk permission request for role {role_id}")
    logger.info(f"Request data: {request.model_dump()}")
    
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    
    if role.is_admin:
        raise HTTPException(
            status_code=403,
            detail="Cannot modify permissions for an Administrator role",
        )

    if not request.permissions:
        raise HTTPException(
            status_code=400,
            detail="No permissions provided to update",
        )

    _bulk_save_permissions(db, role_id, request.permissions, activity_log=_role_activity(
        current_user.id, "updated_role_permissions", role.name, "permissions saved"
    ))
    return {"message": "Permissions bulk updated successfully"}


@router.post("/roles/{role_id}/permissions/reset")
def api_reset_role_permissions(role_id: int, db: Session = Depends(get_db), current_user=Depends(
        require_permission("Role Permissions", "edit")
    )):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    _reset_role_permissions(db, role_id, activity_log=_role_activity(
        current_user.id, "reset_role_permissions", role.name, "permissions reset to disabled"
    ))
    return {"message": "Permissions reset to disabled successfully"}


@router.get("/users/{user_id}/permissions", response_model=UserPermissionsResponse)
def api_get_user_permissions(user_id: int, db: Session = Depends(get_db)):
    """Get permissions for a specific user, including role defaults and any user-level overrides."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user_role = (user.role or "").strip().lower()
    role = db.query(Role).filter(func.lower(Role.name) == user_role).first()
    if not role:
        role = db.query(Role).filter(
            func.lower(
                func.replace(func.replace(Role.name, " ", "_"), "-", "_")
            ) == user_role.replace(" ", "_").replace("-", "_")
        ).first()

    all_modules = db.query(Module).order_by(Module.id).all()
    if not all_modules:
        return UserPermissionsResponse(
            user_id=user.id,
            user_name=user.full_name or user.email,
            role_id=role.id if role else None,
            role_name=role.name if role else user.role,
            has_overrides=False,
            permissions=[]
        )

    # Admin users always have all permissions enabled
    if (role and role.is_admin) or user_role in ("admin", "super_admin", "superadmin"):
        return UserPermissionsResponse(
            user_id=user.id,
            user_name=user.full_name or user.email,
            role_id=role.id if role else None,
            role_name=role.name if role else user.role,
            has_overrides=False,
            permissions=[
                UserPermissionOut(
                    id=mod.id,
                    module_id=mod.id,
                    module_name=mod.name,
                    module_description=mod.description,
                    is_core=mod.is_core,
                    is_enabled=True,
                    can_view=True,
                    can_create=True,
                    can_edit=True,
                    can_delete=True,
                    is_overridden=False
                )
                for mod in all_modules
            ]
        )

    # Fetch role defaults
    role_perms = {}
    if role:
        role_perm_records = db.query(RolePermission).filter(RolePermission.role_id == role.id).all()
        role_perms = {rp.module_id: rp for rp in role_perm_records}

    # Fetch user overrides
    user_overrides = {
        up.module_id: up
        for up in db.query(UserPermission).filter(UserPermission.user_id == user.id).all()
    }

    result = []
    for mod in all_modules:
        if mod.id in user_overrides:
            override = user_overrides[mod.id]
            result.append(
                UserPermissionOut(
                    id=override.id,
                    module_id=mod.id,
                    module_name=mod.name,
                    module_description=mod.description,
                    is_core=mod.is_core,
                    is_enabled=override.is_enabled,
                    can_view=override.can_view,
                    can_create=override.can_create,
                    can_edit=override.can_edit,
                    can_delete=override.can_delete,
                    is_overridden=True,
                )
            )
        elif mod.id in role_perms:
            rp = role_perms[mod.id]
            result.append(
                UserPermissionOut(
                    id=rp.id,
                    module_id=mod.id,
                    module_name=mod.name,
                    module_description=mod.description,
                    is_core=mod.is_core,
                    is_enabled=rp.is_enabled,
                    can_view=rp.can_view,
                    can_create=rp.can_create,
                    can_edit=rp.can_edit,
                    can_delete=rp.can_delete,
                    is_overridden=False,
                )
            )
        else:
            result.append(
                UserPermissionOut(
                    id=0,
                    module_id=mod.id,
                    module_name=mod.name,
                    module_description=mod.description,
                    is_core=mod.is_core,
                    is_enabled=False,
                    can_view=True,
                    can_create=False,
                    can_edit=False,
                    can_delete=False,
                    is_overridden=False,
                )
            )

    return UserPermissionsResponse(
        user_id=user.id,
        user_name=user.full_name or user.email,
        role_id=role.id if role else None,
        role_name=role.name if role else user.role,
        has_overrides=len(user_overrides) > 0,
        permissions=result,
    )


@router.put("/users/{user_id}/permissions")
def api_save_user_permissions(
    user_id: int,
    request: UserBulkPermissionSaveRequest,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Role Permissions", "create")),
):
    """
    Save or update permission overrides for an individual user.
    Does NOT modify the underlying role permissions or other users.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user_role = (user.role or "").strip().lower()
    if user_role in ("admin", "super_admin", "superadmin"):
        raise HTTPException(
            status_code=403,
            detail="Cannot modify permissions for an Administrator account",
        )

    if not request.permissions:
        raise HTTPException(status_code=400, detail="No permissions provided")

    try:
        saved_count = 0
        for item in request.permissions:
            override = db.query(UserPermission).filter(
                UserPermission.user_id == user_id,
                UserPermission.module_id == item.module_id,
            ).first()

            if override:
                override.is_enabled = item.is_enabled
                override.can_view = item.can_view
                override.can_create = item.can_create
                override.can_edit = item.can_edit
                override.can_delete = item.can_delete
            else:
                new_override = UserPermission(
                    user_id=user_id,
                    module_id=item.module_id,
                    is_enabled=item.is_enabled,
                    can_view=item.can_view,
                    can_create=item.can_create,
                    can_edit=item.can_edit,
                    can_delete=item.can_delete,
                )
                db.add(new_override)
            saved_count += 1

        db.add(
            UserActivityLog(
                user_id=current_user.id,
                action_type="updated_user_permissions",
                description=f"User '{user.full_name or user.email}' permissions overridden ({saved_count} modules)",
                created_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
        return {"message": "User permissions saved successfully"}
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        logger.error(f"Error saving user permissions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to save user permissions: {str(e)}")


@router.post("/users/{user_id}/permissions/reset")
def api_reset_user_permissions(
    user_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_permission("Role Permissions", "edit")),
):
    """
    Reset user permissions back to role defaults by clearing all overrides for this user.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    try:
        db.query(UserPermission).filter(UserPermission.user_id == user_id).delete(synchronize_session=False)
        db.add(
            UserActivityLog(
                user_id=current_user.id,
                action_type="reset_user_permissions",
                description=f"User '{user.full_name or user.email}' permissions reset to role defaults",
                created_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
        return {"message": "User permissions reset to role defaults successfully"}
    except Exception as e:
        db.rollback()
        logger.error(f"Error resetting user permissions: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to reset user permissions: {str(e)}")


@router.post("/roles", response_model=CreateRoleResponse)
def create_role(
    request: CreateRoleRequest,
    db: Session = Depends(get_db),
     current_user=Depends(
        require_permission("Role Permissions", "create")
    )
):
    if not any(character.isalnum() for character in request.name):
        raise HTTPException(
            status_code=400,
            detail="Role name must contain at least one letter or number."
        )

    if request.description and len(request.description.strip()) > 20:
        raise HTTPException(
            status_code=400,
            detail="Role description cannot exceed 20 characters."
        )

    # Check if role already exists
    existing = db.query(Role).filter(
        func.lower(Role.name) == func.lower(request.name)
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Role '{request.name}' already exists"
        )

    try:
        # Create role
        new_role = Role(
            name=request.name,
            description=request.description,
            is_admin=False
        )

        db.add(new_role)
        db.flush()

       

        # Get all modules
        modules = (
            db.query(Module)
            .order_by(Module.id)
            .all()
        )

        if not modules:
            raise HTTPException(
                status_code=400,
                detail="No modules found. Please add sidebar modules first."
            )

        # Create permissions for every module
        for module in modules:
            db.add(
               RolePermission(
    role_id=new_role.id,
    module_id=module.id,
    is_enabled=False,
    can_view=True,
    can_create=False,
    can_edit=False,
    can_delete=False
)
            )

        db.add(_role_activity(current_user.id, "created_role", new_role.name,
                              "created with module permissions"))
        db.commit()
        db.refresh(new_role)

        return CreateRoleResponse(
            id=new_role.id,
            name=new_role.name,
            description=new_role.description,
            message="Role created successfully"
        )

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.put("/roles/{role_id}")
def update_role(
    role_id: int,
    request: UpdateRoleRequest,
    db: Session = Depends(get_db),
    current_user=Depends(
        require_permission("Role Permissions", "edit")
    )
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if request.description is not None:
        desc = request.description.strip()
        if len(desc) > 20:
            raise HTTPException(
                status_code=400,
                detail="Role description cannot exceed 20 characters."
            )
        role.description = desc if desc else None

    try:
        db.commit()
        db.refresh(role)
        return {
            "id": role.id,
            "name": role.name,
            "description": role.description,
            "message": "Role description updated successfully"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Failed to update role: {str(e)}"
        )


@router.get("/all-roles")
def get_all_roles_for_dropdown(
    db: Session = Depends(get_db)
):
    """
    Get all non-admin roles from the roles table for dropdown selection.
    This is used in User Management for assigning roles to users.
    """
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


@router.delete("/roles/{role_id}")
def delete_role(
    role_id: int,
    db: Session = Depends(get_db),
     current_user=Depends(
        require_permission("Role Permissions", "delete")
    )
):
    """
    Delete a role and all its associated permissions.
    Cannot delete predefined roles (Team Leader, Business User, Viewer) or Admin roles.
    """
    role = db.query(Role).filter(Role.id == role_id).first()
    
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    
    if role.is_admin:
        raise HTTPException(
            status_code=403,
            detail="Cannot delete Administrator role"
        )
    
    predefined_roles = ["team leader", "business user", "viewer"]
    if role.name.lower() in predefined_roles:
        raise HTTPException(
            status_code=403,
            detail=f"Cannot delete predefined role '{role.name}'. This role is required for the system."
        )
    
    # Check if any user is currently assigned to this role
    assigned_users_count = db.query(User).filter(func.lower(User.role) == func.lower(role.name)).count()
    if assigned_users_count > 0:
        raise HTTPException(
            status_code=400,
            detail="This role is currently assigned to one or more users and cannot be deleted."
        )
    
    try:
        db.query(RolePermission).filter(RolePermission.role_id == role_id).delete()
        db.delete(role)
                
        db.commit()
        
        return {"message": f"Role '{role.name}' deleted successfully"}
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete role: {str(e)}")


@router.post("/modules")
def create_module(
    request: CreateModuleRequest,
    db: Session = Depends(get_db)
):
    existing = db.query(Module).filter(
        func.lower(Module.name) == func.lower(request.name)
    ).first()

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Module already exists"
        )

    module = Module(
        name=request.name,
        description=request.description,
        is_core=request.is_core
    )

    db.add(module)
    db.commit()
    db.refresh(module)

    # Create permission for all existing roles
    roles = db.query(Role).all()

    for role in roles:
        permission = RolePermission(
            role_id=role.id,
            module_id=module.id,
            is_enabled=role.is_admin,
            can_view=role.is_admin,
            can_create=role.is_admin,
            can_edit=role.is_admin,
            can_delete=role.is_admin
        )
        db.add(permission)

    db.commit()

    return {
        "message": "Module created successfully",
        "module": module.name
    }


@router.post("/seed-modules")
def seed_modules(db: Session = Depends(get_db)):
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

    created = []
    skipped = []

    for name, description in sidebar_modules:
        existing = db.query(Module).filter(
            func.lower(Module.name) == func.lower(name)
        ).first()

        if existing:
            skipped.append(name)
            continue

        db.add(
            Module(
                name=name,
                description=description,
                is_core=True
            )
        )

        created.append(name)

    db.commit()

    return {
        "created": created,
        "skipped": skipped
    }

