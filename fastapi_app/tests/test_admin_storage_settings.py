import unittest

from pydantic import ValidationError

from fastapi_app.routes.admin_dashboard import (
    AdminSettingsUpdate,
    StorageSettingsUpdate,
)


class StorageSettingsUpdateTests(unittest.TestCase):
    def test_storage_endpoint_rejects_zero_retention(self):
        with self.assertRaisesRegex(
            ValidationError, "Data Retention must be greater than zero"
        ):
            StorageSettingsUpdate(
                retention=0,
                backupFrequency="Daily",
                compression=True,
            )

    def test_storage_endpoint_rejects_negative_retention(self):
        with self.assertRaisesRegex(
            ValidationError, "Data Retention must be greater than zero"
        ):
            StorageSettingsUpdate(
                retention=-40,
                backupFrequency="Daily",
                compression=True,
            )

    def test_storage_endpoint_rejects_non_numeric_retention(self):
        with self.assertRaisesRegex(
            ValidationError, "Data Retention must be a whole number of days"
        ):
            StorageSettingsUpdate(
                retention="abc",
                backupFrequency="Daily",
                compression=True,
            )

    def test_storage_endpoint_rejects_special_character_retention(self):
        with self.assertRaisesRegex(
            ValidationError, "Data Retention must be a whole number of days"
        ):
            StorageSettingsUpdate(
                retention="%$$#",
                backupFrequency="Daily",
                compression=True,
            )

    def test_full_settings_endpoint_rejects_zero_retention(self):
        valid_settings = {
            "orgName": "Support Hub",
            "timezone": "Asia/Kolkata",
            "defaultLanguage": "English",
            "maintenanceMode": False,
            "twoFactor": True,
            "sso": False,
            "sessionTimeout": 8,
            "auditLogging": True,
            "emailAlerts": True,
            "slaBreach": True,
            "aiAnomaly": True,
            "weeklySummary": True,
            "autoRetry": False,
            "debugMode": False,
            "retention": 0,
            "backupFrequency": "Daily",
            "compression": True,
            "smtpHost": "smtp.example.com",
            "smtpPort": "587",
            "fromAddress": "noreply@example.com",
        }

        with self.assertRaisesRegex(
            ValidationError, "Data Retention must be greater than zero"
        ):
            AdminSettingsUpdate(**valid_settings)

    def test_accepts_positive_retention(self):
        settings = StorageSettingsUpdate(
            retention=1,
            backupFrequency="Daily",
            compression=True,
        )
        self.assertEqual(settings.retention, 1)


if __name__ == "__main__":
    unittest.main()
