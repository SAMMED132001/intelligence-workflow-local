# fastapi_app/services/scheduler_service.py
"""
Background scheduler for "Scheduled Time" workflow triggers.

There was previously no mechanism to fire scheduled workflows at all -
this adds one using APScheduler, running inside the same FastAPI process.

Install: pip install apscheduler
"""
from datetime import datetime, timedelta
from apscheduler.schedulers.background import BackgroundScheduler

from fastapi_app.core.database import SessionLocal
from fastapi_app.models.workflow import Workflow
from fastapi_app.models.ticket import Ticket
from fastapi_app.models.user import User
from fastapi_app.models.workflow_executors import WorkflowEngine

# Same values ai_service.py uses for SLA-hours-by-priority, kept in sync
# manually since there's no shared constant module.
SLA_HOURS_BY_PRIORITY = {
    "critical": 4,
    "high": 8,
    "medium": 24,
    "low": 48,
}

# How often the scheduler wakes up to check for due workflows. Actual
# per-workflow frequency is controlled by each workflow's own
# intervalMinutes (see _is_due below) - this is just the polling floor.
POLL_INTERVAL_MINUTES = 5


import re


def _get_trigger_node(workflow: Workflow) -> dict:
    for node in workflow.nodes or []:
        if node.get("type") == "TRIGGER":
            return node
    return {}


def _is_scheduled_workflow(workflow: Workflow) -> bool:
    """The builder UI has no dedicated 'scheduled' trigger_type toggle -
    detect it directly from the trigger node instead, which is more
    reliable than trusting workflow.trigger_type ever got set correctly.

    Matches if either:
    - The trigger node's label is "Scheduled Time", or
    - Its Event Type field contains "interval" (however the user phrased it,
      e.g. "intervalMinutes: 15")
    """
    node = _get_trigger_node(workflow)
    if not node:
        return False
    label = (node.get("title") or node.get("data", {}).get("label") or node.get("label") or "").lower()
    event_type = (node.get("config", {}).get("eventType") or "").lower()
    return "scheduled" in label or "interval" in event_type


def _parse_interval_minutes(workflow: Workflow, default: int = 15) -> int:
    """Extract a number from the free-text Event Type field, e.g.
    "intervalMinutes: 15" -> 15. Falls back to `default` if nothing
    numeric is found."""
    node = _get_trigger_node(workflow)
    event_type = node.get("config", {}).get("eventType", "")
    match = re.search(r"\d+", event_type)
    return int(match.group()) if match else default


def _parse_check_type(workflow: Workflow, default: str = "sla_breach") -> str:
    """The Filter Expression field is being used to hold the check type
    directly (e.g. "sla_breach"), since there's no dedicated field for it."""
    node = _get_trigger_node(workflow)
    filter_expr = (node.get("config", {}).get("filterExpression") or "").strip()
    return filter_expr or default


def _is_due(workflow: Workflow, interval_minutes: int) -> bool:
    """A scheduled workflow is 'due' if it has never run, or if enough
    time has passed since its last run based on its own configured
    interval (parsed from the TRIGGER node's Event Type field)."""
    if not workflow.last_run:
        return True
    return datetime.utcnow() - workflow.last_run >= timedelta(minutes=interval_minutes)


def _run_sla_breach_check(db, workflow: Workflow):
    """Find every ticket that has blown its SLA and is still open, then
    execute this workflow once per breaching ticket."""
    open_tickets = db.query(Ticket).filter(
        Ticket.status.in_(["Pending", "InProgress"])
    ).all()

    breached = []
    for ticket in open_tickets:
        if not ticket.created_at:
            continue
        sla_hours = SLA_HOURS_BY_PRIORITY.get((ticket.priority or "medium").lower(), 24)
        elapsed_hours = (datetime.utcnow() - ticket.created_at).total_seconds() / 3600
        if elapsed_hours >= sla_hours:
            breached.append((ticket, sla_hours, elapsed_hours))

    if not breached:
        print(f"⏱️  [{workflow.name}] Scheduled check ran - no SLA breaches found")
        return

    print(f"⏱️  [{workflow.name}] Scheduled check found {len(breached)} SLA breach(es)")

    engine = WorkflowEngine(db)
    for ticket, sla_hours, elapsed_hours in breached:
        reporter = db.query(User).filter(User.id == ticket.user_id).first()
        ticket_data = {
            "id": ticket.id,
            "issue_title": ticket.issue_title,
            "description": ticket.description,
            "department": ticket.department,
            "project": ticket.project,
            "priority": ticket.priority,
            "status": ticket.status,
            "user_id": ticket.user_id,
            "created_by_email": reporter.email if reporter else None,
            "ticket_creator_email": reporter.email if reporter else None,
            "created_by_name": reporter.full_name if reporter else "Unknown User",
            "sla_hours": sla_hours,
            "sla_remaining": round(sla_hours - elapsed_hours, 1),  # negative = overdue by that much
        }

        try:
            engine.execute_workflow(
                workflow={
                    "name": workflow.name,
                    "nodes": workflow.nodes,
                    "edges": workflow.edges
                },
                ticket_data=ticket_data,
                workflow_id=workflow.id,
                triggered_by_system="SLA Monitor"
            )
            print(f"   ✅ SLA breach workflow executed for ticket #{ticket.id}")
        except Exception as e:
            print(f"   ❌ SLA breach workflow failed for ticket #{ticket.id}: {e}")


def check_scheduled_workflows():
    """Entry point APScheduler calls every POLL_INTERVAL_MINUTES."""
    db = SessionLocal()
    try:
        # Check every active workflow's trigger node directly, rather than
        # filtering on workflow.trigger_type, since the builder UI has no
        # control that reliably sets it to "scheduled".
        active_workflows = db.query(Workflow).filter(
            Workflow.status == "active"
        ).all()

        scheduled_workflows = [w for w in active_workflows if _is_scheduled_workflow(w)]

        print(f"🔍 Scheduler tick: {len(active_workflows)} active workflow(s), "
              f"{len(scheduled_workflows)} detected as scheduled")

        if not scheduled_workflows:
            for w in active_workflows:
                node = _get_trigger_node(w)
                print(f"   - '{w.name}': trigger title={node.get('title')!r}, "
                      f"eventType={node.get('config', {}).get('eventType')!r} -> not scheduled")

        for workflow in scheduled_workflows:
            interval_minutes = _parse_interval_minutes(workflow)
            due = _is_due(workflow, interval_minutes)
            print(f"   - '{workflow.name}': interval={interval_minutes}min, "
                  f"last_run={workflow.last_run}, due={due}")

            if not due:
                continue

            check_type = _parse_check_type(workflow)

            if check_type == "sla_breach":
                _run_sla_breach_check(db, workflow)
            else:
                print(f"⚠️  [{workflow.name}] Unknown scheduled check type '{check_type}' - skipping")
                continue

            workflow.execution_count = (workflow.execution_count or 0) + 1
            workflow.last_run = datetime.utcnow()
            db.commit()
    except Exception as e:
        print(f"❌ Scheduler tick failed: {e}")
    finally:
        db.close()


_scheduler = None


def start_scheduler():
    """Call this once from your FastAPI startup event."""
    global _scheduler
    if _scheduler is not None:
        return  # already running

    _scheduler = BackgroundScheduler()
    _scheduler.add_job(
        check_scheduled_workflows,
        "interval",
        minutes=POLL_INTERVAL_MINUTES,
        id="scheduled_workflow_check",
        replace_existing=True,
    )
    _scheduler.start()
    print(f"🕐 Workflow scheduler started (polling every {POLL_INTERVAL_MINUTES}min)")


def stop_scheduler():
    global _scheduler
    if _scheduler:
        _scheduler.shutdown()
        _scheduler = None