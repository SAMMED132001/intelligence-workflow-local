import unittest
import sys
import types
from unittest.mock import Mock, patch

try:
    import requests
except ModuleNotFoundError:
    requests = types.ModuleType("requests")

    class RequestException(Exception):
        pass

    requests.RequestException = RequestException
    requests.HTTPError = RequestException
    requests.post = Mock()
    sys.modules["requests"] = requests

from fastapi_app.services.slack_service import SlackService


class IntegrationAutoRetryTests(unittest.TestCase):
    def setUp(self):
        self.service = SlackService()
        self.service.enabled = True
        self.service.webhook_url = "https://example.invalid/webhook"

    @patch.object(SlackService, "_record_debug_log")
    @patch.object(SlackService, "_auto_retry_enabled", return_value=True)
    @patch("fastapi_app.services.slack_service.time.sleep")
    @patch("fastapi_app.services.slack_service.requests.post")
    def test_enabled_retry_recovers_after_failed_http_calls(self, post, sleep, setting, log):
        failure = Mock()
        failure.raise_for_status.side_effect = requests.HTTPError("500 Server Error")
        post.side_effect = [failure, failure, Mock()]
        result = self.service.send_message("#alerts", "Integration test")
        self.assertEqual(result["status"], "sent")
        self.assertEqual(result["attempts"], 3)
        self.assertEqual(post.call_count, 3)
        self.assertEqual([c.args[0] for c in sleep.call_args_list], [0.25, 0.5])
        self.assertEqual(post.call_args_list[0], post.call_args_list[2])
        self.assertEqual(log.call_args.args[:2], ("sent", 3))

    @patch.object(SlackService, "_record_debug_log")
    @patch.object(SlackService, "_auto_retry_enabled", return_value=True)
    @patch("fastapi_app.services.slack_service.time.sleep")
    @patch("fastapi_app.services.slack_service.requests.post")
    def test_enabled_retry_stops_after_three_network_failures(self, post, sleep, setting, log):
        post.side_effect = requests.RequestException("Connection failed")
        result = self.service.send_message("#alerts", "Integration test")
        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["attempts"], 3)
        self.assertTrue(result["auto_retry"])
        self.assertEqual(post.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        self.assertEqual(log.call_args.args[:2], ("failed", 3))

    @patch.object(SlackService, "_record_debug_log")
    @patch.object(SlackService, "_auto_retry_enabled", return_value=True)
    @patch("fastapi_app.services.slack_service.time.sleep")
    @patch("fastapi_app.services.slack_service.requests.post")
    def test_success_does_not_retry(self, post, sleep, setting, log):
        result = self.service.send_message("#alerts", "Integration test")
        self.assertEqual(result["status"], "sent")
        self.assertEqual(result["attempts"], 1)
        post.assert_called_once()
        sleep.assert_not_called()

    @patch("fastapi_app.services.slack_service.SessionLocal")
    def test_retry_setting_uses_saved_value_and_enabled_default(self, session):
        db = session.return_value
        for saved, expected in [(None, True), (False, False), (True, True)]:
            with self.subTest(saved=saved):
                db.query.return_value.first.return_value = None if saved is None else types.SimpleNamespace(integration_auto_retry=saved)
                self.assertEqual(self.service._auto_retry_enabled(), expected)
        self.assertEqual(db.close.call_count, 3)

    @patch.object(SlackService, "_record_debug_log")
    @patch.object(SlackService, "_auto_retry_enabled", return_value=False)
    @patch("fastapi_app.services.slack_service.requests.post")
    def test_failed_request_is_not_retried_when_auto_retry_is_disabled(
        self, post, _auto_retry_enabled, _record_debug_log
    ):
        failed_response = Mock()
        failed_response.raise_for_status.side_effect = requests.HTTPError("500 Server Error")
        post.return_value = failed_response

        result = self.service.send_message("#alerts", "Integration test")

        self.assertEqual(post.call_count, 1)
        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["attempts"], 1)
        self.assertFalse(result["auto_retry"])

    @patch.object(SlackService, "_record_debug_log")
    def test_missing_webhook_is_written_to_debug_log(self, record_debug_log):
        self.service.webhook_url = None

        result = self.service.send_message("#alerts", "Integration test")

        self.assertEqual(result["status"], "no_webhook")
        record_debug_log.assert_called_once_with(
            "failed", 0, 0, "Slack webhook is not configured"
        )


if __name__ == "__main__":
    unittest.main()
