# fastapi_app/routes/workflow.py - COMPLETE UPDATED VERSION

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, Dict, Any, List
from pydantic import BaseModel
from datetime import datetime
import uuid
import os

from fastapi_app.core.database import get_db
from fastapi_app.models.workflow import Workflow
from fastapi_app.models.orchestration import OrchestrationLog, OrchestrationEvent
from fastapi_app.models.workflow_executors import WorkflowEngine
from fastapi_app.models.department import Department
from fastapi_app.models.project import Project
from fastapi_app.models.team import Team
from fastapi_app.models.user import User
from fastapi_app.models.team_member import TeamMember
from fastapi_app.services.daily_admin_report import collect_operational_summary
from fastapi_app.routes.auth import get_current_user
from fastapi_app.core.permissions import get_module_permission

# ============================================================================
# PYDANTIC MODELS
# ============================================================================

class WorkflowCreateRequest(BaseModel):
    name: str
    description: Optional[str] = ""
    trigger_type: str = "manual"
    owner_team: str = "default"
    status: str = "draft"
    nodes: List[Dict[str, Any]] = []
    edges: List[Dict[str, Any]] = []
    config: Dict[str, Any] = {}


class WorkflowUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    trigger_type: Optional[str] = None
    owner_team: Optional[str] = None
    status: Optional[str] = None
    nodes: Optional[List[Dict[str, Any]]] = None
    edges: Optional[List[Dict[str, Any]]] = None
    config: Optional[Dict[str, Any]] = None


class WorkflowRunRequest(BaseModel):
    ticket_data: Optional[Dict[str, Any]] = None
    triggered_by: Optional[int] = None


# ============================================================================
# ROUTER
# ============================================================================

router = APIRouter(prefix="/workflows", tags=["Workflows"])


# ============================================================================
# DYNAMIC FIELDS ENDPOINT
# ============================================================================

@router.get("/dynamic-fields")
def get_dynamic_fields(
    db: Session = Depends(get_db)
):
    """Get all dynamic fields for workflow conditions"""
    
    # Get active departments
    departments = db.query(Department).filter(
        Department.status == "active"
    ).all()
    
    # Get active projects
    projects = db.query(Project).filter(
        Project.status == "Active"
    ).all()
    
    # Get all teams
    teams = db.query(Team).all()
    
    # Get team members (engineers)
    team_members = db.query(
        User, TeamMember
    ).join(
        TeamMember, TeamMember.user_id == User.id
    ).filter(
        User.role == "Engineer"
    ).all()
    
    # Get all engineers
    engineers = db.query(User).filter(User.role == "Engineer").all()
    
    return {
        "departments": [
            {
                "id": d.id,
                "name": d.department_name,
                "priority_levels": {
                    "low": d.low_priority_level,
                    "medium": d.medium_priority_level,
                    "high": d.high_priority_level
                }
            }
            for d in departments
        ],
        "projects": [
            {
                "id": p.id,
                "name": p.name,
            }
            for p in projects
        ],
        "teams": [
            {
                "id": t.id,
                "name": t.team_name,
                "project": t.project,
            }
            for t in teams
        ],
        "engineers": [
            {
                "id": e.id,
                "name": e.full_name,
                "email": e.email,
                "department": e.department,
                "project": e.project,
            }
            for e in engineers
        ],
        "priorities": ["critical", "high", "medium", "low"],
        "statuses": ["open", "in_progress", "resolved", "closed"],
    }


# ============================================================================
# WORKFLOW CRUD OPERATIONS
# ============================================================================

@router.post("/")
def create_workflow(
    request: WorkflowCreateRequest,
    db: Session = Depends(get_db)
):
    """Create a new workflow"""
    try:
        workflow = Workflow(
            name=request.name,
            workflow_code=f"WF-{uuid.uuid4().hex[:8].upper()}",
            description=request.description,
            trigger_type=request.trigger_type,
            owner_team=request.owner_team,
            status=request.status,
            nodes=request.nodes,
            edges=request.edges,
            config=request.config
        )
        db.add(workflow)
        db.commit()
        db.refresh(workflow)
        
        return {
            "message": "Workflow created successfully",
            "data": {
                "id": workflow.id,
                "name": workflow.name,
                "workflow_code": workflow.workflow_code,
                "status": workflow.status,
                "node_count": len(workflow.nodes or [])
            }
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/")
def list_workflows(
    search: Optional[str] = Query(None, description="Search by name"),
    status: Optional[str] = Query(None, description="Filter by status"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db)
):
    """List all workflows with filters"""
    query = db.query(Workflow)
    
    if search:
        query = query.filter(Workflow.name.ilike(f"%{search}%"))
    
    if status:
        query = query.filter(Workflow.status == status)
    
    workflows = query.offset(skip).limit(limit).all()
    
    return [
        {
            "id": w.id,
            "name": w.name,
            "workflow_code": w.workflow_code,
            "description": w.description,
            "trigger_type": w.trigger_type,
            "owner_team": w.owner_team,
            "status": w.status,
            "status_label": w.status.title() if w.status else "Inactive",
            "execution_count": w.execution_count,
            "failed_count": w.failed_count,
            "success_rate": w.success_rate,
            "success_label": f"{w.success_rate or 0}%",
            "last_run": w.last_run,
            "created_at": w.created_at,
            "node_count": len(w.nodes or []),
            "nodes": w.nodes or [],
            "edges": w.edges or [],
            "config": w.config or {}
        }
        for w in workflows
    ]


@router.get("/stats")
def get_workflow_stats(db: Session = Depends(get_db)):
    """Get workflow statistics"""
    workflows = db.query(Workflow).all()
    
    total = len(workflows)
    active = sum(1 for w in workflows if w.status == "active")
    paused = sum(1 for w in workflows if w.status == "paused")
    draft = sum(1 for w in workflows if w.status == "draft")
    archived = sum(1 for w in workflows if w.status == "archived")
    
    success_rates = [w.success_rate for w in workflows if w.success_rate is not None]
    avg_success_rate = sum(success_rates) / len(success_rates) if success_rates else 0
    
    total_executions = sum(w.execution_count for w in workflows)
    
    today = collect_operational_summary(db)["workflows"]

    return {
        "total_workflows": total,
        "active": active,
        "paused": paused,
        "draft": draft,
        "archived": archived,
        "failed": sum(1 for w in workflows if w.failed_count > 0),
        "total_executions": total_executions,
        "average_success_rate": round(avg_success_rate, 1),
        "created_today": today["created_today"],
        "executions_today": today["executions_today"],
    }


# ============================================================================
# WORKFLOW TEMPLATES
# ============================================================================

@router.get("/templates")
def get_workflow_templates(db: Session = Depends(get_db)):
    """Get workflow templates"""
    templates = [
        {
            "id": "ticket-routing",
            "name": "Ticket Routing",
            "description": "Auto-assign tickets based on category",
            "node_count": 4,
            "created_at": datetime.now().isoformat(),
            "nodes": [
                {
                    "id": "node_1",
                    "type": "TRIGGER", 
                    "title": "Ticket Created",
                    "config": {"eventType": "ticket.created", "source": "user"},
                },
                {
                    "id": "node_2",
                    "type": "AI",
                    "title": "AI Classification",
                    "config": {"aiModel": "classification-v3", "inputField": "description", "confidenceThreshold": 85},
                },
                {
                    "id": "node_3",
                    "type": "CONDITION",
                    "title": "Check Priority",
                    "config": {"conditionExpression": "priority == critical"},
                },
                {
                    "id": "node_4",
                    "type": "ACTION",
                    "title": "Assign Ticket",
                    "config": {"actionType": "assign", "target": "{{ai_recommended_agent}}"},
                }
            ],
            "edges": [
                {"source": "node_1", "target": "node_2", "animated": True},
                {"source": "node_2", "target": "node_3", "animated": True},
                {"source": "node_3", "target": "node_4", "animated": True}
            ]
        },
        {
            "id": "approval-flow",
            "name": "Approval Flow",
            "description": "Multi-step approval workflow",
            "node_count": 3,
            "created_at": datetime.now().isoformat(),
            "nodes": [
                {
                    "id": "node_1",
                    "type": "TRIGGER",
                    "title": "Request Submitted",
                    "config": {"eventType": "request.submitted", "source": "user"},
                },
                {
                    "id": "node_2",
                    "type": "CONDITION",
                    "title": "Check Amount",
                    "config": {"conditionExpression": "amount > 1000"},
                },
                {
                    "id": "node_3",
                    "type": "ACTION",
                    "title": "Send Approval Email",
                    "config": {"actionType": "send_email", "target": "manager@company.com", "template": "ticket_assigned"},
                }
            ],
            "edges": [
                {"source": "node_1", "target": "node_2", "animated": True},
                {"source": "node_2", "target": "node_3", "animated": True}
            ]
        },
        {
            "id": "sla-alert",
            "name": "SLA Breach Alert",
            "description": "Alert when SLA is about to breach",
            "node_count": 3,
            "created_at": datetime.now().isoformat(),
            "nodes": [
                {
                    "id": "node_1",
                    "type": "TRIGGER",
                    "title": "Ticket Status Change",
                    "config": {"eventType": "ticket.updated", "source": "system"},
                },
                {
                    "id": "node_2",
                    "type": "CONDITION",
                    "title": "Check SLA",
                    "config": {"conditionExpression": "ai_sla_hours < 4"},
                },
                {
                    "id": "node_3",
                    "type": "ACTION",
                    "title": "Send Alert",
                    "config": {"actionType": "slack_notify", "target": "#alerts", "template": "sla_breach"},
                }
            ],
            "edges": [
                {"source": "node_1", "target": "node_2", "animated": True},
                {"source": "node_2", "target": "node_3", "animated": True}
            ]
        }
    ]
    return templates

# ============================================================================
# WORKFLOW PERMISSIONS
# ============================================================================

@router.get("/permissions")
def get_workflow_permissions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Return Workflow module permissions for the logged-in user.
    """

    try:
        role, module, permission = get_module_permission(
            db,
            current_user,
            "Workflows"
        )

        # Admin / Super Admin
        if role.is_admin:
            return {
                "module_id": module.id,
                "module_name": module.name,
                "is_enabled": True,
                "can_view": True,
                "can_create": True,
                "can_edit": True,
                "can_delete": True,
            }

        return {
            "module_id": module.id,
            "module_name": module.name,
            "is_enabled": bool(permission and permission.is_enabled),
            "can_view": True,
            "can_create": bool(
                permission
                and permission.is_enabled
                and permission.can_create
            ),
            "can_edit": bool(
                permission
                and permission.is_enabled
                and permission.can_edit
            ),
            "can_delete": bool(
                permission
                and permission.is_enabled
                and permission.can_delete
            ),
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to load workflow permissions: {str(e)}"
        )

@router.get("/builder/templates")
def get_builder_templates(db: Session = Depends(get_db)):
    """Alias for /templates - used by frontend builder"""
    return get_workflow_templates(db)


# ============================================================================
# SINGLE WORKFLOW OPERATIONS
# ============================================================================

@router.get("/{workflow_id}")
def get_workflow(workflow_id: int, db: Session = Depends(get_db)):
    """Get workflow by ID"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    return {
        "id": workflow.id,
        "name": workflow.name,
        "workflow_code": workflow.workflow_code,
        "description": workflow.description,
        "trigger_type": workflow.trigger_type,
        "owner_team": workflow.owner_team,
        "status": workflow.status,
        "status_label": workflow.status.title() if workflow.status else "Inactive",
        "execution_count": workflow.execution_count,
        "failed_count": workflow.failed_count,
        "success_rate": workflow.success_rate,
        "success_label": f"{workflow.success_rate or 0}%",
        "last_run": workflow.last_run,
        "created_at": workflow.created_at,
        "updated_at": workflow.updated_at,
        "nodes": workflow.nodes or [],
        "edges": workflow.edges or [],
        "config": workflow.config or {},
        "node_count": len(workflow.nodes or [])
    }


@router.put("/{workflow_id}")
def update_workflow(
    workflow_id: int,
    request: WorkflowUpdateRequest,
    db: Session = Depends(get_db)
):
    """Update workflow"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    try:
        update_data = request.dict(exclude_unset=True)
        updatable_fields = ['name', 'description', 'trigger_type', 'owner_team', 
                           'status', 'nodes', 'edges', 'config']
        
        for key in updatable_fields:
            if key in update_data:
                setattr(workflow, key, update_data[key])
        
        db.commit()
        db.refresh(workflow)
        
        return {
            "message": "Workflow updated successfully",
            "data": {
                "id": workflow.id,
                "name": workflow.name,
                "status": workflow.status,
                "node_count": len(workflow.nodes or [])
            }
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{workflow_id}")
def delete_workflow(workflow_id: int, db: Session = Depends(get_db)):
    """Delete workflow"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    try:
        db.delete(workflow)
        db.commit()
        return {"message": "Workflow deleted successfully"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


# ============================================================================
# WORKFLOW EXECUTION
# ============================================================================

@router.post("/{workflow_id}/run")
def run_workflow(
    workflow_id: int,
    request: Optional[WorkflowRunRequest] = None,
    db: Session = Depends(get_db)
):
    """Execute a workflow"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    # Check if workflow is active
    if workflow.status != "active":
        raise HTTPException(status_code=400, detail=f"Workflow is {workflow.status}, not active")
    
    # Check if workflow has nodes
    if not workflow.nodes or len(workflow.nodes) == 0:
        raise HTTPException(status_code=400, detail="Workflow has no nodes configured")
    
    # Check for required node types
    has_trigger = any(node.get("type") == "TRIGGER" for node in workflow.nodes)
    has_action = any(node.get("type") == "ACTION" for node in workflow.nodes)
    
    if not has_trigger:
        raise HTTPException(status_code=400, detail="Workflow must have at least one TRIGGER node")
    
    if not has_action:
        raise HTTPException(status_code=400, detail="Workflow must have at least one ACTION node")
    
    try:
        engine = WorkflowEngine(db)
        result = engine.execute_workflow(
            workflow={
                "name": workflow.name,
                "nodes": workflow.nodes,
                "edges": workflow.edges
            },
            ticket_data=request.ticket_data if request else None,
            workflow_id=workflow.id
        )
        
        # Update workflow statistics
        workflow.execution_count = (workflow.execution_count or 0) + 1
        workflow.last_run = datetime.utcnow()
        
        if result.get("status") != "completed":
            workflow.failed_count = (workflow.failed_count or 0) + 1
        
        workflow.update_success_rate()
        db.commit()
        db.refresh(workflow)
        
        print(f"\n📊 Updated stats for workflow {workflow.id}:")
        print(f"   Execution count: {workflow.execution_count}")
        print(f"   Success rate: {workflow.success_rate}%")
        
        return {
            "message": f"Workflow execution {result.get('status')}",
            "execution_id": result.get("execution_id"),
            "status": result.get("status"),
            "steps": result.get("steps", 0),
            "error": result.get("error")
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Execution failed: {str(e)}")


@router.post("/{workflow_id}/pause")
def pause_workflow(workflow_id: int, db: Session = Depends(get_db)):
    """Pause workflow"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    workflow.status = "paused"
    db.commit()
    db.refresh(workflow)
    
    return {"message": "Workflow paused successfully", "status": workflow.status}


@router.post("/{workflow_id}/activate")
def activate_workflow(workflow_id: int, db: Session = Depends(get_db)):
    """Activate workflow"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    workflow.status = "active"
    db.commit()
    db.refresh(workflow)
    
    return {"message": "Workflow activated successfully", "status": workflow.status}


@router.get("/{workflow_id}/executions")
def get_workflow_executions(
    workflow_id: int,
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Get executions for a workflow"""
    workflow = db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    if not workflow:
        raise HTTPException(status_code=404, detail="Workflow not found")
    
    executions = db.query(OrchestrationLog).filter(
        OrchestrationLog.workflow_id == workflow_id
    ).order_by(OrchestrationLog.id.desc()).limit(limit).all()
    
    return [
        {
            "id": f"EX-{e.id:04d}",
            "raw_id": e.id,
            "status": e.status or "pending",
            "progress": e.progress or 0,
            "current_step": e.current_step,
            "started_at": e.started_at,
            "completed_at": e.completed_at,
            "error_message": e.error_message,
            "steps": [
                {
                    "title": s.title,
                    "status": s.status,
                    "order": s.order,
                    "duration_label": s.duration_label,
                    "node_type": s.node_type
                }
                for s in sorted(e.steps, key=lambda s: s.order) if e.steps
            ]
        }
        for e in executions
    ]


@router.get("/{workflow_id}/logs")
def get_workflow_logs(
    workflow_id: int,
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Get logs for a workflow (alias to get_workflow_executions)"""
    return get_workflow_executions(workflow_id=workflow_id, limit=limit, db=db)


# ============================================================================
# SAVE WORKFLOW FROM BUILDER
# ============================================================================

@router.post("/save")
def save_workflow_from_builder(
    request: WorkflowCreateRequest,
    db: Session = Depends(get_db)
):
    """Save workflow from builder"""
    try:
        print(f"\n📥 SAVING WORKFLOW: {request.name}")
        print(f"📊 Nodes: {len(request.nodes)}")
        for node in request.nodes:
            print(f"   Node: {node.get('id')} - {node.get('title')} ({node.get('type')})")
        print(f"📊 Edges: {len(request.edges)}")
        for edge in request.edges:
            print(f"   Edge: {edge.get('source')} → {edge.get('target')}")
        
        workflow = Workflow(
            name=request.name,
            workflow_code=f"WF-{uuid.uuid4().hex[:8].upper()}",
            description=request.description,
            trigger_type=request.trigger_type,
            owner_team=request.owner_team,
            status=request.status if hasattr(request, 'status') else "draft",
            nodes=request.nodes,
            edges=request.edges,
            config=request.config
        )
        db.add(workflow)
        db.commit()
        db.refresh(workflow)
        
        print(f"✅ Workflow saved with ID: {workflow.id}")
        print(f"   Nodes: {len(workflow.nodes)}")
        print(f"   Edges: {len(workflow.edges)}")
        
        return {
            "message": "Workflow saved successfully",
            "data": {
                "id": workflow.id,
                "name": workflow.name,
                "workflow_code": workflow.workflow_code,
                "status": workflow.status,
                "node_count": len(workflow.nodes or [])
            }
        }
    except Exception as e:
        db.rollback()
        print(f"❌ Error saving workflow: {str(e)}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=400, detail=str(e))


# ============================================================================
# SEED DEFAULT WORKFLOWS
# ============================================================================

@router.post("/seed")
def seed_default_workflows(db: Session = Depends(get_db)):
    """Add default workflows to the database"""
    
    existing_count = db.query(Workflow).count()
    if existing_count > 0:
        return {
            "message": f"Workflows already exist ({existing_count} workflows found)",
            "workflows_added": 0
        }
    
    default_workflows = [
        Workflow(
            name="Auto-Assign Critical Tickets",
            workflow_code="AUTO_ASSIGN_001",
            description="Automatically assign critical tickets to Security Team",
            trigger_type="event_based",
            owner_team="Engineering",
            status="active",
            success_rate=95.5,
            execution_count=42,
            failed_count=2,
            nodes=[
                {
                    "id": "trigger-1",
                    "type": "TRIGGER",
                    "title": "Ticket Created",
                    "config": {"eventType": "ticket.created", "source": "user"}
                },
                {
                    "id": "ai-1",
                    "type": "AI",
                    "title": "AI Classification",
                    "config": {"aiModel": "classification-v3", "inputField": "description", "confidenceThreshold": 85}
                },
                {
                    "id": "condition-1",
                    "type": "CONDITION",
                    "title": "Check Critical",
                    "config": {"conditionExpression": "priority == critical"}
                },
                {
                    "id": "action-1",
                    "type": "ACTION",
                    "title": "Assign to Security",
                    "config": {"actionType": "assign", "target": "{{ai_recommended_team}}"}
                }
            ],
            edges=[
                {"source": "trigger-1", "target": "ai-1"},
                {"source": "ai-1", "target": "condition-1"},
                {"source": "condition-1", "target": "action-1"}
            ]
        ),
        Workflow(
            name="SLA Breach Alert",
            workflow_code="SLA_ALERT_001",
            description="Send alert when SLA is about to breach",
            trigger_type="event_based",
            owner_team="Operations",
            status="active",
            success_rate=100.0,
            execution_count=38,
            failed_count=0,
            nodes=[
                {
                    "id": "trigger-1",
                    "type": "TRIGGER",
                    "title": "Ticket Status Change",
                    "config": {"eventType": "ticket.updated", "source": "system"}
                },
                {
                    "id": "condition-1",
                    "type": "CONDITION",
                    "title": "Check SLA",
                    "config": {"conditionExpression": "ai_sla_hours < 4"}
                },
                {
                    "id": "action-1",
                    "type": "ACTION",
                    "title": "Send Alert",
                    "config": {"actionType": "slack_notify", "target": "#alerts", "template": "sla_breach"}
                }
            ],
            edges=[
                {"source": "trigger-1", "target": "condition-1"},
                {"source": "condition-1", "target": "action-1"}
            ]
        ),
        Workflow(
            name="Email Notification Workflow",
            workflow_code="EMAIL_NOTIFY_001",
            description="Send email notifications for ticket assignments",
            trigger_type="event_based",
            owner_team="Support",
            status="active",
            success_rate=98.0,
            execution_count=150,
            failed_count=3,
            nodes=[
                {
                    "id": "trigger-1",
                    "type": "TRIGGER",
                    "title": "Ticket Created",
                    "config": {"eventType": "ticket.created", "source": "user"}
                },
                {
                    "id": "action-1",
                    "type": "ACTION",
                    "title": "Send Assignment Email",
                    "config": {"actionType": "send_email", "target": "{{ai_recommended_agent}}", "template": "ticket_assigned"}
                }
            ],
            edges=[
                {"source": "trigger-1", "target": "action-1"}
            ]
        )
    ]
    
    for wf in default_workflows:
        db.add(wf)
    
    db.commit()
    
    return {
        "message": f"Successfully added {len(default_workflows)} default workflows",
        "workflows_added": len(default_workflows)
    }

# Add this to fastapi_app/routes/workflow.py

@router.post("/trigger-ticket")
def trigger_workflow_for_ticket(
    ticket_id: int,
    db: Session = Depends(get_db)
):
    """
    Manually trigger workflow for a ticket
    """
    from fastapi_app.models.ticket import Ticket
    from fastapi_app.models.workflow_executors import WorkflowEngine
    
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    
    # Find active workflows
    active_workflows = db.query(Workflow).filter(
        Workflow.status == "active",
        Workflow.trigger_type == "event_based"
    ).all()
    
    if not active_workflows:
        return {"message": "No active workflows found", "triggered": False}
    
    matching_workflow = None
    for workflow in active_workflows:
        if workflow.nodes:
            for node in workflow.nodes:
                if node.get("type") == "TRIGGER":
                    config = node.get("config", {})
                    event_type = config.get("eventType", "")
                    if event_type in ["ticket.created", "ticket.*", "manual"]:
                        matching_workflow = workflow
                        break
            if matching_workflow:
                break
    
    if not matching_workflow:
        return {"message": "No matching workflow found", "triggered": False}
    
    # Prepare ticket data
    ticket_data = {
        "id": ticket.id,
        "issue_title": ticket.issue_title,
        "description": ticket.description,
        "department": ticket.department,
        "project": ticket.project,
        "priority": ticket.priority,
        "status": ticket.status,
        "user_id": ticket.user_id,
        "created_at": ticket.created_at.isoformat() if ticket.created_at else None,
    }
    
    # Execute workflow
    engine = WorkflowEngine(db)
    result = engine.execute_workflow(
        workflow={
            "name": matching_workflow.name,
            "nodes": matching_workflow.nodes,
            "edges": matching_workflow.edges
        },
        ticket_data=ticket_data,
        workflow_id=matching_workflow.id
    )
    
    return {
        "message": "Workflow triggered successfully",
        "triggered": True,
        "workflow_id": matching_workflow.id,
        "workflow_name": matching_workflow.name,
        "execution_id": result.get("execution_id"),
        "status": result.get("status")
    }
