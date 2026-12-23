# fastapi_app/routes/orchestration.py - FIXED

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from datetime import datetime, timedelta
from pydantic import BaseModel
import os

from fastapi_app.core.database import get_db
from fastapi_app.models.orchestration import OrchestrationLog, OrchestrationStep, OrchestrationEvent
from fastapi_app.models.workflow import Workflow
from fastapi_app.models.user import User

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
router = APIRouter(prefix="/orchestration", tags=["Orchestration"])

# ============================================================================
# PYDANTIC MODELS
# ============================================================================

class ExecutionResponse(BaseModel):
    id: str
    raw_id: int
    workflow_id: Optional[int] = None
    workflow_name: Optional[str] = None
    ticket_id: Optional[int] = None
    triggered_by_id: Optional[int] = None
    triggered_by: Optional[str] = None
    avatarUrl: Optional[str] = None
    status: str
    priority: str
    progress: int
    current_step: Optional[str] = None
    started_at: datetime
    completed_at: Optional[datetime] = None
    duration_seconds: Optional[int] = None
    error_message: Optional[str] = None
    steps: List[dict] = []
# ============================================================================
# ENDPOINTS
# ============================================================================

@router.get("/executions")
def get_executions(
    request: Request,
    status: Optional[str] = Query(None, description="Filter by status"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Get all orchestration executions"""
    BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
    query = db.query(OrchestrationLog)
    
    if status:
        query = query.filter(OrchestrationLog.status == status)
    
    executions = query.order_by(
        OrchestrationLog.id.desc()
    ).offset(offset).limit(limit).all()
    
    result = []
    for e in executions:
        triggered_user = None
        if e.triggered_by_id:
            triggered_user = db.query(User).filter(
                User.id == e.triggered_by_id
            ).first()
        
        # Calculate duration instead of using missing attribute
        duration_seconds = None
        if e.started_at and e.completed_at:
            duration_seconds = round((e.completed_at - e.started_at).total_seconds(), 1)
        
        # Get steps for this execution
        steps = []
        if e.steps:
            for step in sorted(e.steps, key=lambda s: s.order):
                steps.append({
                    "title": step.title,
                    "status": step.status,
                    "order": step.order,
                    "node_type": step.node_type,
                    "duration_label": step.duration_label,
                    "started_at": step.started_at,
                    "completed_at": step.completed_at,
                })
        
        triggered_by_name = None
        triggered_by_avatar = None
        if triggered_user:
            triggered_by_name = (
                getattr(triggered_user, "full_name", None)
                or getattr(triggered_user, "name", None)
                or getattr(triggered_user, "email", None)
            )
            pic = getattr(triggered_user, "profile_picture", None)
            triggered_by_avatar = f"{BACKEND_URL}/profilepic_uploads/{pic}" if pic else None
        elif e.triggered_by_system:
         triggered_by_name = e.triggered_by_system
        
        result.append({
            "id": f"EX-{e.id:04d}",
            "raw_id": e.id,
            "workflow_id": e.workflow_id,
            "workflow_name": e.workflow_name,
            "ticket_id": e.ticket_id,
            "triggered_by_id": e.triggered_by_id,
            "triggered_by": triggered_by_name,
            "avatarUrl": triggered_by_avatar,
            "status": e.status or "pending",
            "priority": e.priority or "MEDIUM",
            "progress": e.progress or 0,
            "current_step": e.current_step,
            "started_at": e.started_at,
            "completed_at": e.completed_at,
            "duration_seconds": duration_seconds,
            "elapsed": f"{duration_seconds}s" if duration_seconds is not None else "0s",
            "error_message": e.error_message,
            "steps": steps,
        })
    
    return result
@router.get("/stats")
def get_orchestration_stats(db: Session = Depends(get_db)):
    """Get orchestration statistics"""

    total = db.query(OrchestrationLog).count()

    running = db.query(OrchestrationLog).filter(
        OrchestrationLog.status == "running"
    ).count()

    completed = db.query(OrchestrationLog).filter(
        OrchestrationLog.status == "completed"
    ).count()

    failed = db.query(OrchestrationLog).filter(
        OrchestrationLog.status == "failed"
    ).count()

    paused = db.query(OrchestrationLog).filter(
        OrchestrationLog.status == "paused"
    ).count()

    # Calculate average duration
    completed_logs = db.query(OrchestrationLog).filter(
        OrchestrationLog.status == "completed",
        OrchestrationLog.completed_at.isnot(None)
    ).all()

    avg_duration_seconds = 0

    if completed_logs:
        total_seconds = 0
        count = 0

        for log in completed_logs:
            if log.started_at and log.completed_at:
                total_seconds += (
                    log.completed_at - log.started_at
                ).total_seconds()
                count += 1

        if count > 0:
            avg_duration_seconds = total_seconds / count

    # Format average duration
    if avg_duration_seconds >= 60:
        avg_duration = f"{avg_duration_seconds / 60:.1f}m"
    else:
        avg_duration = f"{int(avg_duration_seconds)}s"

    # Executions grouped by workflow
    workflow_stats = db.query(
        OrchestrationLog.workflow_name,
        func.count(OrchestrationLog.id).label("count")
    ).group_by(
        OrchestrationLog.workflow_name
    ).all()

    # Last 24 hours
    last_24h = datetime.utcnow() - timedelta(hours=24)

    executions_24h = db.query(
        OrchestrationLog
    ).filter(
        OrchestrationLog.started_at >= last_24h
    ).count()

    return {
        "total": total,
        "running": running,
        "completed": completed,
        "failed": failed,
        "paused": paused,
        "avg_duration": avg_duration,
        "avg_duration_seconds": round(avg_duration_seconds, 1),
        "executions_24h": executions_24h,
        "by_workflow": [
            {
                "name": w[0] or "Unknown",
                "count": w[1]
            }
            for w in workflow_stats
        ]
    }
@router.get("/events")
def get_orchestration_events(
    execution_id: Optional[int] = Query(
        None,
        description="Filter by execution ID"
    ),
    level: Optional[str] = Query(
        None,
        description="Filter by level (INFO, WARN, ERROR)"
    ),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db)
):
    """Get orchestration events"""

    query = db.query(OrchestrationEvent)

    if execution_id:
        query = query.filter(
            OrchestrationEvent.execution_id == execution_id
        )

    if level:
        query = query.filter(
            OrchestrationEvent.level == level
        )

    events = query.order_by(
        OrchestrationEvent.id.desc()
    ).limit(limit).all()

    return [
        {
            "id": e.id,
            "execution_id": e.execution_id,
            "level": e.level,
            "message": e.message,
            "created_at": e.created_at,
            "execution": (
                f"EX-{int(e.execution_id):04d}"
                if e.execution_id
                else None
            )
        }
        for e in events
    ]

@router.get("/executions/{execution_id}")
def get_execution_detail(
    execution_id: int,
    request: Request,
    db: Session = Depends(get_db)
):
    """Get detailed execution information"""
    BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
    execution = db.query(OrchestrationLog).filter(
        OrchestrationLog.id == execution_id
    ).first()
    
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    
    triggered_user = None
    if execution.triggered_by_id:
        triggered_user = db.query(User).filter(
            User.id == execution.triggered_by_id
        ).first()

    triggered_by_name = None
    triggered_by_avatar = None
    if triggered_user:
        triggered_by_name = (
            getattr(triggered_user, "full_name", None)
            or getattr(triggered_user, "name", None)
            or getattr(triggered_user, "email", None)
        )
        pic = getattr(triggered_user, "profile_picture", None)
        triggered_by_avatar = f"{BACKEND_URL}/profilepic_uploads/{pic}" if pic else None
    

    # ✅ FIXED: Calculate duration
    duration_seconds = None
    if execution.started_at and execution.completed_at:
        duration_seconds = int((execution.completed_at - execution.started_at).total_seconds())
    
    # Get steps
    steps = []
    if execution.steps:
        for step in sorted(execution.steps, key=lambda s: s.order):
            steps.append({
                "id": step.id,
                "title": step.title,
                "status": step.status,
                "order": step.order,
                "node_type": step.node_type,
                "duration_label": step.duration_label,
                "result": step.result,
                "started_at": step.started_at,
                "completed_at": step.completed_at,
            })
    
    # Get events
    events = db.query(OrchestrationEvent).filter(
        OrchestrationEvent.execution_id == execution_id
    ).order_by(OrchestrationEvent.id.asc()).all()
    
    return {
        "id": f"EX-{execution.id:04d}",
        "raw_id": execution.id,
        "workflow_id": execution.workflow_id,
        "workflow_name": execution.workflow_name,
        "ticket_id": execution.ticket_id,
        "triggered_by_id": execution.triggered_by_id,
        "triggered_by": triggered_by_name,
        "avatarUrl": triggered_by_avatar,
        "status": execution.status or "pending",
        "priority": execution.priority or "MEDIUM",
        "progress": execution.progress or 0,
        "current_step": execution.current_step,
        "started_at": execution.started_at,
        "completed_at": execution.completed_at,
        "duration_seconds": duration_seconds,
        "elapsed": f"{duration_seconds}s" if duration_seconds is not None else "0s",
        "error_message": execution.error_message,
        "steps": steps,
        "events": [
            {
                "id": e.id,
                "level": e.level,
                "message": e.message,
                "created_at": e.created_at,
            }
            for e in events
        ]
    }


@router.post("/executions/{execution_id}/retry")
def retry_execution(
    execution_id: int,
    db: Session = Depends(get_db)
):
    """Retry a failed execution"""
    execution = db.query(OrchestrationLog).filter(
        OrchestrationLog.id == execution_id
    ).first()
    
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    
    if execution.status != "failed":
        raise HTTPException(status_code=400, detail="Only failed executions can be retried")
    
    # Reset execution
    execution.status = "running"
    execution.progress = 0
    execution.error_message = None
    execution.completed_at = None
    execution.retries = (execution.retries or 0) + 1
    
    db.commit()
    db.refresh(execution)
    
    return {
        "message": "Execution retry started",
        "execution_id": execution.id,
        "status": execution.status
    }


@router.delete("/executions/{execution_id}")
def delete_execution(
    execution_id: int,
    db: Session = Depends(get_db)
):
    """Delete an execution"""
    execution = db.query(OrchestrationLog).filter(
        OrchestrationLog.id == execution_id
    ).first()
    
    if not execution:
        raise HTTPException(status_code=404, detail="Execution not found")
    
    # Delete child records first
    db.query(OrchestrationStep).filter(
        OrchestrationStep.execution_id == execution_id
    ).delete()
    
    db.query(OrchestrationEvent).filter(
        OrchestrationEvent.execution_id == execution_id
    ).delete()
    
    db.delete(execution)
    db.commit()
    
    return {"message": "Execution deleted successfully"}


@router.get("/executions/status/{status}")
def get_executions_by_status(
    status: str,
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Get executions by status"""
    valid_statuses = ["pending", "running", "completed", "failed", "paused"]
    if status.lower() not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    executions = db.query(OrchestrationLog).filter(
        OrchestrationLog.status == status.lower()
    ).order_by(OrchestrationLog.id.desc()).limit(limit).all()
    
    return [
        {
            "id": f"EX-{e.id:04d}",
            "raw_id": e.id,
            "workflow_name": e.workflow_name,
            "ticket_id": e.ticket_id,
            "status": e.status,
            "progress": e.progress,
            "started_at": e.started_at,
        }
        for e in executions
    ]