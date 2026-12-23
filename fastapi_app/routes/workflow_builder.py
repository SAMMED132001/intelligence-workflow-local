# fastapi_app/routes/workflow_builder.py - NEW FILE

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from pydantic import BaseModel
import uuid

from fastapi_app.core.database import get_db
from fastapi_app.models.workflow import Workflow

router = APIRouter(prefix="/builder", tags=["Workflow Builder"])

class WorkflowCreateRequest(BaseModel):
    name: str
    description: str = ""
    trigger_type: str = "manual"
    owner_team: str = "default"
    status: str = "draft"
    nodes: List[Dict[str, Any]] = []
    edges: List[Dict[str, Any]] = []
    config: Dict[str, Any] = {}

@router.get("/templates")
def get_templates():
    """Get workflow templates"""
    return [
        {
            "id": "ticket-routing",
            "name": "Ticket Routing",
            "description": "Auto-assign tickets based on category",
            # ... template data
        }
    ]

@router.post("/save")
def save_workflow(
    request: WorkflowCreateRequest,
    db: Session = Depends(get_db)
):
    """Save workflow from builder"""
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
        raise HTTPException(status_code=400, detail=str(e))