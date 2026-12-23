import asyncio
import os
import smtplib
from datetime import datetime, time, timedelta, timezone
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from io import BytesIO
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from sqlalchemy import distinct, func
from dotenv import load_dotenv
from pathlib import Path

from fastapi_app.core.database import SessionLocal
from fastapi_app.models.admin_notification import AdminNotification
from fastapi_app.models.login_history import LoginHistory
from fastapi_app.models.orchestration import OrchestrationLog
from fastapi_app.models.team import Team
from fastapi_app.models.team_member import TeamMember
from fastapi_app.models.ticket import Ticket, TicketAssignment
from fastapi_app.models.user import User
from fastapi_app.models.user_notification import Notification
from fastapi_app.models.workflow import Workflow


load_dotenv(Path(__file__).resolve().parent.parent / ".env")

try:
    REPORT_TIMEZONE = ZoneInfo(os.getenv("REPORT_TIMEZONE", "Asia/Kolkata"))
except ZoneInfoNotFoundError:
    # Windows Python may not ship the IANA database; India has no DST.
    REPORT_TIMEZONE = timezone(timedelta(hours=5, minutes=30), name="Asia/Kolkata")
REPORT_WEEKDAY = 4  # Friday (Monday=0)
REPORT_HOUR = int(os.getenv("WEEKLY_REPORT_HOUR", "17"))
REPORT_MINUTE = int(os.getenv("WEEKLY_REPORT_MINUTE", "30"))
_last_sent_date = None


def _utc_day_bounds(local_now: datetime):
    local_start = datetime.combine(local_now.date(), time.min, REPORT_TIMEZONE)
    local_end = local_start + timedelta(days=1)
    return (
        local_start.astimezone(timezone.utc).replace(tzinfo=None),
        local_end.astimezone(timezone.utc).replace(tzinfo=None),
    )


def _utc_workweek_bounds(local_now: datetime):
    monday = local_now.date() - timedelta(days=local_now.weekday())
    local_start = datetime.combine(monday, time.min, REPORT_TIMEZONE)
    local_end = local_start + timedelta(days=5)
    return (
        local_start.astimezone(timezone.utc).replace(tzinfo=None),
        local_end.astimezone(timezone.utc).replace(tzinfo=None),
    )


def collect_operational_summary(db, local_now=None, workweek=False):
    local_now = local_now or datetime.now(REPORT_TIMEZONE)
    period_start, period_end = (
        _utc_workweek_bounds(local_now) if workweek else _utc_day_bounds(local_now)
    )
    admin_roles = ("admin", "super_admin", "superadmin")

    team_rows = (
        db.query(Team.id, Team.team_name, func.count(TeamMember.id))
        .outerjoin(TeamMember, TeamMember.team_id == Team.id)
        .group_by(Team.id, Team.team_name)
        .all()
    )
    logged_in_today = (
        db.query(func.count(distinct(LoginHistory.user_id)))
        .join(User, User.id == LoginHistory.user_id)
        .filter(
            LoginHistory.login_time >= period_start,
            LoginHistory.login_time < period_end,
            LoginHistory.login_status == "success",
            ~func.lower(User.role).in_(admin_roles),
        )
        .scalar()
        or 0
    )
    assigned_tickets = (
        db.query(func.count(distinct(TicketAssignment.ticket_id))).scalar() or 0
    )
    admin_tickets = (
        db.query(Ticket)
        .join(User, User.id == Ticket.user_id)
        .filter(func.lower(User.role).in_(admin_roles))
        .count()
    )
    user_tickets = (
        db.query(Ticket)
        .join(User, User.id == Ticket.user_id)
        .filter(~func.lower(User.role).in_(admin_roles))
        .count()
    )
    workflows_today = db.query(Workflow).filter(
        Workflow.created_at >= period_start, Workflow.created_at < period_end
    ).count()
    executions_today = db.query(OrchestrationLog).filter(
        OrchestrationLog.started_at >= period_start,
        OrchestrationLog.started_at < period_end,
    ).count()

    return {
        "generated_at": local_now.isoformat(),
        "timezone": str(REPORT_TIMEZONE),
        "users": {
            "created": db.query(User).filter(~func.lower(User.role).in_(admin_roles)).count(),
            "active": db.query(User).filter(
                ~func.lower(User.role).in_(admin_roles), User.is_active.is_(True)
            ).count(),
            ("logged_in_workweek" if workweek else "logged_in_today"): logged_in_today,
        },
        "tickets": {
            "total": db.query(Ticket).count(),
            "created_by_admins": admin_tickets,
            "created_by_users": user_tickets,
            "assigned": assigned_tickets,
            "unassigned": db.query(Ticket).filter(
                ~Ticket.id.in_(db.query(TicketAssignment.ticket_id))
            ).count(),
        },
        "teams": {
            "total": len(team_rows),
            "members": sum(row[2] for row in team_rows),
            "breakdown": [
                {"team_id": row[0], "team_name": row[1], "members": row[2]}
                for row in team_rows
            ],
        },
        "workflows": {
            "total": db.query(Workflow).count(),
            ("created_in_workweek" if workweek else "created_today"): workflows_today,
            ("executions_in_workweek" if workweek else "executions_today"): executions_today,
        },
        "orchestration": {
            "running": db.query(OrchestrationLog).filter(
                func.lower(OrchestrationLog.status).in_(("running", "active", "pending"))
            ).count(),
            "completed": db.query(OrchestrationLog).filter(
                func.lower(OrchestrationLog.status).in_(("completed", "success"))
            ).count(),
            "failed": db.query(OrchestrationLog).filter(
                func.lower(OrchestrationLog.status).in_(("failed", "error"))
            ).count(),
            ("executions_in_workweek" if workweek else "executions_today"): executions_today,
        },
        "notifications": {
            "admin_total": db.query(AdminNotification).count(),
            "admin_unread": db.query(AdminNotification).filter(
                AdminNotification.is_read.is_(False)
            ).count(),
            "user_total": db.query(Notification).count(),
            "user_unread": db.query(Notification).filter(
                Notification.is_read.is_(False)
            ).count(),
        },
    }


def _style_sheet(sheet):
    for cell in sheet[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="4F46E5")
    for column in sheet.columns:
        width = min(max(len(str(cell.value or "")) for cell in column) + 2, 55)
        sheet.column_dimensions[column[0].column_letter].width = width
    sheet.freeze_panes = "A2"


def build_report_workbook(db, summary):
    workbook = Workbook()
    overview = workbook.active
    overview.title = "Overview"
    overview.append(["Section", "Metric", "Value"])
    for section, values in summary.items():
        if not isinstance(values, dict) or section == "teams":
            continue
        for metric, value in values.items():
            if not isinstance(value, (dict, list)):
                overview.append([section.replace("_", " ").title(), metric.replace("_", " ").title(), value])
    _style_sheet(overview)

    teams = workbook.create_sheet("Teams")
    teams.append(["Team ID", "Team Name", "Member Count"])
    for team in summary["teams"]["breakdown"]:
        teams.append([team["team_id"], team["team_name"], team["members"]])
    _style_sheet(teams)

    admin_notifications = workbook.create_sheet("Admin Notifications")
    admin_notifications.append(["ID", "Title", "Message", "Category", "Type", "Read", "Created At"])
    for item in db.query(AdminNotification).order_by(AdminNotification.created_at.desc()).all():
        admin_notifications.append([
            item.id, item.title, item.message, item.category, item.type,
            "Yes" if item.is_read else "No", item.created_at,
        ])
    _style_sheet(admin_notifications)

    user_notifications = workbook.create_sheet("User Notifications")
    user_notifications.append(["ID", "User ID", "Title", "Message", "Type", "Ticket", "Read", "Created At"])
    for item in db.query(Notification).order_by(Notification.created_at.desc()).all():
        user_notifications.append([
            item.id, item.user_id, item.title, item.message, item.type, item.ticket,
            "Yes" if item.is_read else "No", item.created_at,
        ])
    _style_sheet(user_notifications)

    output = BytesIO()
    workbook.save(output)
    return output.getvalue()


def email_weekly_report(recipient, report_bytes, report_date):
    host = os.getenv("EMAIL_HOST")
    port = int(os.getenv("EMAIL_PORT", "587"))
    username = os.getenv("EMAIL_USERNAME")
    password = os.getenv("EMAIL_PASSWORD")
    if not all((host, username, password)):
        raise RuntimeError("Weekly report SMTP credentials are not configured")

    message = MIMEMultipart()
    message["From"] = username
    message["To"] = recipient
    message["Subject"] = f"Support Hub Monday-Friday Operational Report - {report_date:%Y-%m-%d}"
    message.attach(MIMEText(
        "<p>Please find attached the combined Monday-Friday admin, ticket, team, workflow, "
        "orchestration and notification report.</p>", "html"
    ))
    attachment = MIMEApplication(
        report_bytes,
        _subtype="vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
    attachment.add_header(
        "Content-Disposition", "attachment",
        filename=f"support-hub-report-{report_date:%Y-%m-%d}.xlsx",
    )
    message.attach(attachment)

    smtp_class = smtplib.SMTP_SSL if port == 465 else smtplib.SMTP
    with smtp_class(host, port, timeout=30) as server:
        if port != 465:
            server.starttls()
        server.login(username, password)
        server.send_message(message, from_addr=username, to_addrs=[recipient])


def send_weekly_report_to_super_admins():
    db = SessionLocal()
    try:
        now = datetime.now(REPORT_TIMEZONE)
        summary = collect_operational_summary(db, now, workweek=True)
        report = build_report_workbook(db, summary)
        recipients = db.query(User).filter(
            func.lower(User.role) == "super_admin",
            User.is_active.is_(True),
        ).all()
        if not recipients:
            raise RuntimeError("No active super admin email address was found")
        for recipient in recipients:
            email_weekly_report(recipient.email, report, now.date())
        return [recipient.email for recipient in recipients]
    finally:
        db.close()


async def weekly_report_scheduler():
    global _last_sent_date
    while True:
        now = datetime.now(REPORT_TIMEZONE)
        is_scheduled_minute = (
            now.weekday() == REPORT_WEEKDAY
            and now.hour == REPORT_HOUR
            and now.minute == REPORT_MINUTE
        )
        if is_scheduled_minute and _last_sent_date != now.date():
            try:
                await asyncio.to_thread(send_weekly_report_to_super_admins)
                _last_sent_date = now.date()
            except Exception as exc:
                print(f"Weekly admin report failed: {exc}")
        await asyncio.sleep(30)
