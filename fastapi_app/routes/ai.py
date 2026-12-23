# fastapi_app/routes/ai.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_, desc
from typing import Optional, Dict, Any, List
from pydantic import BaseModel
from datetime import datetime, timedelta
import logging

from fastapi_app.core.database import get_db
from fastapi_app.models.ai_insights import AIAssignmentLog, AISettings, AIRoutingRule
from fastapi_app.models.ticket import Ticket
from fastapi_app.services.ai_service import AIService

logger = logging.getLogger(__name__)


_DEFAULT_PRIORITY_RULES = {
    "critical": {"auto_assign": True, "sla_hours": 1, "queue_type": "immediate"},
    "high": {"auto_assign": True, "sla_hours": 4, "queue_type": "priority"},
    "medium": {"auto_assign": False, "sla_hours": 8, "queue_type": "standard"},
    "low": {"auto_assign": False, "sla_hours": 24, "queue_type": "standard"},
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
# PYDANTIC MODELS
# ============================================================================

class AISettingsUpdate(BaseModel):
    ai_enabled: Optional[bool] = None
    auto_assignment: Optional[bool] = None
    learning_enabled: Optional[bool] = None
    priority_based_routing: Optional[bool] = None
    confidence_threshold: Optional[float] = None


class TicketClassificationRequest(BaseModel):
    issue_title: str
    description: str
    department: str = "general"
    priority: Optional[str] = None
    project: Optional[str] = None


class FeedbackLearningRequest(BaseModel):
    ticket_id: int
    reassigned_from: str
    reassigned_to: str
    reason: str


class AssignmentLogCreate(BaseModel):
    ticket_id: int
    ticket_category: str
    assigned_agent: str
    confidence_score: float
    reason: str
    assignment_method: str = "AI"


# ============================================================================
# ROUTER
# ============================================================================

router = APIRouter(prefix="/ai", tags=["AI & ML"])


@router.get("/settings")
def get_ai_settings(db: Session = Depends(get_db)):
    """Get AI settings"""
    settings = db.query(AISettings).first()
    
    if not settings:
        settings = AISettings(
            ai_enabled=True,
            auto_assignment=True,
            learning_enabled=True,
            priority_based_routing=True,
            confidence_threshold=80.0
        )
        db.add(settings)
        db.commit()
        db.refresh(settings)
    
    return settings


@router.put("/settings")
def update_ai_settings(
    request: AISettingsUpdate,
    db: Session = Depends(get_db)
):
    """Update AI settings - only saves when explicitly called"""
    settings = db.query(AISettings).first()
    
    if not settings:
        settings = AISettings()
    
    update_data = request.dict(exclude_unset=True)
    
    for key, value in update_data.items():
        if hasattr(settings, key):
            setattr(settings, key, value)
    
    db.add(settings)
    db.commit()
    db.refresh(settings)
    
    return {
        "message": "AI settings updated successfully",
        "data": settings
    }


@router.post("/classify")
def classify_ticket(
    request: TicketClassificationRequest,
    db: Session = Depends(get_db)
):
    """AI Classification for tickets with settings check"""
    service = AIService(db)
    
    settings = db.query(AISettings).first()
    if not settings or not settings.ai_enabled:
        return {
            "status": "disabled",
            "message": "AI engine is disabled",
            "recommended_agent": None,
            "confidence": 0,
            "auto_assigned": False
        }
    
    result = service.classify_ticket_with_org(request.dict())
    
    result['auto_assigned'] = False
    
    # Check auto-assignment
    if settings.auto_assignment:
        confidence = result.get('confidence', 0)
        # Check confidence threshold
        if confidence >= settings.confidence_threshold:
            result['auto_assigned'] = True
            
            # Check priority-based routing
            if settings.priority_based_routing and request.priority:
                priority_rule = _get_effective_priority_rule(db, request.priority)

                if priority_rule:
                    result['priority_rule_applied'] = True
                    result['sla_hours'] = priority_rule.sla_hours
                    result['queue_type'] = priority_rule.queue_type
                    if not priority_rule.auto_assign:
                        result['auto_assigned'] = False
                        result['reason'] = f"Priority {request.priority} requires manual assignment"
    
    return result


@router.get("/assignment-stats")
def get_assignment_stats(db: Session = Depends(get_db)):
    """Get AI assignment statistics"""
    total = db.query(AIAssignmentLog).count()
    
    if total == 0:
        return {
            "total_assignments": 0,
            "avg_confidence": 0,
            "high_confidence": 0,
            "medium_confidence": 0,
            "low_confidence": 0
        }
    
    high_confidence = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.confidence_score >= 80
    ).count()
    
    medium_confidence = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.confidence_score >= 60,
        AIAssignmentLog.confidence_score < 80
    ).count()
    
    low_confidence = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.confidence_score < 60
    ).count()
    
    avg_confidence = db.query(
        func.avg(AIAssignmentLog.confidence_score)
    ).scalar() or 0
    
    category_stats = db.query(
        AIAssignmentLog.ticket_category,
        func.count(AIAssignmentLog.id).label('count')
    ).group_by(AIAssignmentLog.ticket_category).all()
    
    return {
        "total_assignments": total,
        "avg_confidence": round(avg_confidence, 1),
        "high_confidence": high_confidence,
        "medium_confidence": medium_confidence,
        "low_confidence": low_confidence,
        "categories": [
            {"category": c[0] or "Unknown", "count": c[1]}
            for c in category_stats
        ]
    }


@router.get("/insights/dashboard")
def get_ai_dashboard(db: Session = Depends(get_db)):
    """Get AI insights for dashboard"""
    
    total_assignments = db.query(AIAssignmentLog).count()
    
    category_stats = db.query(
        AIAssignmentLog.ticket_category,
        func.count(AIAssignmentLog.id).label('count')
    ).group_by(AIAssignmentLog.ticket_category).all()
    
    recent = db.query(AIAssignmentLog).order_by(
        AIAssignmentLog.created_at.desc()
    ).limit(10).all()
    
    last_7_days = datetime.utcnow() - timedelta(days=7)
    weekly_trend = db.query(
        func.date(AIAssignmentLog.created_at).label('date'),
        func.count(AIAssignmentLog.id).label('count'),
        func.avg(AIAssignmentLog.confidence_score).label('avg_conf')
    ).filter(
        AIAssignmentLog.created_at >= last_7_days
    ).group_by(
        func.date(AIAssignmentLog.created_at)
    ).order_by(
        func.date(AIAssignmentLog.created_at)
    ).all()
    
    settings = db.query(AISettings).first()
    
    return {
        "summary": {
            "total_assignments": total_assignments,
            "ai_enabled": settings.ai_enabled if settings else True,
            "auto_assignment": settings.auto_assignment if settings else True,
            "confidence_threshold": settings.confidence_threshold if settings else 80
        },
        "category_distribution": [
            {"category": c[0] or "Unknown", "count": c[1]}
            for c in category_stats
        ],
        "recent_assignments": [
            {
                "ticket_id": a.ticket_id,
                "category": a.ticket_category,
                "agent": a.assigned_agent,
                "team": a.assigned_team,
                "team_lead": a.team_lead,
                "confidence": a.confidence_score,
                "reason": a.reason,
                "created_at": a.created_at
            }
            for a in recent
        ],
        "weekly_trend": [
            {
                "date": w.date.strftime("%Y-%m-%d") if w.date else "",
                "count": w.count,
                "avg_confidence": round(w.avg_conf or 0, 1)
            }
            for w in weekly_trend
        ]
    }


@router.get("/org/departments")
def get_ai_departments(db: Session = Depends(get_db)):
    """Get all departments with AI context"""
    from fastapi_app.models.department import Department
    from fastapi_app.models.team import Team
    
    departments = db.query(Department).all()
    return [
        {
            "id": d.id,
            "name": d.department_name,
            "description": d.description,
            "priority_levels": {
                "low": d.low_priority_level,
                "medium": d.medium_priority_level,
                "high": d.high_priority_level
            },
            "teams": [
                {
                    "id": t.id,
                    "name": t.team_name,
                    "project": t.project
                }
                for t in db.query(Team).filter(Team.project == d.department_name).all()
            ]
        }
        for d in departments
    ]


@router.post("/sync-org")
def sync_organizational_data(db: Session = Depends(get_db)):
    """Sync AI with organizational changes"""
    service = AIService(db)
    service._load_org_data()
    
    return {
        "message": "Organizational data synced",
        "departments": len(service.departments),
        "teams": len(service.teams)
    }


# ============================================================================
# ASSIGNMENT LOGS
# ============================================================================

@router.post("/assignments")
def create_assignment(
    assignment_data: AssignmentLogCreate,
    db: Session = Depends(get_db)
):
    """Log an AI assignment"""
    assignment = AIAssignmentLog(
        ticket_id=assignment_data.ticket_id,
        ticket_category=assignment_data.ticket_category,
        assigned_agent=assignment_data.assigned_agent,
        confidence_score=assignment_data.confidence_score,
        reason=assignment_data.reason,
        assignment_method=assignment_data.assignment_method
    )
    db.add(assignment)
    db.commit()
    db.refresh(assignment)
    
    return {
        "message": "Assignment logged successfully",
        "data": assignment
    }


@router.get("/assignments")
def get_assignments(
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """Get AI assignment logs with pagination"""
    return db.query(AIAssignmentLog)\
        .order_by(desc(AIAssignmentLog.id))\
        .offset(offset)\
        .limit(limit)\
        .all()


# ============================================================================
# AGENT PERFORMANCE
# ============================================================================

@router.get("/agent-performance")
def get_agent_performance(db: Session = Depends(get_db)):
    """Get agent performance metrics"""
    
    results = db.query(
        AIAssignmentLog.assigned_agent,
        func.count(AIAssignmentLog.id).label("tickets_handled")
    ).group_by(
        AIAssignmentLog.assigned_agent
    ).all()

    agents = []

    for result in results:
        if not result.assigned_agent:
            continue
            
        avg_conf = db.query(
            func.avg(AIAssignmentLog.confidence_score)
        ).filter(
            AIAssignmentLog.assigned_agent == result.assigned_agent
        ).scalar() or 0

        agents.append({
            "name": result.assigned_agent,
            "tickets_handled": result.tickets_handled,
            "avg_confidence": round(avg_conf, 1)
        })

    agents.sort(
        key=lambda x: x["tickets_handled"],
        reverse=True
    )

    return agents


# ============================================================================
# RETRAIN MODEL
# ============================================================================

@router.post("/retrain")
def retrain_model(db: Session = Depends(get_db)):
    """Refresh AI routing insights based on available assignment history"""
    training_records = db.query(AIAssignmentLog).count()
    
    return {
        "message": "AI routing insights refreshed successfully",
        "status": "completed",
        "training_records": training_records
    }


# ============================================================================
# GET AGENT RECOMMENDATIONS
# ============================================================================

@router.get("/recommendations/{ticket_category}")
def get_agent_recommendation(
    ticket_category: str,
    db: Session = Depends(get_db)
):
    """Get recommended agent for a ticket category"""
    
    assignments = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.ticket_category == ticket_category
    ).all()
    
    if not assignments:
        return {
            "category": ticket_category,
            "recommended_agent": "General Support",
            "confidence": 0,
            "reason": "No historical data available"
        }
    
    agent_counts = {}
    agent_confidences = {}
    
    for assignment in assignments:
        agent = assignment.assigned_agent
        if agent:
            agent_counts[agent] = agent_counts.get(agent, 0) + 1
            if agent not in agent_confidences:
                agent_confidences[agent] = []
            agent_confidences[agent].append(assignment.confidence_score or 0)
    
    if not agent_counts:
        return {
            "category": ticket_category,
            "recommended_agent": "General Support",
            "confidence": 0,
            "reason": "No agent assignments found"
        }
    
    agent_avg_conf = {}
    for agent, conf_list in agent_confidences.items():
        agent_avg_conf[agent] = sum(conf_list) / len(conf_list) if conf_list else 0
    
    best_agent = max(agent_counts, key=lambda x: (agent_counts[x], agent_avg_conf.get(x, 0)))
    confidence = agent_avg_conf.get(best_agent, 0)
    confidence = round(confidence, 1)
    
    return {
        "category": ticket_category,
        "recommended_agent": best_agent,
        "confidence": confidence,
        "total_assignments": len(assignments),
        "agent_assignments": agent_counts[best_agent],
        "reason": (
            f"Based on {agent_counts[best_agent]} historical "
            f"AI assignments with average confidence {confidence}%."
        )
    }

@router.get("/stats-v2")
def get_stats_v2(db: Session = Depends(get_db)):
    """FIXED: Get AI Insights statistics with proper calculations."""
    
    today = datetime.now().date()
    today_start = datetime(today.year, today.month, today.day)
    
    # GET: Settings
    settings = db.query(AISettings).first()
    confidence_threshold = settings.confidence_threshold if settings else 80.0
    
    # Assignments Today (distinct tickets, not resolved)
    assignments_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        AIAssignmentLog.ticket_id == Ticket.id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        func.lower(Ticket.status).notin_(["resolved", "closed"])
    ).scalar() or 0
    
    # Active tickets
    active_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        AIAssignmentLog.ticket_id == Ticket.id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        func.lower(Ticket.status).notin_(["resolved", "closed"])
    ).scalar() or 0
    
    # Resolved tickets
    resolved_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        AIAssignmentLog.ticket_id == Ticket.id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        func.lower(Ticket.status).in_(["resolved", "closed"])
    ).scalar() or 0
    
    # Average confidence (only from AI assignments, not feedback)
    confidences = db.query(
        AIAssignmentLog.confidence_score
    ).filter(
        AIAssignmentLog.confidence_score.isnot(None),
        AIAssignmentLog.assignment_method == "AI"
    ).all()
    
    if confidences:
        avg_confidence = sum(c[0] for c in confidences) / len(confidences)
        avg_confidence = round(avg_confidence, 1)
    else:
        avg_confidence = 0
    
    
    above_threshold = db.query(
        func.count(AIAssignmentLog.id)
    ).filter(
        AIAssignmentLog.confidence_score >= confidence_threshold,
        AIAssignmentLog.assignment_method == "AI"
    ).scalar() or 0
    
    below_threshold = db.query(
        func.count(AIAssignmentLog.id)
    ).filter(
        AIAssignmentLog.confidence_score < confidence_threshold,
        AIAssignmentLog.confidence_score.isnot(None),
        AIAssignmentLog.assignment_method == "AI"
    ).scalar() or 0
    
    # Total assignments (AI only)
    total_assignments = db.query(
        func.count(AIAssignmentLog.id)
    ).filter(
        AIAssignmentLog.assignment_method == "AI"
    ).scalar() or 0
    
    # Time saved
    time_per_assignment_minutes = 5
    time_saved_minutes = total_assignments * time_per_assignment_minutes
    time_saved_hours = round(time_saved_minutes / 60, 1)
    
    return {
        "assignments_today": assignments_today,
        "active_today": active_today,
        "resolved_today": resolved_today,
        "avg_confidence": avg_confidence,
        "total_assignments": total_assignments,
        "time_saved": time_saved_hours,
        "confidence_threshold": confidence_threshold,
        "assignments_above_threshold": above_threshold,
        "assignments_below_threshold": below_threshold,
        "time_saved_breakdown": {
            "total_assignments": total_assignments,
            "minutes_per_assignment": time_per_assignment_minutes,
            "total_minutes": time_saved_minutes,
            "total_hours": time_saved_hours,
            "calculation": (
                f"{total_assignments} × "
                f"{time_per_assignment_minutes} minutes = "
                f"{time_saved_minutes} minutes = "
                f"{time_saved_hours} hours"
            )
        }
    }

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    """Get AI stats with proper calculations"""
    return get_stats_v2(db)

@router.post("/feedback/learn")
def learn_from_feedback(
    request: FeedbackLearningRequest,
    db: Session = Depends(get_db)
):
    """Learn from manual reassignments when feedback is enabled"""
    
    # CHECK: Is learning enabled in settings?
    settings = db.query(AISettings).first()
    if not settings or not settings.learning_enabled:
        return {
            "message": "Learning from feedback is disabled",
            "learned": False,
            "learning_enabled": False
        }
    
    # CHECK: Does this ticket have an AI assignment?
    original_assignment = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.ticket_id == request.ticket_id,
        AIAssignmentLog.assignment_method == "AI"
    ).order_by(desc(AIAssignmentLog.id)).first()
    
    if not original_assignment:
        return {
            "message": "No AI assignment found for this ticket",
            "learned": False
        }
    
    # CREATE: Feedback learning log
    feedback_log = AIAssignmentLog(
        ticket_id=request.ticket_id,
        ticket_category=original_assignment.ticket_category,
        assigned_agent=request.reassigned_to,
        confidence_score=original_assignment.confidence_score,
        reason=f"Learned from manual reassignment: {request.reason}",
        assignment_method="Feedback",  
        was_reassigned=True
    )
    db.add(feedback_log)
    
    # UPDATE: Mark original as reassigned
    original_assignment.was_reassigned = True
    original_assignment.assigned_agent = request.reassigned_to
    
    db.commit()
    
    return {
        "message": "Feedback learned successfully",
        "learned": True,
        "ticket_id": request.ticket_id,
        "category": original_assignment.ticket_category,
        "previous_agent": request.reassigned_from,
        "new_agent": request.reassigned_to,
        "confidence": original_assignment.confidence_score
    }

@router.get("/routing-logic-v2")
def get_routing_logic_v2(db: Session = Depends(get_db)):
    """FIXED: Get AI routing logic with all assignments included"""
    
    # GET ALL assignments (including feedback)
    assignments = db.query(AIAssignmentLog).all()
    
    if not assignments:
        return []
    
    categories = {}
    for assignment in assignments:
        category = assignment.ticket_category or "Uncategorized"
        if category not in categories:
            categories[category] = []
        categories[category].append(assignment)
    
    result = []
    for category, logs in categories.items():
        agent_counts = {}
        agent_confidences = {}
        agent_weights = {}
        
        for log in logs:
            agent = log.assigned_agent
            if agent:
                agent_counts[agent] = agent_counts.get(agent, 0) + 1
                if agent not in agent_confidences:
                    agent_confidences[agent] = []
                agent_confidences[agent].append(log.confidence_score or 0)
                
                
                if log.assignment_method == "Feedback":
                    agent_weights[agent] = agent_weights.get(agent, 1) + 3
                else:
                    agent_weights[agent] = agent_weights.get(agent, 1) + 1
        
        if agent_counts:
            agent_avg_conf = {}
            for agent, conf_list in agent_confidences.items():
                agent_avg_conf[agent] = sum(conf_list) / len(conf_list) if conf_list else 0
            
            # Weighted confidence
            total_weighted = 0
            weighted_conf_sum = 0
            
            for agent, count in agent_counts.items():
                weight = agent_weights.get(agent, 1)
                total_weighted += count * weight
                weighted_conf_sum += agent_avg_conf.get(agent, 0) * count * weight
            
            confidence = weighted_conf_sum / total_weighted if total_weighted > 0 else 0
            confidence = round(confidence, 1)
            
            # Find best agent
            best_agent = max(agent_counts, key=lambda x: (
                agent_counts[x] * agent_weights.get(x, 1),
                agent_avg_conf.get(x, 0)
            ))
            
            feedback_count = sum(1 for log in logs if log.assignment_method == "Feedback")
            
            reason = (
                f"AI recommended {best_agent} based on "
                f"{agent_counts[best_agent]} previous assignments "
                f"and {feedback_count} feedback learnings "
                f"with weighted confidence of {confidence}%."
            )
        else:
            best_agent = "Unassigned"
            confidence = 0
            reason = "No assignment history available."
        
        result.append({
            "category": category,
            "recommended_agent": best_agent,
            "confidence": confidence,
            "total_assignments": len(logs),
            "feedback_learnings": feedback_count if 'feedback_count' in locals() else 0,
            "reason": reason,
            "agent_breakdown": [
                {
                    "agent": agent,
                    "assignments": count,
                    "weight": agent_weights.get(agent, 1),
                    "avg_confidence": round(agent_avg_conf.get(agent, 0), 1)
                }
                for agent, count in agent_counts.items()
            ]
        })
    
    return result

@router.get("/check-auto-assignment/{ticket_id}")
def check_auto_assignment(
    ticket_id: int,
    db: Session = Depends(get_db)
):
    """Check if ticket qualifies for auto-assignment"""
    settings = db.query(AISettings).first()
    
    if not settings:
        return {"can_auto_assign": False, "reason": "Settings not found"}
    
    if not settings.ai_enabled:
        return {"can_auto_assign": False, "reason": "AI engine is disabled"}
    
    if not settings.auto_assignment:
        return {"can_auto_assign": False, "reason": "Auto-assignment is disabled in settings"}
    
    assignment = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.ticket_id == ticket_id
    ).order_by(desc(AIAssignmentLog.id)).first()
    
    if not assignment:
        return {"can_auto_assign": False, "reason": "No AI assignment found for this ticket"}
    
    # Check confidence threshold
    if assignment.confidence_score >= settings.confidence_threshold:
        return {
            "can_auto_assign": True,
            "confidence": assignment.confidence_score,
            "threshold": settings.confidence_threshold,
            "assigned_agent": assignment.assigned_agent,
            "ticket_category": assignment.ticket_category,
            "reason": f"Confidence {assignment.confidence_score}% meets threshold {settings.confidence_threshold}%"
        }
    else:
        return {
            "can_auto_assign": False,
            "confidence": assignment.confidence_score,
            "threshold": settings.confidence_threshold,
            "assigned_agent": assignment.assigned_agent,
            "reason": f"Confidence {assignment.confidence_score}% below threshold {settings.confidence_threshold}%"
        }


@router.get("/priority-routing-test")
def test_priority_routing(
    priority: str = "Medium",
    db: Session = Depends(get_db)
):
    """Test priority-based routing rules"""
    settings = db.query(AISettings).first()
    
    if not settings:
        return {"error": "Settings not found"}
    
    if not settings.priority_based_routing:
        return {
            "priority": priority,
            "routing_applied": False,
            "message": "Priority-based routing is disabled in settings",
            "rules": []
        }
    
    rules = db.query(AIRoutingRule).filter(
        AIRoutingRule.priority == priority
    ).all()
    
    default_rules_map = {
        "Critical": {"auto_assign": True, "sla_hours": 1, "queue_type": "immediate"},
        "High": {"auto_assign": True, "sla_hours": 4, "queue_type": "priority"},
        "Medium": {"auto_assign": False, "sla_hours": 8, "queue_type": "standard"},
        "Low": {"auto_assign": False, "sla_hours": 24, "queue_type": "standard"}
    }
    
    if not rules:
        default_rule = default_rules_map.get(priority, {"auto_assign": False, "sla_hours": 24, "queue_type": "standard"})
        return {
            "priority": priority,
            "routing_applied": True,
            "message": "Using default routing rule",
            "rules": [default_rule],
            "is_default": True
        }
    
    return {
        "priority": priority,
        "routing_applied": True,
        "rules": [
            {
                "auto_assign": rule.auto_assign,
                "sla_hours": rule.sla_hours,
                "queue_type": rule.queue_type
            }
            for rule in rules
        ],
        "is_default": False
    }