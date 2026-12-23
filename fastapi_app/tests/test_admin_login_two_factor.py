import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import Response
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from fastapi_app.models.admin_settings import AdminSettings
from fastapi_app.routes import admin_dashboard as admin


class AdminLoginTwoFactorTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        AdminSettings.__table__.create(self.engine)
        self.session = Session(self.engine)
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.session.close)

    def login(self, send_otp=False):
        user = SimpleNamespace(
            id=1, email="admin@example.com", password="hashed",
            role="admin", full_name="Admin", department=None,
        )
        db = Mock()
        db.query.return_value.filter.return_value.first.side_effect = [
            user, SimpleNamespace(is_admin=True),
        ]
        settings = admin.get_or_create_admin_settings(self.session)
        with (
            patch.object(admin, "get_or_create_admin_settings", return_value=settings),
            patch.object(admin, "verify_password", return_value=True),
            patch.object(admin, "create_admin_access_token", return_value="access"),
            patch.object(admin, "create_admin_refresh_token", return_value="refresh"),
            patch.object(admin, "get_client_info", return_value={
                "ip_address": "127.0.0.1", "device_type": "Desktop",
                "browser": "Test", "operating_system": "Test",
            }),
            patch.object(admin, "send_email") as send_email,
        ):
            result = admin.admin_login(
                admin.AdminLoginRequest(email=user.email, password="password", send_otp=send_otp),
                Mock(), Response(), db,
            )
        return result, send_email

    def save_two_factor(self, enabled):
        admin.update_security_settings(
            admin.SecuritySettingsUpdate(
                twoFactor=enabled, sso=False, sessionTimeout=8, auditLogging=True,
            ),
            db=self.session, current_admin=Mock(),
        )
        self.session.expire_all()

    def test_first_login_defaults_to_off_without_prompt_or_email(self):
        result, send_email = self.login()
        self.assertEqual(result["access_token"], "access")
        self.assertFalse(result.get("two_factor_confirmation_required", False))
        send_email.assert_not_called()

    def test_enabled_setting_requires_confirmation_before_sending_otp(self):
        self.save_two_factor(True)
        result, send_email = self.login()
        self.assertTrue(result["two_factor_confirmation_required"])
        self.assertNotIn("access_token", result)
        send_email.assert_not_called()

    def test_enabled_setting_sends_otp_after_confirmation(self):
        self.save_two_factor(True)
        result, send_email = self.login(send_otp=True)
        self.assertTrue(result["two_factor_required"])
        self.assertNotIn("access_token", result)
        send_email.assert_called_once()

    def test_saved_off_setting_skips_prompt_on_repeated_logins(self):
        self.save_two_factor(True)
        self.save_two_factor(False)
        for send_otp in (False, False, True):
            result, send_email = self.login(send_otp=send_otp)
            self.assertEqual(result["access_token"], "access")
            send_email.assert_not_called()


if __name__ == "__main__":
    unittest.main()
