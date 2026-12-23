import unittest

from pydantic import ValidationError

from fastapi_app.routes.admin_dashboard import SecuritySettingsUpdate


class SecuritySettingsUpdateTests(unittest.TestCase):
    def make_settings(self, timeout):
        return SecuritySettingsUpdate(
            twoFactor=False,
            sso=False,
            sessionTimeout=timeout,
            auditLogging=True,
        )

    def test_rejects_zero_and_negative_session_timeouts(self):
        for timeout in (0, -1):
            with self.subTest(timeout=timeout):
                with self.assertRaisesRegex(
                    ValidationError,
                    "Session Timeout must be between 1 and 24 hours",
                ):
                    self.make_settings(timeout)

    def test_accepts_session_timeout_within_supported_range(self):
        for timeout in (1, 12, 24):
            with self.subTest(timeout=timeout):
                self.assertEqual(self.make_settings(timeout).sessionTimeout, timeout)

    def test_rejects_session_timeout_above_supported_range(self):
        with self.assertRaisesRegex(
            ValidationError,
            "Session Timeout must be between 1 and 24 hours",
        ):
            self.make_settings(25)

    def test_rejects_fractional_session_timeout(self):
        with self.assertRaisesRegex(
            ValidationError,
            "Session Timeout must be a whole number of hours",
        ):
            self.make_settings(1.5)

    def test_rejects_non_numeric_session_timeout(self):
        for timeout in ("abc", "@#"):
            with self.subTest(timeout=timeout):
                with self.assertRaisesRegex(
                    ValidationError,
                    "Session Timeout must be a whole number of hours",
                ):
                    self.make_settings(timeout)


if __name__ == "__main__":
    unittest.main()
