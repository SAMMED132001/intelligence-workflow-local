# fastapi_app/services/workflow_service.py
from sqlalchemy.orm import Session
from datetime import datetime
from typing import Optional, Dict, Any, List
from fastapi_app.models.workflow import Workflow
from fastapi_app.models.orchestration import OrchestrationLog, OrchestrationEvent
from fastapi_app.models.workflow_executors import WorkflowEngine
import uuid


class WorkflowService:
    """Service layer for workflow operations"""
    
    def __init__(self, db: Session):
        self.db = db
        self.engine = WorkflowEngine(db)
    
    def create_workflow(self, data: Dict[str, Any]) -> Workflow:
        """Create a new workflow"""
        workflow = Workflow(
            name=data["name"],
            workflow_code=data.get("workflow_code", self._generate_code()),
            description=data.get("description", ""),
            trigger_type=data.get("trigger_type", "manual"),
            owner_team=data.get("owner_team", "default"),
            status=data.get("status", "draft"),
            nodes=data.get("nodes", []),
            edges=data.get("edges", []),
            config=data.get("config", {})
        )
        self.db.add(workflow)
        self.db.commit()
        self.db.refresh(workflow)
        return workflow
    
    def get_workflow(self, workflow_id: int) -> Optional[Workflow]:
        """Get workflow by ID"""
        return self.db.query(Workflow).filter(Workflow.id == workflow_id).first()
    
    def list_workflows(
        self,
        search: Optional[str] = None,
        status: Optional[str] = None,
        skip: int = 0,
        limit: int = 100
    ) -> List[Workflow]:
        """List workflows with filters"""
        query = self.db.query(Workflow)
        
        if search:
            query = query.filter(Workflow.name.ilike(f"%{search}%"))
        
        if status:
            query = query.filter(Workflow.status == status)
        
        return query.offset(skip).limit(limit).all()
    
    def update_workflow(self, workflow_id: int, data: Dict[str, Any]) -> Workflow:
        """Update workflow"""
        workflow = self.get_workflow(workflow_id)
        if not workflow:
            raise ValueError("Workflow not found")
        
        updatable_fields = ['name', 'description', 'trigger_type', 'owner_team', 
                           'status', 'nodes', 'edges', 'config']
        for key in updatable_fields:
            if key in data:
                setattr(workflow, key, data[key])
        
        self.db.commit()
        self.db.refresh(workflow)
        return workflow
    
    def delete_workflow(self, workflow_id: int) -> bool:
        """Delete workflow"""
        workflow = self.get_workflow(workflow_id)
        if not workflow:
            return False
        
        self.db.delete(workflow)
        self.db.commit()
        return True
    
    def execute_workflow(
        self,
        workflow_id: int,
        ticket_data: Dict[str, Any] = None,
        triggered_by: int = None
    ) -> Dict[str, Any]:
        """Execute a workflow"""
        workflow = self.get_workflow(workflow_id)
        if not workflow:
            raise ValueError("Workflow not found")
        
        if not workflow.nodes or len(workflow.nodes) == 0:
            raise ValueError("Workflow has no nodes configured")
        
        has_trigger = any(node.get("type") == "TRIGGER" for node in workflow.nodes)
        if not has_trigger:
            raise ValueError("Workflow must have at least one TRIGGER node")
        
        has_action = any(node.get("type") == "ACTION" for node in workflow.nodes)
        if not has_action:
            raise ValueError("Workflow must have at least one ACTION node")
        
        result = self.engine.execute_workflow(
            workflow={
                "name": workflow.name,
                "nodes": workflow.nodes,
                "edges": workflow.edges
            },
            ticket_data=ticket_data,
            workflow_id=workflow.id
        )
        
        workflow.execution_count = (workflow.execution_count or 0) + 1
        workflow.last_run = datetime.utcnow()
        
        if result.get("status") == "completed":
            workflow.failed_count = workflow.failed_count or 0
        else:
            workflow.failed_count = (workflow.failed_count or 0) + 1
        
        workflow.update_success_rate()
        self.db.commit()
        
        return result
    
    def get_execution(self, execution_id: int) -> Optional[OrchestrationLog]:
        """Get execution details"""
        return self.db.query(OrchestrationLog).filter(
            OrchestrationLog.id == execution_id
        ).first()
    
    def list_executions(
        self,
        status: Optional[str] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[OrchestrationLog]:
        """List executions with filters"""
        query = self.db.query(OrchestrationLog)
        
        if status:
            query = query.filter(OrchestrationLog.status == status)
        
        return query.order_by(OrchestrationLog.id.desc()).offset(offset).limit(limit).all()
    
    def get_execution_events(self, execution_id: int) -> List[OrchestrationEvent]:
        """Get events for an execution"""
        return self.db.query(OrchestrationEvent).filter(
            OrchestrationEvent.execution_id == execution_id
        ).order_by(OrchestrationEvent.id.asc()).all()
    
    def get_execution_stats(self) -> Dict[str, Any]:
        """Get execution statistics"""
        running = self.db.query(OrchestrationLog).filter(OrchestrationLog.status == "running").count()
        completed = self.db.query(OrchestrationLog).filter(OrchestrationLog.status == "completed").count()
        failed = self.db.query(OrchestrationLog).filter(OrchestrationLog.status == "failed").count()
        paused = self.db.query(OrchestrationLog).filter(OrchestrationLog.status == "paused").count()
        
        completed_logs = self.db.query(OrchestrationLog).filter(
            OrchestrationLog.status == "completed",
            OrchestrationLog.completed_at.isnot(None)
        ).all()
        
        if completed_logs:
            total_seconds = sum(
                (l.completed_at - l.started_at).total_seconds()
                for l in completed_logs
                if l.started_at and l.completed_at
            )
            avg_seconds = total_seconds / len(completed_logs) if completed_logs else 0
            avg_duration = f"{avg_seconds / 60:.1f}m" if avg_seconds >= 60 else f"{int(avg_seconds)}s"
        else:
            avg_duration = "0m"
        
        return {
            "running": running,
            "completed": completed,
            "failed": failed,
            "paused": paused,
            "total": running + completed + failed + paused,
            "avg_duration": avg_duration
        }
    
    def pause_execution(self, execution_id: int) -> OrchestrationLog:
        """Pause an execution"""
        execution = self.get_execution(execution_id)
        if not execution:
            raise ValueError("Execution not found")
        
        if execution.status != "running":
            raise ValueError("Only running executions can be paused")
        
        execution.status = "paused"
        
        event = OrchestrationEvent(
            execution_id=execution.id,
            level="WARN",
            message=f"Execution paused"
        )
        self.db.add(event)
        self.db.commit()
        self.db.refresh(execution)
        
        return execution
    
    def resume_execution(self, execution_id: int) -> OrchestrationLog:
        """Resume an execution"""
        execution = self.get_execution(execution_id)
        if not execution:
            raise ValueError("Execution not found")
        
        if execution.status != "paused":
            raise ValueError("Only paused executions can be resumed")
        
        execution.status = "running"
        
        event = OrchestrationEvent(
            execution_id=execution.id,
            level="INFO",
            message=f"Execution resumed"
        )
        self.db.add(event)
        self.db.commit()
        self.db.refresh(execution)
        
        return execution
    
    def _generate_code(self) -> str:
        """Generate unique workflow code"""
        return f"WF-{uuid.uuid4().hex[:8].upper()}"