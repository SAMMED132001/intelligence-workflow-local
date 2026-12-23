# fastapi_app/services/slack_service.py
import os
import requests
import time
from typing import Dict, Any, Optional
from datetime import datetime
from dotenv import load_dotenv
from fastapi_app.core.database import SessionLocal
from fastapi_app.models.admin_settings import AdminSettings
from fastapi_app.models.monitoring import ExecutionLog

load_dotenv()

class SlackService:
    def __init__(self):
        self.webhook_url = os.getenv("SLACK_WEBHOOK_URL")
        self.enabled = os.getenv("SLACK_ENABLED", "true").lower() == "true"
        self.channel = os.getenv("SLACK_DEFAULT_CHANNEL", "#general")

    @staticmethod
    def _auto_retry_enabled() -> bool:
        db = SessionLocal()
        try:
            settings = db.query(AdminSettings).first()
            # Match the enabled default used by Admin Settings before its first save.
            return True if settings is None else bool(settings.integration_auto_retry)
        finally:
            db.close()

    @staticmethod
    def _record_debug_log(status: str, attempts: int, duration_ms: int, error: Optional[str] = None) -> None:
        db = SessionLocal()
        try:
            settings = db.query(AdminSettings).first()
            if not settings or not settings.integration_debug_mode:
                return
            details = [
                "service=Slack",
                "method=POST",
                "endpoint=webhook",
                f"status={status}",
                f"attempts={attempts}",
                f"duration_ms={duration_ms}",
            ]
            if error:
                details.append(f"error={error}")
            db.add(ExecutionLog(
                title="Slack Integration Request",
                description=" | ".join(details),
                log_level="ERROR" if status == "failed" else "DEBUG",
                execution_status=status,
                execution_time=f"{duration_ms} ms",
            ))
            db.commit()
        except Exception as log_error:
            db.rollback()
            print(f"Failed to record integration debug log: {log_error}")
        finally:
            db.close()
    
    def send_message(self, channel: str, message: str, ticket_id: Optional[int] = None) -> Dict:
        """Send message to Slack"""
        request_started = time.perf_counter()
        if not self.enabled:
            print(f"Slack disabled - would send to {channel}: {message[:50]}...")
            self._record_debug_log("disabled", 0, 0, "Slack integration is disabled")
            return {"status": "disabled", "channel": channel}
        
        if not self.webhook_url:
            print(f"Slack webhook not configured - would send to {channel}")
            self._record_debug_log("failed", 0, 0, "Slack webhook is not configured")
            return {"status": "no_webhook", "channel": channel}

        auto_retry = False
        attempt = 0
        try:
            payload = {
                "channel": channel or self.channel,
                "text": message,
                "icon_emoji": ":ticket:",
                "username": "Ticket Bot",
                "attachments": [
                    {
                        "color": "#3B82F6",
                        "footer": f"Ticket Management System • {datetime.now().strftime('%Y-%m-%d %H:%M')}",
                        "footer_icon": "https://cdn.jsdelivr.net/npm/simple-icons@v9/icons/slack.svg"
                    }
                ]
            }
            
            auto_retry = self._auto_retry_enabled()
            if not auto_retry:
                # Disabled means one request only; do not enter any retry loop.
                response = requests.post(self.webhook_url, json=payload, timeout=10)
                response.raise_for_status()
                attempt = 0
            else:
                for attempt in range(3):
                    try:
                        response = requests.post(self.webhook_url, json=payload, timeout=10)
                        response.raise_for_status()
                        break
                    except requests.RequestException:
                        if attempt == 2:
                            raise
                        time.sleep(0.25 * (2 ** attempt))
            
            print(f"Slack message sent to {channel}")
            duration_ms = round((time.perf_counter() - request_started) * 1000)
            self._record_debug_log("sent", attempt + 1, duration_ms)
            return {"status": "sent", "channel": channel, "attempts": attempt + 1}
            
        except Exception as e:
            print(f"Slack notification failed: {e}")
            duration_ms = round((time.perf_counter() - request_started) * 1000)
            self._record_debug_log("failed", attempt + 1, duration_ms, str(e))
            return {
                "status": "failed",
                "channel": channel,
                "error": str(e),
                "attempts": attempt + 1,
                "auto_retry": auto_retry,
            }
    
    def send_ticket_created_notification(self, ticket_data: Dict) -> Dict:
        """Send ticket creation notification to Slack"""
        message = f"""
        🎫 *New Ticket Created*
        
        *Ticket ID:* #{ticket_data.get('id')}
        *Title:* {ticket_data.get('issue_title')}
        *Department:* {ticket_data.get('department')}
        *Project:* {ticket_data.get('project')}
        *Priority:* {ticket_data.get('priority')}
        *Status:* Pending
        *Created By:* {ticket_data.get('created_by_name', 'Unknown')}
        
        View ticket: {os.getenv('APP_URL', 'http://localhost:5173')}/tickets/{ticket_data.get('id')}
        """
        
        return self.send_message(
            channel="#tickets",
            message=message,
            ticket_id=ticket_data.get('id')
        )
    
    def send_ticket_assigned_notification(self, ticket_data: Dict) -> Dict:
        """Send ticket assignment notification to Slack"""
        message = f"""
        📋 *Ticket Assigned*
        
        *Ticket ID:* #{ticket_data.get('id')}
        *Title:* {ticket_data.get('issue_title')}
        *Priority:* {ticket_data.get('priority')}
        *Assigned To:* {ticket_data.get('assigned_to', 'Unassigned')}
        
        Please work on this ticket at your earliest convenience.
        
        View ticket: {os.getenv('APP_URL', 'http://localhost:5173')}/tickets/{ticket_data.get('id')}
        """
        
        return self.send_message(
            channel=f"#ticket-{ticket_data.get('id')}-assignments" if self.webhook_url else "#tickets",
            message=message,
            ticket_id=ticket_data.get('id')
        )
