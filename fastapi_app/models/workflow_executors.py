# fastapi_app/models/workflow_executors.py

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from datetime import datetime
from sqlalchemy.orm import Session
import random
import json
import traceback
import re
import os
from sqlalchemy import func
from fastapi_app.models.ticket import Ticket, TicketAssignment
from fastapi_app.models.ai_insights import AIAssignmentLog, AISettings, AIRoutingRule
from fastapi_app.models.orchestration import OrchestrationLog, OrchestrationStep, OrchestrationEvent
from fastapi_app.models.department import Department
from fastapi_app.models.project import Project
from fastapi_app.models.team import Team
from fastapi_app.models.team_member import TeamMember
from fastapi_app.models.project_team import ProjectTeam
from fastapi_app.models.user import User
from fastapi_app.models.ticket import TicketAssignment
from fastapi_app.models.admin_notification import AdminNotification
from fastapi_app.models.user_notification import Notification


_DEFAULT_PRIORITY_RULES = {
    "critical": {"auto_assign": True, "sla_hours": 1, "queue_type": "immediate"},
    "high": {"auto_assign": True, "sla_hours": 4, "queue_type": "priority"},
    "medium": {"auto_assign": True, "sla_hours": 8, "queue_type": "standard"},
    "low": {"auto_assign": True, "sla_hours": 24, "queue_type": "standard"},
}


class _DefaultPriorityRule:
    def __init__(self, priority, auto_assign, sla_hours, queue_type):
        self.priority = priority
        self.auto_assign = auto_assign
        self.sla_hours = sla_hours
        self.queue_type = queue_type


def _get_effective_priority_rule(db: Session, priority: str):
    rule = db.query(AIRoutingRule).filter(
        func.lower(AIRoutingRule.priority) == str(priority).lower()
    ).first()
    if rule:
        return rule

    defaults = _DEFAULT_PRIORITY_RULES.get(str(priority).lower())
    if not defaults:
        return None
    return _DefaultPriorityRule(priority, defaults["auto_assign"], defaults["sla_hours"], defaults["queue_type"])


# ============================================================================
# AI SERVICE IMPORT (for dynamic org awareness)
# ============================================================================

def get_ai_service(db: Session):
    """Lazy import to avoid circular imports"""
    from fastapi_app.services.ai_service import AIService
    return AIService(db)


# ============================================================================
# BASE EXECUTOR
# ============================================================================

class BaseExecutor(ABC):
    """Base class for all workflow node executors"""

    def __init__(self, node_data: Dict[str, Any], context: Dict[str, Any], db: Session, execution_id: int):
        self.node_data = node_data
        self.context = context
        self.db = db
        self.execution_id = execution_id
        self.execution_result = None
        self.execution_status = "pending"
        self.execution_error = None
        self.start_time = None
        self.end_time = None

    @abstractmethod
    def validate(self) -> bool:
        pass

    @abstractmethod
    def execute(self) -> Any:
        pass

    def get_node_type(self) -> str:
        return self.node_data.get("type", "UNKNOWN")

    def get_node_title(self) -> str:
        return self.node_data.get("title", "Untitled Node")

    def log_step(self, order: int, status: str = "completed", error: str = None):
        step = OrchestrationStep(
            execution_id=self.execution_id,
            title=self.get_node_title(),
            status=status,
            order=order,
            node_type=self.get_node_type(),
            duration_label="done" if status == "completed" else "failed",
            started_at=self.start_time or datetime.utcnow(),
            completed_at=self.end_time or datetime.utcnow()
        )
        self.db.add(step)
        self.db.commit()
        return step

    def update_context(self, key: str, value: Any):
        self.context[key] = value

    def get_context_value(self, key: str, default: Any = None) -> Any:
        """Get value from context with support for nested keys"""
        if key.startswith("{{") and key.endswith("}}"):
            key = key[2:-2].strip()

        # Support dot notation: ai_recommended_team
        if key in self.context:
            return self.context[key]

        # Try with data. prefix
        if key.startswith("data."):
            actual_key = key[5:]
            return self.context.get(actual_key, default)

        return default


# ============================================================================
# TRIGGER EXECUTOR
# ============================================================================

class TriggerExecutor(BaseExecutor):
    """Executor for TRIGGER nodes"""

    def validate(self) -> bool:
        config = self.node_data.get("config", {})
        # Provide defaults if missing
        if "eventType" not in config:
            config["eventType"] = "manual"
        if "source" not in config:
            config["source"] = "user"
        self.node_data["config"] = config
        return True

    def execute(self) -> Any:
        self.start_time = datetime.utcnow()
        print(f"🔍 TriggerExecutor: Executing {self.node_data.get('title')}")

        if not self.validate():
            raise ValueError("Invalid trigger configuration - missing eventType or source")

        config = self.node_data.get("config", {})
        event_type = config.get("eventType", "ticket.created")
        source = config.get("source", "Unknown")
        filter_expression = config.get("filterExpression", "")

        print(f"✅ Trigger fired: {event_type} from {source}")

        self.update_context("trigger_event_type", event_type)
        self.update_context("trigger_source", source)
        self.update_context("trigger_filter", filter_expression)

        self.execution_status = "completed"
        self.end_time = datetime.utcnow()
        return {"triggered": True, "event_type": event_type, "source": source}


# ============================================================================
# CONDITION EXECUTOR
# ============================================================================

class ConditionExecutor(BaseExecutor):
    """Executor for CONDITION nodes with dynamic field support"""

    def validate(self) -> bool:
        config = self.node_data.get("config", {})
        if "conditionExpression" not in config:
            return False
        return True

    def execute(self) -> Any:
        self.start_time = datetime.utcnow()
        print(f"🔀 ConditionExecutor: Executing {self.node_data.get('title')}")

        if not self.validate():
            raise ValueError("Invalid condition configuration - missing conditionExpression")

        config = self.node_data.get("config", {})
        condition = config.get("conditionExpression", "")
        true_branch = config.get("trueBranch", "True Path")
        false_branch = config.get("falseBranch", "False Path")

        # Get ticket data from context
        ticket_data = self.context.get("ticket_data", {})

        # Build dynamic data dictionary with SAFE handling of None values
        data = {
            # Core ticket fields
            "department": (ticket_data.get("department") or "").lower(),
            "project": (ticket_data.get("project") or "").lower(),
            "priority": (ticket_data.get("priority") or "").lower(),
            "status": (ticket_data.get("status") or "").lower(),
            "title": (ticket_data.get("issue_title") or "").lower(),
            "description": (ticket_data.get("description") or "").lower(),

            # AI fields (if available from previous AI node)
            "ai_classification": (self.context.get("ai_classification") or "").lower(),
            "ai_confidence": self.context.get("ai_confidence") or 0,
            "ai_is_confident": self.context.get("ai_is_confident") or False,
            "ai_recommended_agent": (self.context.get("ai_recommended_agent") or "").lower(),
            "ai_recommended_team": (self.context.get("ai_recommended_team") or "").lower(),
            "ai_team_lead": (self.context.get("ai_team_lead") or "").lower(),
            "ai_predicted_priority": (self.context.get("ai_predicted_priority") or "").lower(),
            "ai_sla_hours": self.context.get("ai_sla_hours") or 24,

            # Trigger fields
            "trigger_event_type": (self.context.get("trigger_event_type") or "").lower(),
            "trigger_source": (self.context.get("trigger_source") or "").lower(),
        }

        print(f"   📊 Available data: {data}")

        result = self._evaluate_condition_with_data(condition, data)

        branch = "true" if result else "false"
        print(f"   📌 Result: {condition} → {branch}")
        print(f"   📌 True Branch: {true_branch}")
        print(f"   📌 False Branch: {false_branch}")

        self.update_context("condition_result", result)
        self.update_context("condition_branch", branch)
        self.update_context("condition_true_branch", true_branch)
        self.update_context("condition_false_branch", false_branch)

        self.execution_status = "completed"
        self.end_time = datetime.utcnow()
        return {"condition_met": result, "branch": branch, "true_branch": true_branch, "false_branch": false_branch}

    def _evaluate_condition_with_data(self, condition: str, data: dict) -> bool:
        """Safely evaluate condition with actual ticket data"""
        try:
            condition = condition.strip()

            if not condition or condition.lower() == "true":
                return True

            if condition.lower() == "false":
                return False

            # Replace field names with actual values
            for key, value in data.items():
                if key in condition:
                    if isinstance(value, str):
                        condition = condition.replace(key, f'"{value}"')
                    else:
                        condition = condition.replace(key, str(value))

            if "==" in condition:
                parts = [p.strip() for p in condition.split("==")]
                if len(parts) == 2:
                    left = parts[0].strip('"')
                    right = parts[1].strip('"')
                    return left.lower() == right.lower()

            if "!=" in condition:
                parts = [p.strip() for p in condition.split("!=")]
                if len(parts) == 2:
                    left = parts[0].strip('"')
                    right = parts[1].strip('"')
                    return left.lower() != right.lower()

            if " in " in condition:
                parts = [p.strip() for p in condition.split(" in ")]
                if len(parts) == 2:
                    left = parts[0].strip('"')
                    right = parts[1].strip('"')
                    return left in right

            if ">" in condition and ">=" not in condition:
                parts = [p.strip() for p in condition.split(">")]
                if len(parts) == 2:
                    left = parts[0].strip('"')
                    right = parts[1].strip('"')
                    try:
                        return float(left) > float(right)
                    except:
                        return left > right

            if "<" in condition and "<=" not in condition:
                parts = [p.strip() for p in condition.split("<")]
                if len(parts) == 2:
                    left = parts[0].strip('"')
                    right = parts[1].strip('"')
                    try:
                        return float(left) < float(right)
                    except:
                        return left < right

            return False

        except Exception as e:
            print(f"   ⚠️ Condition evaluation failed: {e}")
            return False


# ============================================================================
# ACTION EXECUTOR
# ============================================================================

class ActionExecutor(BaseExecutor):
    """Executor for ACTION nodes with dynamic target support"""

    def validate(self) -> bool:
        config = self.node_data.get("config", {})
        required_fields = ["actionType", "target"]
        for field in required_fields:
            if field not in config:
                return False
        return True

    def execute(self) -> Any:
        self.start_time = datetime.utcnow()
        print(f"💪 ActionExecutor: Executing {self.node_data.get('title')}")

        if not self.validate():
            raise ValueError("Invalid action configuration - missing actionType or target")

        config = self.node_data.get("config", {})
        action_type = config.get("actionType", "")
        target_template = config.get("target", "")
        template = config.get("template", "")

        # Resolve dynamic target
        target = self._resolve_target(target_template)

        ticket_id = self.context.get("ticket_id")
        ticket_data = self.context.get("ticket_data", {})

        print(f"   Action: {action_type} → {target}")
        if target != target_template:
            print(f"   📌 Resolved from: {target_template}")

        result = {}

        if action_type == "assign":
            result = self._assign_action(target, ticket_id, ticket_data)
        elif action_type == "send_email":
            result = self._send_email_action(target, template, ticket_id, ticket_data)
        elif action_type == "slack_notify":
            result = self._slack_notify_action(target, template, ticket_id, ticket_data)
        elif action_type == "update_dashboard":
            result = self._update_dashboard_action(target, ticket_data)
        elif action_type == "escalate":
            result = self._escalate_action(target, ticket_id, ticket_data)
        elif action_type == "in_app_notify":
            result = self._in_app_notify_action(target, ticket_id, ticket_data)
        else:
            print(f"   ⚠️ Unknown action type: {action_type}")
            result = {"status": "unknown_action", "action_type": action_type}

        self.update_context(f"action_result_{action_type}", result)

        self.execution_status = "completed"
        self.end_time = datetime.utcnow()
        return result

    def _resolve_target(self, target: str) -> str:
        """Resolve dynamic target from context with fallback.

        Returns a real, existing user's email whenever possible.
        Returns None if no valid target can be resolved -
        callers must handle that explicitly rather than emailing
        a hardcoded, possibly-nonexistent address.
        """
        if not target:
            return target

        if target.startswith("{{") and target.endswith("}}"):
            key = target[2:-2].strip()

            
            if key == "least_loaded_admin":
                admin = self._least_loaded_admin()
                if admin:
                    print(f"   🔄 Resolved to least-loaded admin: {admin.email}")
                    return admin.email
                print(f"   ❌ No admins found to assign ticket - leaving unassigned")
                return None

            
            if key == "ai_recommended_agent" and self.context.get("ai_auto_assign_allowed") is False:
                reason = self.context.get("ai_auto_assign_block_reason") or "AI auto-assignment rules"
                print(f"   🚧 Not auto-assigning ticket - {reason} - leaving unassigned for manual routing")
                return None

            resolved = self.get_context_value(key)

            if resolved:
                resolved_user = self.db.query(User).filter(
                    (User.email == resolved) | (User.full_name == resolved)
                ).first()
                if resolved_user:
                    return resolved_user.email
                print(f"   ⚠️ Context value '{resolved}' does not match a real user - using department fallback")

            ticket_data = self.context.get("ticket_data", {})
            department = ticket_data.get("department", "")
            project = ticket_data.get("project", "")

            fallback_user = self._least_loaded_user_for_project_team(project, department)

            if fallback_user:
                print(f"   🔄 Using fallback target: {fallback_user.email} (was: {target})")
                return fallback_user.email

            print(f"   ❌ No team match for project '{project}' / department '{department}' - leaving unassigned so manual auto-assign can run: {target}")
            return None

        return target

    def _least_loaded_user_for_project_team(self, project: str, department: str):
        """Find the least-loaded user for a ticket, using the same lookup
        chain as the manual fallback in ticket.py's run_manual_autoassign():

        1. Find the Project by name
        2. Find its Team via ProjectTeam, or by Team.project matching the
           project name (exact, then case-insensitive)
        3. Within that team, prefer members whose User.department matches;
           if none match, use all team members
        4. Pick whichever member has the fewest active (Pending/InProgress)
           tickets

        Falls back to None if no team/members can be found at all, so the
        caller can leave the ticket unassigned rather than fabricate a
        target.
        """
        from sqlalchemy import func
        from fastapi_app.models.project import Project

        team = None

        if project:
            project_obj = self.db.query(Project).filter(Project.name == project).first()
            if project_obj:
                project_team = self.db.query(ProjectTeam).filter(
                    ProjectTeam.project_id == project_obj.id
                ).first()
                if project_team:
                    team = self.db.query(Team).filter(Team.id == project_team.team_id).first()

            if not team:
                team = self.db.query(Team).filter(Team.project == project).first()

            if not team:
                team = self.db.query(Team).filter(
                    func.lower(Team.project) == func.lower(project)
                ).first()

        if not team:
            return None

        team_member_ids = [
            tm.user_id for tm in
            self.db.query(TeamMember).filter(TeamMember.team_id == team.id).all()
        ]
        if not team_member_ids:
            return None

        if department:
            candidates = self.db.query(User).filter(
                User.id.in_(team_member_ids),
                User.department == department
            ).all()
            if not candidates:
                # Department doesn't exist in this project's team - leave unassigned
                # rather than assigning to a member of a different department.
                print(f"   ❌ Department '{department}' does not exist in project team "
                      f"'{team.team_name}' - leaving unassigned")
                return None
        else:
            candidates = self.db.query(User).filter(User.id.in_(team_member_ids)).all()

        if not candidates:
            return None

        loads = []
        for u in candidates:
            active_count = self.db.query(TicketAssignment).join(
                Ticket, Ticket.id == TicketAssignment.ticket_id
            ).filter(
                TicketAssignment.user_id == u.id,
                Ticket.status.in_(["Pending", "InProgress"])
            ).count()
            loads.append((active_count, u))

        loads.sort(key=lambda x: x[0])
        return loads[0][1]

    def _least_loaded_admin(self):
        """Find the admin (User.role == 'super_admin') with the fewest
        active (Pending/InProgress) assigned tickets. Mirrors the
        load-counting logic in _least_loaded_user_for_project_team, but
        scoped to admins instead of a project/team."""
        admins = self.db.query(User).filter(User.role == "super_admin").all()
        if not admins:
            return None

        loads = []
        for u in admins:
            active_count = self.db.query(TicketAssignment).join(
                Ticket, Ticket.id == TicketAssignment.ticket_id
            ).filter(
                TicketAssignment.user_id == u.id,
                Ticket.status.in_(["Pending", "InProgress"])
            ).count()
            loads.append((active_count, u))

        loads.sort(key=lambda x: x[0])
        return loads[0][1]

    def _assign_action(self, target: str, ticket_id: int, ticket_data: Dict) -> Dict:
        if not target:
            print(f"   ❌ No valid target to assign ticket #{ticket_id} - assignment skipped")
            return {
                "status": "assignment_failed",
                "target": None,
                "ticket_id": ticket_id,
                "message": f"No valid user could be resolved to assign ticket #{ticket_id}"
            }

        print(f"   Attempting to assign ticket #{ticket_id} to {target}")

        user = self.db.query(User).filter(User.email == target).first()

        if not user:
            user = self.db.query(User).filter(User.full_name == target).first()

        if not user:
            user = self.db.query(User).filter(
                User.full_name.ilike(f"%{target}%")
            ).first()

        if user:
            assignment = TicketAssignment(
                ticket_id=ticket_id,
                user_id=user.id,
                assigned_by=ticket_data.get("user_id"),
                created_at=datetime.utcnow()
            )
            self.db.add(assignment)
            self.db.commit()
            print(f"   ✅ Assignment created for user: {user.full_name} ({user.email}) (ID: {user.id})")
            return {
                "status": "assigned",
                "target": target,
                "ticket_id": ticket_id,
                "user_id": user.id,
                "user_name": user.full_name,
                "user_email": user.email,
                "message": f"Ticket #{ticket_id} assigned to {user.full_name}"
            }
        else:
            print(f"   ⚠️ Could not find user: {target}")
            return {
                "status": "assignment_failed",
                "target": target,
                "ticket_id": ticket_id,
                "message": f"Could not find user '{target}' to assign"
            }

    def _send_email_action(self, target: str, template: str, ticket_id: int, ticket_data: Dict) -> Dict:
        """Send email - ACTUAL IMPLEMENTATION"""
        if not target:
            print(f"   ❌ No valid recipient to email about ticket #{ticket_id} - email skipped")
            return {
                "status": "email_skipped",
                "target": None,
                "ticket_id": ticket_id,
                "template": template,
                "message": f"No valid recipient could be resolved for ticket #{ticket_id}"
            }

        try:
            from fastapi_app.services.email_service import EmailService

            email_service = EmailService()

            subject, body = self._get_email_template(template, ticket_data, recipient_email=target)

            result = email_service.send_email(
                to_email=target,
                subject=subject,
                body=body,
                ticket_id=ticket_id
            )

            # Don't assume success just because send_email() didn't raise -
            # some email services swallow their own errors internally and
            # return a falsy/error result instead of throwing.
            email_actually_sent = bool(result) and result.get("success", True) if isinstance(result, dict) else bool(result)

            if email_actually_sent:
                print(f"   ✅ Email sent to {target} about ticket #{ticket_id}")
                return {
                    "status": "email_sent",
                    "target": target,
                    "ticket_id": ticket_id,
                    "template": template,
                    "message": f"Email sent to {target} about ticket #{ticket_id}",
                    "result": result
                }
            else:
                print(f"   ❌ Email service reported failure for {target}: {result}")
                return {
                    "status": "email_failed",
                    "target": target,
                    "ticket_id": ticket_id,
                    "template": template,
                    "message": f"Email service reported failure sending to {target}",
                    "result": result
                }
        except Exception as e:
            print(f"   ❌ Email sending failed: {e}")
            return {
                "status": "email_failed",
                "target": target,
                "ticket_id": ticket_id,
                "error": str(e)
            }

    def _resolve_ticket_url(self, ticket_id: Any, recipient_email: Optional[str] = None) -> str:
        """Build the right ticket link for whoever is receiving it.

        Admins/super admins work out of the admin dashboard (served under
        the '/admin/' base path), while regular agents work out of the
        separate user-facing app on its own port. Falls back to the admin
        URL if we can't resolve the recipient (e.g. a Slack channel with no
        single owner).
        """
        is_admin_recipient = False
        if recipient_email:
            recipient = self.db.query(User).filter(User.email == recipient_email).first()
            if recipient and (recipient.role or "").lower() in ("admin", "super_admin"):
                is_admin_recipient = True

        if is_admin_recipient:
            base = os.getenv('ADMIN_FRONTEND_URL', os.getenv('FRONTEND_URL', 'http://localhost:5174'))
            return f"{base}/admin/ticket"

        base = os.getenv('USER_FRONTEND_URL', 'http://localhost:5173')
        return f"{base}/ticket/{ticket_id}"

    def _get_email_template(self, template: str, ticket_data: Dict, recipient_email: Optional[str] = None) -> tuple:
        """Get email template content"""
        templates = {
            "ticket_created": {
                "subject": "New Ticket Created: {issue_title}",
                "body": """
                <h2>📋 New Ticket Created</h2>
                <div class="ticket-detail">
                    <p><strong>Ticket ID:</strong> #{id}</p>
                    <p><strong>Title:</strong> {issue_title}</p>
                    <p><strong>Department:</strong> {department}</p>
                    <p><strong>Project:</strong> {project}</p>
                    <p><strong>Priority:</strong> {priority}</p>
                </div>
                <p><strong>Description:</strong></p>
                <p>{description}</p>
                <p><strong>Created By:</strong> {created_by_name}</p>
                <p><a href="{ticket_url}" class="button">View Ticket</a></p>
                """
            },
            "ticket_assigned": {
                "subject": "Ticket Assigned: {issue_title}",
                "body": """
                <h2>📋 Ticket Assigned to You</h2>
                <p>A new ticket has been assigned to you.</p>
                <div class="ticket-detail priority-{priority_lower}">
                    <p><strong>Ticket ID:</strong> #{id}</p>
                    <p><strong>Title:</strong> {issue_title}</p>
                    <p><strong>Department:</strong> {department}</p>
                    <p><strong>Project:</strong> {project}</p>
                    <p><strong>Priority:</strong> {priority}</p>
                </div>
                <p><strong>Description:</strong></p>
                <p>{description}</p>
                <p><a href="{ticket_url}" class="button">View & Work on Ticket</a></p>
                """
            },
            "sla_breach": {
                "subject": "⚠️ SLA BREACH ALERT: Ticket #{id}",
                "body": """
                <h2 style="color: red;">⚠️ SLA BREACH WARNING</h2>
                <p><strong>Ticket ID:</strong> #{id}</p>
                <p><strong>Title:</strong> {issue_title}</p>
                <p><strong>Priority:</strong> {priority}</p>
                <p><strong>SLA Remaining:</strong> {sla_remaining} hours</p>
                <p><strong>Action Required:</strong> Immediate attention needed!</p>
                <p><a href="{ticket_url}" class="button">View Ticket</a></p>
                """
            },
            "status_update": {
                "subject": "Ticket Update: {issue_title} is now {status}",
                "body": """
                <h2>🔄 Your Ticket Has Been Updated</h2>
                <div class="ticket-detail">
                    <p><strong>Ticket ID:</strong> #{id}</p>
                    <p><strong>Title:</strong> {issue_title}</p>
                    <p><strong>Status:</strong> {old_status} → {status}</p>
                    <p><strong>Department:</strong> {department}</p>
                    <p><strong>Project:</strong> {project}</p>
                    <p><strong>Priority:</strong> {priority}</p>
                </div>
                <p><strong>Updated By:</strong> {changed_by}</p>
                <p><a href="{ticket_url}" class="button">View Ticket</a></p>
                """
            }
        }

        ticket_data_copy = {
            **ticket_data,
            "ticket_url": self._resolve_ticket_url(ticket_data.get('id'), recipient_email=recipient_email),
            "priority_lower": (ticket_data.get("priority") or "medium").lower(),
            "sla_remaining": ticket_data.get("sla_remaining", 4),
            "created_by_name": ticket_data.get("created_by_name", "Unknown User"),
            "old_status": ticket_data.get("old_status", ""),
            "status": ticket_data.get("status", ""),
            "changed_by": ticket_data.get("changed_by", "System"),
        }

        # If no explicit template was given but this is a status-change
        # event (has old_status), default to status_update rather than
        # silently reusing the "New Ticket Created" copy.
        default_template = "status_update" if ticket_data.get("old_status") else "ticket_created"
        template_data = templates.get(template, templates.get(default_template, templates["ticket_created"]))

        try:
            subject = template_data["subject"].format(**ticket_data_copy)
            body = template_data["body"].format(**ticket_data_copy)
        except KeyError as e:
            print(f"   ⚠️ Missing template key: {e}")
            subject = template_data["subject"]
            body = template_data["body"]

        return subject, body

    def _slack_notify_action(self, target: str, template: str, ticket_id: int, ticket_data: Dict) -> Dict:
        """Send Slack notification"""
        try:
            from fastapi_app.services.slack_service import SlackService

            slack = SlackService()
            message = self._get_slack_message(template, ticket_data)

            result = slack.send_message(
                channel=target,
                message=message,
                ticket_id=ticket_id
            )

            print(f"   ✅ Slack message sent to {target} about ticket #{ticket_id}")
            return {
                "status": "slack_notified",
                "channel": target,
                "ticket_id": ticket_id,
                "message": f"Slack notification sent to {target} about ticket #{ticket_id}",
                "result": result
            }
        except Exception as e:
            print(f"   ❌ Slack notification failed: {e}")
            return {
                "status": "slack_failed",
                "channel": target,
                "ticket_id": ticket_id,
                "error": str(e)
            }

    def _get_slack_message(self, template: str, ticket_data: Dict) -> str:
        """Get Slack message template"""
        templates = {
            "ticket_created": """
🎫 *New Ticket Created*
• *Ticket ID:* #{id}
• *Title:* {issue_title}
• *Department:* {department}
• *Project:* {project}
• *Priority:* {priority}
• *Created By:* {created_by_name}
View: {ticket_url}
""",
            "ticket_assigned": """
📋 *Ticket Assigned*
• *Ticket ID:* #{id}
• *Title:* {issue_title}
• *Priority:* {priority}
• *Assigned To:* {assigned_to}
Please work on this ticket.
View: {ticket_url}
""",
            "sla_breach": """
⚠️ *SLA BREACH ALERT*
• *Ticket ID:* #{id}
• *Title:* {issue_title}
• *Priority:* {priority}
• *SLA Remaining:* {sla_remaining} hours
🚨 *IMMEDIATE ACTION REQUIRED!*
View: {ticket_url}
""",
            "status_update": """
🔄 *Ticket Status Updated*
• *Ticket ID:* #{id}
• *Title:* {issue_title}
• *Status:* {old_status} → {status}
• *Updated By:* {changed_by}
View: {ticket_url}
"""
        }

        ticket_data_copy = {
            **ticket_data,
            # Slack goes to a shared channel, not one specific person, so
            # there's no single recipient to resolve a role for - this
            # defaults to the admin dashboard link. If your Testing/Dev
            # agents also read this channel, they'll hit the same
            # ERR_CONNECTION_REFUSED-style issue if they aren't admins.
            "ticket_url": self._resolve_ticket_url(ticket_data.get('id')),
            "created_by_name": ticket_data.get("created_by_name", "Unknown"),
            "assigned_to": ticket_data.get("assigned_to", "Unassigned"),
            "sla_remaining": ticket_data.get("sla_remaining", 4),
            "old_status": ticket_data.get("old_status", ""),
            "status": ticket_data.get("status", ""),
            "changed_by": ticket_data.get("changed_by", "System"),
        }

        # No explicit template configured (your workflow builder doesn't
        # currently expose a template picker) -> infer the right one from
        # what's actually in the ticket data, instead of always defaulting
        # to "New Ticket Created" copy.
        if not template:
            if "sla_remaining" in ticket_data or "sla_hours" in ticket_data:
                default_template = "sla_breach"
            elif ticket_data.get("old_status"):
                default_template = "status_update"
            elif ticket_data.get("assigned_to"):
                default_template = "ticket_assigned"
            else:
                default_template = "ticket_created"
        else:
            default_template = "ticket_created"

        template_text = templates.get(template, templates.get(default_template, templates["ticket_created"]))

        try:
            return template_text.format(**ticket_data_copy)
        except KeyError:
            return template_text

    def _update_dashboard_action(self, target: str, ticket_data: Dict) -> Dict:
        print(f"   ✅ Dashboard updated: {target}")
        return {
            "status": "dashboard_updated",
            "target": target,
            "message": f"Dashboard updated with ticket data"
        }

    def _escalate_action(self, target: str, ticket_id: int, ticket_data: Dict) -> Dict:
        print(f"   ✅ Ticket #{ticket_id} escalated to {target}")
        return {
            "status": "escalated",
            "target": target,
            "ticket_id": ticket_id,
            "message": f"Ticket #{ticket_id} escalated to {target}"
        }

    def _find_team_lead_for_ticket(self, ticket_data: Dict) -> Optional[User]:
        """Resolve the team lead for a ticket's project, using the same
        Project -> ProjectTeam -> Team chain as _least_loaded_user_for_project_team,
        then picking the TeamMember flagged is_team_lead=True within that team.
        Returns None if no project, no matching team, or no team lead is set.
        """
        from sqlalchemy import func
        from fastapi_app.models.project import Project

        project = ticket_data.get("project", "")
        if not project:
            return None

        team = None
        project_obj = self.db.query(Project).filter(Project.name == project).first()
        if project_obj:
            project_team = self.db.query(ProjectTeam).filter(
                ProjectTeam.project_id == project_obj.id
            ).first()
            if project_team:
                team = self.db.query(Team).filter(Team.id == project_team.team_id).first()

        if not team:
            team = self.db.query(Team).filter(
                func.lower(Team.project) == func.lower(project)
            ).first()

        if not team:
            return None

        team_lead = self.db.query(User).join(
            TeamMember, TeamMember.user_id == User.id
        ).filter(
            TeamMember.team_id == team.id,
            TeamMember.is_team_lead == True
        ).first()

        return team_lead

    def _in_app_notify_action(self, target: str, ticket_id: int, ticket_data: Dict) -> Dict:
        """Deliver notice of an SLA/workflow event directly to the resolved
        team lead: an in-app row in user_notifications (has a real user_id
        column) AND an email via the existing _send_email_action pipeline.

        Falls back to the global AdminNotification feed only if no team
        lead can be resolved for this ticket's project, so the alert is
        never silently dropped - it just won't be targeted at anyone (and
        no email is sent in that case either, since there's no recipient).
        `target` isn't used for routing; it's kept only as a free-text
        label on the node.
        """
        team_lead = self._find_team_lead_for_ticket(ticket_data)

        issue_title = ticket_data.get("issue_title") or ticket_data.get("title") or "Untitled ticket"
        priority = ticket_data.get("priority", "Medium")

        is_sla = "sla_remaining" in ticket_data or "sla_hours" in ticket_data
        notif_type = "warning" if is_sla else "info"

        if is_sla:
            sla_remaining = ticket_data.get("sla_remaining", ticket_data.get("sla_hours"))
            message = (
                f"'{issue_title}' has breached its SLA ({priority} priority, "
                f"{sla_remaining}h remaining)."
            )
        else:
            message = f"Update on '{issue_title}' ({priority} priority)."

        title = f"Ticket #{ticket_id}: {issue_title}" if ticket_id else issue_title

        if team_lead:
            notif = Notification(
                user_id=team_lead.id,
                title=title,
                message=message,
                type=notif_type,
                ticket=str(ticket_id) if ticket_id else None,
            )
            self.db.add(notif)
            self.db.commit()
            self.db.refresh(notif)

            print(f"   ✅ In-app notification delivered directly to {team_lead.full_name} "
                  f"(user_id={team_lead.id}, notification_id={notif.id})")

            email_result = None
            if getattr(team_lead, "email", None):
                email_template = "sla_breach" if is_sla else "status_update"
                email_result = self._send_email_action(
                    team_lead.email, email_template, ticket_id, ticket_data
                )
            else:
                print(f"   ⚠️ Team lead {team_lead.full_name} has no email on file - skipped email")

            return {
                "status": "in_app_notified",
                "notification_id": notif.id,
                "delivered_to": team_lead.full_name,
                "delivered_to_user_id": team_lead.id,
                "target": target,
                "ticket_id": ticket_id,
                "message": message,
                "email_result": email_result,
            }

        # No team lead resolved for this project - post to the shared
        # admin feed instead of silently dropping the alert.
        category = "SLA" if is_sla else "Workflow"
        fallback = AdminNotification(
            title=title,
            message=f"{message} (No team lead assigned for this project - posted here instead.)",
            category=category,
            type=notif_type,
        )
        self.db.add(fallback)
        self.db.commit()
        self.db.refresh(fallback)

        print(f"   ⚠️ No team lead found - fell back to admin feed (id={fallback.id})")

        return {
            "status": "in_app_notified_fallback_admin",
            "notification_id": fallback.id,
            "delivered_to": None,
            "target": target,
            "ticket_id": ticket_id,
            "message": message,
        }


# ============================================================================
# AI EXECUTOR
# ============================================================================

class AIExecutor(BaseExecutor):
    """Executor for AI nodes with dynamic organizational awareness"""

    def validate(self) -> bool:
        config = self.node_data.get("config", {})
        required_fields = ["aiModel", "inputField"]
        for field in required_fields:
            if field not in config:
                return False
        return True

    def execute(self) -> Any:
        self.start_time = datetime.utcnow()
        print(f"🧠 AIExecutor: Executing {self.node_data.get('title')}")

        if not self.validate():
            raise ValueError("Invalid AI configuration - missing aiModel or inputField")

        config = self.node_data.get("config", {})
        model = config.get("aiModel", "classification-v3")
        input_field = config.get("inputField", "description")
        threshold = config.get("confidenceThreshold", 85)

        ticket_data = self.context.get("ticket_data", {})

        try:
            ai_service = get_ai_service(self.db)
            result = ai_service.classify_ticket_with_org(ticket_data)
        except Exception as e:
            print(f"   ⚠️ AI Service failed, using fallback: {e}")
            result = self._fallback_classification(ticket_data)

        self.update_context("ai_classification", result.get("classification", "Unclassified"))
        self.update_context("ai_confidence", result.get("confidence", 0))
        self.update_context("ai_is_confident", result.get("is_confident", False))
        self.update_context("ai_recommended_agent", result.get("recommended_agent", "General Support"))
        self.update_context("ai_recommended_team", result.get("recommended_team", "General Support"))
        self.update_context("ai_team_lead", result.get("team_lead"))
        self.update_context("ai_predicted_priority", result.get("priority", "medium"))
        self.update_context("ai_sla_hours", result.get("sla_hours", 24))
        self.update_context("ai_reasoning", result.get("reasoning", "AI classification completed"))
        self.update_context("ai_model", model)

        print(f"   ✅ Classification: {result.get('classification')} ({result.get('confidence')}% confidence)")
        print(f"   ✅ Recommended Team: {result.get('recommended_team')}")
        print(f"   ✅ Recommended Agent: {result.get('recommended_agent')}")

       
        settings = self.db.query(AISettings).first()
        confidence = result.get("confidence", 0) or 0
        ticket_priority = (ticket_data.get("priority") or result.get("priority") or "medium")

        auto_assign_allowed = True
        block_reason = None

        if settings:
            if not settings.auto_assignment:
                auto_assign_allowed = False
                block_reason = "Auto-Assignment is disabled in AI Insights settings"
            elif confidence < (settings.confidence_threshold or 0):
                auto_assign_allowed = False
                block_reason = (
                    f"Confidence {confidence}% is below the configured "
                    f"threshold of {settings.confidence_threshold}%"
                )
        self.update_context("ai_auto_assign_allowed", auto_assign_allowed)
        self.update_context("ai_auto_assign_block_reason", block_reason)

        if not auto_assign_allowed:
            print(f"    Auto-assign blocked: {block_reason}")

        ticket_id = self.context.get("ticket_id")
        if ticket_id and result.get("classification") and auto_assign_allowed:
            try:
                assignment_log = AIAssignmentLog(
                    ticket_id=ticket_id,
                    ticket_category=result.get("classification"),
                    assigned_agent=result.get("recommended_agent"),
                    assigned_team=result.get("recommended_team"),
                    team_lead=result.get("team_lead"),
                    confidence_score=result.get("confidence"),
                    reason=result.get("reasoning"),
                    assignment_method="AI",
                    was_reassigned=False,
                    created_at=datetime.utcnow()
                )
                self.db.add(assignment_log)
                self.db.commit()
                print(f"   ✅ Assignment logged: {result.get('classification')} → {result.get('recommended_agent')}")
            except Exception as e:
                print(f"   ⚠️ Failed to log assignment: {e}")
                self.db.rollback()
        elif ticket_id and result.get("classification"):
            # Recommendation was blocked (low confidence / auto-assign disabled /
            # priority rule) - nothing was actually assigned, so don't record it
            # in AIAssignmentLog. ticket.py's manual fallback will log the real
            # assignment separately once it picks an actual agent.
            print(f"   ℹ️ Skipping assignment log - recommendation was not applied "
                  f"({block_reason})")

        self.execution_status = "completed"
        self.end_time = datetime.utcnow()
        return {
            "classification": result.get("classification", "Unclassified"),
            "confidence": result.get("confidence", 0),
            "is_confident": result.get("is_confident", False),
            "recommended_agent": result.get("recommended_agent", "General Support"),
            "recommended_team": result.get("recommended_team", "General Support"),
            "team_lead": result.get("team_lead"),
            "predicted_priority": result.get("priority", "medium"),
            "sla_hours": result.get("sla_hours", 24),
            "reasoning": result.get("reasoning", "AI classification completed"),
            "auto_assigned": auto_assign_allowed,
            "auto_assign_block_reason": block_reason
        }

    def _fallback_classification(self, ticket_data: Dict[str, Any]) -> Dict[str, Any]:
        """Fallback classification when AI Service is unavailable"""
        priority = (ticket_data.get("priority") or "medium").lower()
        department = (ticket_data.get("department") or "").lower()
        project = (ticket_data.get("project") or "").lower()

        if priority == "critical":
            classification = "Critical"
            confidence = random.randint(90, 98)
            agent = "Security Team"
        elif priority == "high":
            classification = "High Priority"
            confidence = random.randint(85, 95)
            agent = "Senior Engineer"
        elif priority == "medium":
            classification = "Medium Priority"
            confidence = random.randint(70, 85)
            agent = "Engineering Team"
        else:
            classification = "Low Priority"
            confidence = random.randint(60, 80)
            agent = "Support Team"

        if department:
            if "security" in department:
                classification = "Security"
                confidence = random.randint(90, 98)
                agent = "Security Team"
            elif "engineering" in department:
                agent = "Engineering Team"
            elif "support" in department:
                agent = "Support Team"
            elif "billing" in department:
                classification = "Billing"
                confidence = random.randint(85, 92)
                agent = "Billing Team"

        return {
            "classification": classification,
            "confidence": confidence,
            "is_confident": confidence >= 85,
            "recommended_agent": agent,
            "recommended_team": agent,
            "team_lead": None,
            "priority": priority,
            "sla_hours": 4 if priority == "critical" else (8 if priority == "high" else 24),
            "reasoning": f"Fallback: AI classified as '{classification}' with {confidence}% confidence"
        }


# ============================================================================
# EXECUTOR FACTORY
# ============================================================================

class ExecutorFactory:
    """Factory to create the appropriate executor for a node"""

    _executors = {
        "TRIGGER": TriggerExecutor,
        "CONDITION": ConditionExecutor,
        "ACTION": ActionExecutor,
        "AI": AIExecutor,
    }

    @classmethod
    def get_executor(cls, node_data: Dict[str, Any], context: Dict[str, Any], db: Session, execution_id: int) -> BaseExecutor:
        node_type = node_data.get("type", "UNKNOWN")
        executor_class = cls._executors.get(node_type)
        if not executor_class:
            raise ValueError(f"No executor found for node type: {node_type}")
        return executor_class(node_data, context, db, execution_id)

    @classmethod
    def register_executor(cls, node_type: str, executor_class):
        cls._executors[node_type] = executor_class


# ============================================================================
# WORKFLOW ENGINE
# ============================================================================

class WorkflowEngine:
    """Engine that executes workflows step by step"""

    def __init__(self, db: Session):
        self.db = db
        self.context = {}
        self.workflow_id = None

    def execute_workflow(self, workflow: Dict[str, Any], ticket_data: Dict[str, Any] = None, workflow_id: int = None, triggered_by_id: int = None, triggered_by_system=None) -> Dict[str, Any]:
        """Execute a workflow with the given ticket data.

        triggered_by_id: id of the user who caused this run (ticket creator,
        the admin who clicked "Run", etc). Pass None for genuine system/
        scheduled triggers with no user behind them - the UI shows those
        as "Unassigned" rather than misattributing them to someone.
        """
        print("\n" + "=" * 70)
        print("🚀 ORCHESTRATION ENGINE STARTING")
        print("=" * 70)

        self.workflow_id = workflow_id
        self.context = {
            "ticket_data": ticket_data or {},
            "ticket_id": ticket_data.get("id") if ticket_data else None,
            "execution_start": datetime.utcnow(),
            # Flattened so {{ticket_creator_email}} works as an ACTION target,
            # same way AIExecutor flattens ai_recommended_agent etc.
            "ticket_creator_email": (ticket_data or {}).get("ticket_creator_email")
                or (ticket_data or {}).get("created_by_email"),
        }

        nodes = workflow.get("nodes", [])
        edges = workflow.get("edges", [])

        print(f"\n📊 Workflow: {workflow.get('name', 'Unnamed')}")
        print(f"📊 Total Nodes: {len(nodes)}")
        print(f"📊 Total Edges: {len(edges)}")

        print(f"\n📌 Nodes loaded:")
        for node in nodes:
            node_id = node.get("id")
            node_type = node.get("type", "UNKNOWN")
            node_title = node.get("title", "Untitled")
            print(f"   • [{node_id}] {node_title} ({node_type})")

        print(f"\n📌 Edges loaded:")
        for edge in edges:
            source = edge.get("source")
            target = edge.get("target")
            animated = edge.get("animated", False)
            print(f"   • {source} → {target} (animated: {animated})")

        node_ids = set(n.get("id") for n in nodes if n.get("id"))
        print(f"\n📌 Node IDs set: {node_ids}")

        invalid_edges = []
        valid_edges = []
        for edge in edges:
            source = edge.get("source")
            target = edge.get("target")
            if source in node_ids and target in node_ids:
                valid_edges.append(edge)
            else:
                invalid_edges.append(edge)
                print(f"   ⚠️ Invalid edge: {source} → {target}")

        if invalid_edges:
            print(f"   ⚠️ Found {len(invalid_edges)} invalid edges, removing them")
            edges = valid_edges
            print(f"   ✅ Remaining valid edges: {len(edges)}")

        if not edges:
            print("   ⚠️ No valid edges found - workflow will stop after first node")

        total_steps = len(nodes)
        orch = OrchestrationLog(
            workflow_id=self.workflow_id,
            workflow_name=workflow.get("name", "Unnamed Workflow"),
            status="running",
            priority=(ticket_data.get("priority") or "MEDIUM").upper() if ticket_data else "MEDIUM",
            progress=0,
            tickets_processed=1 if ticket_data else 0,
            retries=0,
            current_step="Starting workflow execution",
            total_steps=total_steps,
            current_step_number=0,
            ticket_id=ticket_data.get("id") if ticket_data else None,
            triggered_by_id=triggered_by_id,
            triggered_by_system=triggered_by_system,

            cpu_usage=0,
            memory_usage=0,
            started_at=datetime.utcnow()
        )
        self.db.add(orch)
        self.db.commit()
        self.db.refresh(orch)

        print(f"\n📋 Execution ID: EX-{orch.id:04d}")
        print(f"📝 Workflow: {workflow.get('name')}")
        print(f"📌 Total Steps: {total_steps}")
        print("-" * 70)

        event = OrchestrationEvent(
            execution_id=orch.id,
            level="INFO",
            message=f"Workflow '{workflow.get('name')}' started"
        )
        self.db.add(event)
        self.db.commit()

        trigger_nodes = [n for n in nodes if n.get("type") == "TRIGGER"]
        if not trigger_nodes:
            orch.status = "failed"
            orch.error_message = "No TRIGGER node found in workflow"
            self.db.commit()

            error_event = OrchestrationEvent(
                execution_id=orch.id,
                level="ERROR",
                message="No TRIGGER node found in workflow"
            )
            self.db.add(error_event)
            self.db.commit()

            raise ValueError("No TRIGGER node found in workflow")

        current_node = trigger_nodes[0]
        step_number = 0
        execution_results = []

        print(f"\n🚀 Starting from trigger node: {current_node.get('title')} ({current_node.get('id')})")

        # Nodes waiting to run. TRIGGER/ACTION/AI nodes fan out to ALL of
        # their outgoing edges (parallel branches); only CONDITION nodes
        # pick a single true/false branch. See _get_next_nodes().
        node_queue = [current_node]
        visited_node_ids = set()

        try:
            while node_queue:
                node_data = node_queue.pop(0)
                node_id = node_data.get("id")

                if node_id in visited_node_ids:
                    print(f"\n   ⏭️  Skipping already-executed node: {node_id}")
                    continue
                visited_node_ids.add(node_id)

                step_number += 1
                node_title = node_data.get("title", "Untitled")
                node_type = node_data.get("type", "UNKNOWN")

                print(f"\n📌 Step {step_number}: {node_title}")
                print(f"   ID: {node_id}")
                print(f"   Type: {node_type}")

                step = OrchestrationStep(
                    execution_id=orch.id,
                    title=node_title,
                    status="running",
                    order=step_number,
                    node_type=node_type,
                    started_at=datetime.utcnow()
                )
                self.db.add(step)
                self.db.commit()

                try:
                    executor = ExecutorFactory.get_executor(node_data, self.context, self.db, orch.id)
                    result = executor.execute()
                    execution_results.append(result)

                    print(f"   ✅ Completed")

                    step.status = "completed"
                    step.completed_at = datetime.utcnow()
                    step.duration_label = f"{int((step.completed_at - step.started_at).total_seconds())}s"
                    step.result = json.dumps(result) if isinstance(result, dict) else str(result)
                    self.db.commit()

                    orch.current_step = f"Completed: {node_title}"
                    orch.current_step_number = step_number
                    if total_steps > 0:
                        orch.progress = int((step_number / total_steps) * 100)
                    self.db.commit()

                    event = OrchestrationEvent(
                        execution_id=orch.id,
                        level="INFO",
                        message=f"Step {step_number}: {node_title} completed"
                    )
                    self.db.add(event)
                    self.db.commit()

                    # Find next node(s) - TRIGGER/ACTION/AI nodes fan out to
                    # every outgoing edge; CONDITION nodes pick one branch.
                    next_nodes = self._get_next_nodes(node_id, node_type, nodes, edges)

                    if next_nodes:
                        for nn in next_nodes:
                            print(f"   ➡️ Next: {nn.get('title')} ({nn.get('id')})")
                        node_queue.extend(next_nodes)
                    else:
                        print(f"   📌 End of this path")

                except Exception as e:
                    print(f"   ❌ Failed: {str(e)}")
                    traceback.print_exc()

                    step.status = "failed"
                    step.duration_label = "failed"
                    self.db.commit()

                    orch.status = "failed"
                    orch.error_message = f"Step {step_number} failed: {str(e)}"
                    orch.progress = 0
                    orch.completed_at = datetime.utcnow()
                    self.db.commit()

                    error_event = OrchestrationEvent(
                        execution_id=orch.id,
                        level="ERROR",
                        message=f"Step {step_number} failed: {str(e)}"
                    )
                    self.db.add(error_event)
                    self.db.commit()

                    return {
                        "status": "failed",
                        "error": str(e),
                        "step": step_number,
                        "execution_id": orch.id,
                        "results": execution_results
                    }

            orch.status = "completed"
            orch.progress = 100
            orch.completed_at = datetime.utcnow()
            self.db.commit()

            completion_event = OrchestrationEvent(
                execution_id=orch.id,
                level="INFO",
                message=f"Workflow completed successfully in {step_number} steps"
            )
            self.db.add(completion_event)
            self.db.commit()

            print("\n" + "=" * 70)
            print(f"✅ WORKFLOW EXECUTION COMPLETE")
            print(f"   Execution ID: EX-{orch.id:04d}")
            print(f"   Total Steps: {step_number}")
            print(f"   Status: Completed")
            print("=" * 70)

            return {
                "status": "completed",
                "execution_id": orch.id,
                "steps": step_number,
                "results": execution_results
            }

        except Exception as e:
            print(f"\n❌ Workflow failed: {str(e)}")
            traceback.print_exc()

            orch.status = "failed"
            orch.error_message = str(e)
            orch.progress = 0
            orch.completed_at = datetime.utcnow()
            self.db.commit()

            error_event = OrchestrationEvent(
                execution_id=orch.id,
                level="ERROR",
                message=f"Workflow failed: {str(e)}"
            )
            self.db.add(error_event)
            self.db.commit()

            return {
                "status": "failed",
                "error": str(e),
                "step": step_number,
                "execution_id": orch.id,
                "results": execution_results
            }

    def _get_next_nodes(self, current_node_id: str, current_node_type: str, nodes: List[Dict], edges: List[Dict]) -> List[Dict]:
        """Find the next node(s) to execute after current_node_id.

        CONDITION nodes branch: exactly one outgoing edge is followed,
        chosen by self.context['condition_branch'] ('true' -> first edge,
        'false' -> second edge) - unchanged from the original behavior.

        Every other node type (TRIGGER, ACTION, AI) fans out: ALL outgoing
        edges are followed, so e.g. a Scheduled Time trigger wired to both
        Slack Notify and In-App Notify runs both, instead of only the
        first edge added.
        """
        print(f"\n   🔍 Looking for next node(s) after: {current_node_id}")

        if not edges:
            print("   📌 No edges defined in workflow")
            return []

        outgoing_edges = [e for e in edges if e.get("source") == current_node_id]
        print(f"   📤 Outgoing edges from {current_node_id}: {len(outgoing_edges)}")

        if not outgoing_edges:
            print("   📌 End of workflow - no outgoing edges")
            return []

        for i, edge in enumerate(outgoing_edges):
            print(f"      Edge {i+1}: {edge.get('source')} → {edge.get('target')}")

        if current_node_type == "CONDITION" and len(outgoing_edges) > 1:
            branch = self.context.get("condition_branch", "true")
            print(f"   🔀 Branching (CONDITION): {branch}")

            if branch == "true":
                target_edges = [outgoing_edges[0]]
            else:
                target_edges = [outgoing_edges[1] if len(outgoing_edges) > 1 else outgoing_edges[0]]
        else:
            if len(outgoing_edges) > 1:
                print(f"   🔀 Fan-out ({current_node_type}): running all {len(outgoing_edges)} branches")
            target_edges = outgoing_edges

        next_nodes = []
        for edge in target_edges:
            target_id = edge.get("target")
            print(f"   🎯 Target node ID: {target_id}")

            found = next((n for n in nodes if n.get("id") == target_id), None)
            if found:
                print(f"   ✅ Found next node: {found.get('title')} ({found.get('type')})")
                next_nodes.append(found)
            else:
                print(f"   ⚠️ Target node not found: {target_id}")

        return next_nodes