import unittest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from fastapi_app.models.module import Module
from fastapi_app.models.role_permission import Role, RolePermission
from fastapi_app.routes.role_permission import (
    CreateRoleRequest,
    UpdateRoleRequest,
    create_role,
    update_role,
    _get_all_roles,
)


def _role_db() -> Session:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Role.__table__.create(engine)
    Module.__table__.create(engine)
    RolePermission.__table__.create(engine)
    db = Session(engine)
    db.add(Module(name="Users", description="User management", is_core=True))
    db.commit()
    return db


class RoleNameValidationTests(unittest.TestCase):
    def test_create_role_rejects_names_without_letters_or_numbers(self):
        with _role_db() as db:
            with self.assertRaises(HTTPException) as error:
                create_role(
                    CreateRoleRequest(name="$%$%&*@*()"),
                    db=db,
                    current_user=None,
                )

            self.assertEqual(error.exception.status_code, 400)
            self.assertEqual(
                error.exception.detail,
                "Role name must contain at least one letter or number.",
            )
            self.assertEqual(db.query(Role).count(), 0)

    def test_create_role_accepts_names_with_letters_or_numbers(self):
        with _role_db() as db:
            for name in ("Agent", "123", "Ops-7!"):
                with self.subTest(name=name):
                    response = create_role(
                        CreateRoleRequest(name=name),
                        db=db,
                        current_user=None,
                    )

                    self.assertEqual(response.name, name)
                    self.assertIsNotNone(
                        db.query(Role).filter(Role.name == name).one_or_none()
                    )

            self.assertEqual(db.query(RolePermission).count(), 3)

    def test_create_role_description_validation(self):
        with _role_db() as db:
            # 20 characters -> succeeds
            desc_20 = "a" * 20
            res = create_role(
                CreateRoleRequest(name="Role20", description=desc_20),
                db=db,
                current_user=None,
            )
            self.assertEqual(res.description, desc_20)

            # 21 characters -> fails
            with self.assertRaises(HTTPException) as err21:
                create_role(
                    CreateRoleRequest(name="Role21", description="a" * 21),
                    db=db,
                    current_user=None,
                )
            self.assertEqual(err21.exception.status_code, 400)
            self.assertEqual(err21.exception.detail, "Role description cannot exceed 20 characters.")

            # 200 characters -> fails
            with self.assertRaises(HTTPException) as err200:
                create_role(
                    CreateRoleRequest(name="Role200", description="a" * 200),
                    db=db,
                    current_user=None,
                )
            self.assertEqual(err200.exception.status_code, 400)
            self.assertEqual(err200.exception.detail, "Role description cannot exceed 20 characters.")

            # 201 characters -> fails
            with self.assertRaises(HTTPException) as err201:
                create_role(
                    CreateRoleRequest(name="Role201", description="a" * 201),
                    db=db,
                    current_user=None,
                )
            self.assertEqual(err201.exception.status_code, 400)
            self.assertEqual(err201.exception.detail, "Role description cannot exceed 20 characters.")

    def test_update_role_description_validation(self):
        with _role_db() as db:
            role_res = create_role(
                CreateRoleRequest(name="TestRole", description="initial"),
                db=db,
                current_user=None,
            )
            role_id = role_res.id

            # Update with 20 characters -> succeeds
            desc_20 = "b" * 20
            up_res = update_role(
                role_id=role_id,
                request=UpdateRoleRequest(description=desc_20),
                db=db,
                current_user=None,
            )
            self.assertEqual(up_res["description"], desc_20)

            # Reopen/fetch role and verify updated description persists
            all_roles = _get_all_roles(db)
            fetched = next((r for r in all_roles if r.id == role_id), None)
            self.assertIsNotNone(fetched)
            self.assertEqual(fetched.description, desc_20)

            # Update with 21 characters -> fails
            with self.assertRaises(HTTPException) as err21:
                update_role(
                    role_id=role_id,
                    request=UpdateRoleRequest(description="b" * 21),
                    db=db,
                    current_user=None,
                )
            self.assertEqual(err21.exception.status_code, 400)

            # Update with 200 characters -> fails
            with self.assertRaises(HTTPException) as err200:
                update_role(
                    role_id=role_id,
                    request=UpdateRoleRequest(description="b" * 200),
                    db=db,
                    current_user=None,
                )
            self.assertEqual(err200.exception.status_code, 400)

            # Update with 201 characters -> fails
            with self.assertRaises(HTTPException) as err201:
                update_role(
                    role_id=role_id,
                    request=UpdateRoleRequest(description="b" * 201),
                    db=db,
                    current_user=None,
                )
            self.assertEqual(err201.exception.status_code, 400)

