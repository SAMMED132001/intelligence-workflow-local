import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi_app.routes.admin_dashboard import get_storage_settings


class StorageUsageTests(unittest.TestCase):
    @patch("fastapi_app.routes.admin_dashboard.get_settings_storage_usage")
    @patch("fastapi_app.routes.admin_dashboard.get_or_create_admin_settings")
    def test_storage_page_uses_live_storage_usage(
        self, get_settings, get_storage_usage
    ):
        get_settings.return_value = SimpleNamespace(
            data_retention_days=365,
            backup_frequency="Daily",
            data_compression_enabled=True,
        )
        live_usage = [
            {
                "label": "Attachments",
                "usedBytes": 2048,
                "capacityBytes": 20 * 1024 ** 3,
                "current": 2048 / (1024 ** 3),
                "total": 20,
                "displayUsed": "2.00 KB",
                "displayTotal": "20 GB",
                "color": "bg-[#3B82F6]",
            }
        ]
        get_storage_usage.return_value = {
            "usage": live_usage,
            "updatedAt": "2026-09-03T12:00:00",
        }

        response = get_storage_settings(db=Mock(), current_admin=Mock())

        self.assertEqual(response["usage"], live_usage)
        self.assertEqual(response["usageUpdatedAt"], "2026-09-03T12:00:00")
        get_storage_usage.assert_called_once()


if __name__ == "__main__":
    unittest.main()
