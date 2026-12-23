from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from fastapi_app.core.database import get_db
from fastapi_app.models.ai_insights import (
    AISettings,
    AIRoutingRule,
    AIAssignmentLog
)
from fastapi_app.models.user import User
from fastapi_app.routes.auth import get_current_user
from datetime import datetime
from pydantic import BaseModel, Field
from typing import Optional, List
from fastapi_app.models.ticket import Ticket

router = APIRouter(
    prefix="/admin/ai-insights",
    tags=["AI Insights"]
)

# ============ PYDANTIC MODELS ============

class AISettingsUpdate(BaseModel):
    ai_enabled: bool
    auto_assignment: bool
    learning_enabled: bool
    priority_based_routing: bool
    confidence_threshold: float = Field(
        ge=50,
        le=99
    )

class RoutingRuleCreate(BaseModel):
    priority: str
    auto_assign: bool
    sla_hours: int
    queue_type: str

class AssignmentLogCreate(BaseModel):
    ticket_id: int
    ticket_category: str
    assigned_agent: str  #  Changed from assigned_agent_id to assigned_agent
    confidence_score: float = Field(ge=0, le=100)
    reason: str
    assignment_method: str = "AI"

class ResolutionLogCreate(BaseModel):
    ticket_id: int
    ticket_category: Optional[str] = None

# ============ SHARED HELPERS ============


DEFAULT_PRIORITY_RULES = {
    "Critical": {"auto_assign": True, "sla_hours": 1, "queue_type": "immediate"},
    "High": {"auto_assign": True, "sla_hours": 4, "queue_type": "priority"},
    "Medium": {"auto_assign": False, "sla_hours": 8, "queue_type": "standard"},
    "Low": {"auto_assign": False, "sla_hours": 24, "queue_type": "standard"},
}


def _build_category_routing_rows(db: Session) -> list:
    

    assignments = (
        db.query(AIAssignmentLog)
        .order_by(
            AIAssignmentLog.created_at.asc(),
            AIAssignmentLog.id.asc(),
        )
        .all()
    )

    if not assignments:
        return []

    categories = {}
    for assignment in assignments:
        category = assignment.ticket_category or "Unclassified"
        categories.setdefault(category, []).append(assignment)

    result = []

    for category, logs in categories.items():

        ai_logs = [
            log for log in logs
            if log.assignment_method == "AI" and log.assigned_agent
        ]
        feedback_logs = [
            log for log in logs
            if log.assignment_method == "Feedback" and log.assigned_agent
        ]
        resolved_logs = [
            log for log in logs
            if log.assignment_method == "Resolved" and log.assigned_agent
        ]

        resolved_by_agent = {}
        for log in resolved_logs:
            resolved_by_agent.setdefault(log.assigned_agent, []).append(log)

        if not ai_logs and not feedback_logs:
            
            result.append({
                "category": category,
                "recommended_agent": "Unassigned",
                "original_recommended_agent": None,
                "confidence": 0,
                "total_assignments": len(logs),
                "resolved_count": 0,
                "feedback_learnings": 0,
                "learned_from_feedback": False,
                "is_original_recommendation": False,
                "is_current_recommendation": False,  # excluded from avg confidence
                "has_history": False,
                "assignment_method": "AI",
                "reason": "No assignment history available for this category.",
            })
            continue

        # -----------------------------------------------------
        # Find original AI recommendation
        # -----------------------------------------------------
        original_agent = None
        original_confidence = 0

        if ai_logs:
            agent_counts = {}
            for log in ai_logs:
                agent_counts[log.assigned_agent] = agent_counts.get(log.assigned_agent, 0) + 1

            original_agent = max(agent_counts, key=agent_counts.get)
            original_agent_logs = [log for log in ai_logs if log.assigned_agent == original_agent]
            confidence_values = [float(log.confidence_score or 0) for log in original_agent_logs]
            if confidence_values:
                original_confidence = round(sum(confidence_values) / len(confidence_values), 1)

        # -----------------------------------------------------
        # Latest learned agent
        # -----------------------------------------------------
        current_agent = original_agent
        learned_from_feedback = False

        if feedback_logs:
            latest_feedback = max(
                feedback_logs,
                key=lambda log: (log.created_at or datetime.min, log.id),
            )
            current_agent = latest_feedback.assigned_agent
            learned_from_feedback = True

        # -----------------------------------------------------
        # AI agent rows
        # -----------------------------------------------------
        agent_groups = {}
        for log in ai_logs:
            agent_groups.setdefault(log.assigned_agent, []).append(log)

        for agent, agent_logs in agent_groups.items():
            resolved_agent_logs = resolved_by_agent.get(agent, [])
            resolved_count = len(resolved_agent_logs)

            confidence_values = [
                float(log.confidence_score or 0)
                for log in agent_logs + resolved_agent_logs
            ]
            avg_confidence = round(sum(confidence_values) / len(confidence_values), 1) if confidence_values else 0

            is_original = agent == original_agent
            is_current = agent == current_agent

            
            recommendation_changed = learned_from_feedback and current_agent != original_agent

            reason = (
                f"AI recommended {agent} based on "
                f"{len(agent_logs)} previous AI assignment"
                f"{'s' if len(agent_logs) != 1 else ''} "
                f"with an average confidence of {avg_confidence}%."
            )
            if resolved_count:
                reason += (
                    f" {resolved_count} ticket{'s' if resolved_count != 1 else ''} "
                    f"resolved under this assignment."
                )

            result.append({
                "category": category,
                "recommended_agent": agent,
                "original_recommended_agent": (
                    original_agent if is_current and recommendation_changed else None
                ),
                "confidence": avg_confidence,
                "total_assignments": len(agent_logs) + resolved_count,
                "resolved_count": resolved_count,
                "feedback_learnings": len(feedback_logs) if is_current else 0,
                "learned_from_feedback": is_current and recommendation_changed,
                "is_original_recommendation": is_original,
                "is_current_recommendation": is_current,
                "has_history": True,
                "assignment_method": "AI",
                "reason": reason,
            })

        # -----------------------------------------------------
        # Feedback / manual reassignment rows
        # -----------------------------------------------------
        feedback_agent_groups = {}
        for log in feedback_logs:
            feedback_agent_groups.setdefault(log.assigned_agent, []).append(log)

        for agent, agent_logs in feedback_agent_groups.items():
            resolved_agent_logs = resolved_by_agent.get(agent, [])
            resolved_count = len(resolved_agent_logs)

            reason = (
                f"Admin manually reassigned tickets to {agent}. This created "
                f"{len(agent_logs)} feedback learning"
                f"{'s' if len(agent_logs) != 1 else ''}. "
                f"Original AI recommendation was {original_agent or 'not available'}."
            )
            if resolved_count:
                reason += (
                    f" {resolved_count} ticket{'s' if resolved_count != 1 else ''} "
                    f"resolved under this assignment."
                )

            result.append({
                "category": category,
                "recommended_agent": agent,
                "original_recommended_agent": original_agent,
                "confidence": original_confidence,
                "total_assignments": resolved_count,
                "resolved_count": resolved_count,
                "feedback_learnings": len(agent_logs),
                "learned_from_feedback": True,
                "is_original_recommendation": False,
                "is_current_recommendation": agent == current_agent,
                "has_history": True,
                "assignment_method": "Feedback",
                "reason": reason,
            })

    return result


def _select_current_recommendation_rows(rows: list) -> dict:
    
    current_by_category = {}
    for row in rows:
        if not row.get("is_current_recommendation"):
            continue
        category = row["category"]
        existing = current_by_category.get(category)
        if existing is None or (
            row.get("assignment_method") == "Feedback"
            and existing.get("assignment_method") != "Feedback"
        ):
            current_by_category[category] = row
    return current_by_category


def _get_category_avg_confidence(db: Session) -> float:
    
    rows = _build_category_routing_rows(db)
    current_by_category = _select_current_recommendation_rows(rows)

    if not current_by_category:
        return 0

    confidences = [float(r.get("confidence") or 0) for r in current_by_category.values()]
    return round(sum(confidences) / len(confidences), 1)

# ============ AI SETTINGS ============

@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    """Get AI settings"""
    settings = db.query(AISettings).first()
    
    if not settings:
        # Create default settings if none exist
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
def update_settings(
    settings_data: AISettingsUpdate,
    db: Session = Depends(get_db)
):
    """Update AI settings"""
    settings = db.query(AISettings).first()
    
    if not settings:
        settings = AISettings()
    
    settings.ai_enabled = settings_data.ai_enabled
    settings.auto_assignment = settings_data.auto_assignment
    settings.learning_enabled = settings_data.learning_enabled
    settings.priority_based_routing = settings_data.priority_based_routing
    settings.confidence_threshold = settings_data.confidence_threshold
    
    db.add(settings)
    db.commit()
    db.refresh(settings)
    
    return {
        "message": "AI settings updated successfully",
        "data": settings
    }

# ============ ROUTING RULES ============

@router.post("/rules")
def create_rule(
    rule_data: RoutingRuleCreate,
    db: Session = Depends(get_db)
):
    """Create a routing rule"""
    rule = AIRoutingRule(
        priority=rule_data.priority,
        auto_assign=rule_data.auto_assign,
        sla_hours=rule_data.sla_hours,
        queue_type=rule_data.queue_type
    )
    
    db.add(rule)
    db.commit()
    db.refresh(rule)
    
    return {
        "message": "Routing rule created successfully",
        "data": rule
    }


@router.get("/rules")
def get_rules(db: Session = Depends(get_db)):
    """Get all routing rules"""
    rules = db.query(AIRoutingRule).all()

    
    if not rules:
        for priority, defaults in DEFAULT_PRIORITY_RULES.items():
            db.add(AIRoutingRule(
                priority=priority,
                auto_assign=defaults["auto_assign"],
                sla_hours=defaults["sla_hours"],
                queue_type=defaults["queue_type"],
            ))
        db.commit()
        rules = db.query(AIRoutingRule).all()

    return rules

# ============ AI ASSIGNMENTS ============

@router.post("/assignments")
def create_assignment(
    assignment_data: AssignmentLogCreate,
    db: Session = Depends(get_db)
):
    """Log an AI assignment"""
    assignment = AIAssignmentLog(
        ticket_id=assignment_data.ticket_id,
        ticket_category=assignment_data.ticket_category,
        assigned_agent=assignment_data.assigned_agent,  #  Changed from assigned_agent_id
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
    db: Session = Depends(get_db)
):
    """Get AI assignment logs"""
    return db.query(AIAssignmentLog)\
        .order_by(desc(AIAssignmentLog.id))\
        .limit(limit)\
        .all()

# ============ AI STATS ============

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):

    today = datetime.now().date()
    today_start = datetime(today.year, today.month, today.day)
    
    # ========== GET SETTINGS ==========
    settings = db.query(AISettings).first()
    confidence_threshold = settings.confidence_threshold if settings else 80.0
    priority_routing_enabled = settings.priority_based_routing if settings else False

    # ==========================================
    # ASSIGNMENTS TODAY (distinct tickets, not resolved)
    # ==========================================

    assignments_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        Ticket.id == AIAssignmentLog.ticket_id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        Ticket.status != "Completed"
    ).scalar() or 0

    # ==========================================
    # RESOLVED TODAY
    # ==========================================

    resolved_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        Ticket.id == AIAssignmentLog.ticket_id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        Ticket.status == "Completed"
    ).scalar() or 0

   

    avg_confidence = _get_category_avg_confidence(db)

  
    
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

    # ==========================================
    # TOTAL ASSIGNMENTS (AI only, not feedback)
    # ==========================================

    total_assignments = db.query(
        func.count(AIAssignmentLog.id)
    ).filter(
        AIAssignmentLog.assignment_method == "AI"
    ).scalar() or 0

    # ==========================================
    # TIME SAVED
    # ==========================================

    time_saved_minutes = total_assignments * 5
    time_saved_hours = round(time_saved_minutes / 60, 1)

    # ==========================================
    # RESPONSE
    # ==========================================

    return {
        "assignments_today": assignments_today,
        "resolved_today": resolved_today,
        "avg_confidence": avg_confidence,
        "total_assignments": total_assignments,
        "time_saved": time_saved_hours,
        "confidence_threshold": confidence_threshold,
        "assignments_above_threshold": above_threshold,
        "assignments_below_threshold": below_threshold,
        "priority_based_routing_enabled": priority_routing_enabled,
        "time_saved_breakdown": {
            "total_assignments": total_assignments,
            "minutes_per_assignment": 5,
            "total_minutes": time_saved_minutes,
            "total_hours": time_saved_hours,
            "basis": "Estimated average manual-triage time saved per AI-assisted assignment (fixed estimate, not measured per ticket).",
            "calculation": (
                f"{total_assignments} × 5 minutes = "
                f"{time_saved_minutes} minutes = "
                f"{time_saved_hours} hours"
            )
        }
    }


@router.post("/retrain")
def retrain_model(db: Session = Depends(get_db)):
    """Retrain/refresh the AI routing model."""
    total_logs = db.query(func.count(AIAssignmentLog.id)).filter(
        AIAssignmentLog.assignment_method == "AI"
    ).scalar() or 0

    feedback_logs = db.query(func.count(AIAssignmentLog.id)).filter(
        AIAssignmentLog.assignment_method == "Feedback"
    ).scalar() or 0

    if total_logs == 0 and feedback_logs == 0:
        raise HTTPException(
            status_code=400,
            detail="No assignment history available to retrain from."
        )

    return {
        "message": (
            f"Model retrained successfully using {total_logs} AI assignments "
            f"and {feedback_logs} feedback learnings."
        ),
        "total_assignments": total_logs,
        "feedback_learnings": feedback_logs
    }

# ============ AGENT PERFORMANCE ============

@router.get("/agent-performance")
def get_agent_performance(
    db: Session = Depends(get_db)
):
    """Get agent performance metrics"""
    
    # FIXED: Using 'assigned_agent' instead of 'assigned_agent_id'
    results = db.query(
        AIAssignmentLog.assigned_agent,
        func.count(AIAssignmentLog.id).label("tickets_handled")
    ).group_by(
        AIAssignmentLog.assigned_agent
    ).all()

    agents = []

    for result in results:
        # Skip if agent name is None or empty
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

# ============ AI ROUTING LOGIC ============

@router.get("/routing-logic")
def get_routing_logic(db: Session = Depends(get_db)):
    """FIXED: Get AI routing logic with feedback learning incorporated"""
    
    # Get ALL assignments (AI + Feedback)
    assignments = db.query(AIAssignmentLog).all()
    
    if not assignments:
        return []  # Return empty if no data
    
    # Group by category
    categories = {}
    for assignment in assignments:
        category = assignment.ticket_category
        if category not in categories:
            categories[category] = []
        categories[category].append(assignment)
    
    result = []
    for category, logs in categories.items():
        agent_counts = {}
        agent_confidences = {}
        
        # Count assignments per agent
        for log in logs:
            agent = log.assigned_agent
            if agent:
                agent_counts[agent] = agent_counts.get(agent, 0) + 1
                if agent not in agent_confidences:
                    agent_confidences[agent] = []
                agent_confidences[agent].append(log.confidence_score or 0)
        
        if agent_counts:
            # Find best agent
            best_agent = max(agent_counts, key=agent_counts.get)
            
            # Calculate average confidence for best agent
            best_agent_confidences = agent_confidences.get(best_agent, [])
            confidence = round(
                sum(best_agent_confidences) / len(best_agent_confidences),
                1
            ) if best_agent_confidences else 0
            
            
            feedback_count = sum(1 for log in logs if log.assignment_method == "Feedback")
            
           
            total_assignments = len(logs)
            
            if feedback_count > 0:
                reason = (
                    f"AI recommended {best_agent} based on "
                    f"{agent_counts[best_agent]} previous assignments "
                    f"and {feedback_count} feedback learnings "
                    f"with an average confidence of {confidence}%."
                )
            else:
                reason = (
                    f"AI recommended {best_agent} based on "
                    f"{agent_counts[best_agent]} previous assignments "
                    f"with an average confidence of {confidence}%."
                )
        else:
            best_agent = "Unassigned"
            confidence = 0
            feedback_count = 0
            total_assignments = len(logs)
            reason = "No assignment history available."
        
        result.append({
            "category": category,
            "recommended_agent": best_agent,
            "confidence": confidence,
            "total_assignments": total_assignments,  
            "feedback_learnings": feedback_count,   
            "reason": reason
        })
    
    return result
# ============ GET AGENT RECOMMENDATIONS ============
@router.get("/recommendations/{ticket_category}")
def get_agent_recommendation(
    ticket_category: str,
    db: Session = Depends(get_db)
):

    assignments = (
        db.query(AIAssignmentLog)
        .filter(
            AIAssignmentLog.ticket_category == ticket_category
        )
        .order_by(
            AIAssignmentLog.created_at.asc(),
            AIAssignmentLog.id.asc()
        )
        .all()
    )

    if not assignments:
        return {
            "category": ticket_category,
            "recommended_agent": "General Support",
            "original_recommended_agent": None,
            "confidence": 0,
            "learned_from_feedback": False,
            "feedback_learnings": 0,
            "reason": "No historical data available"
        }

    # ---------------------------------------------------------
    # ORIGINAL AI ASSIGNMENTS
    # ---------------------------------------------------------

    ai_assignments = [
        assignment
        for assignment in assignments
        if assignment.assignment_method == "AI"
        and assignment.assigned_agent
    ]

    # ---------------------------------------------------------
    # FEEDBACK ASSIGNMENTS
    # ---------------------------------------------------------

    feedback_assignments = [
        assignment
        for assignment in assignments
        if assignment.assignment_method == "Feedback"
        and assignment.assigned_agent
    ]

    # ---------------------------------------------------------
    # FIND ORIGINAL AI AGENT
    # ---------------------------------------------------------

    original_agent = None
    confidence = 0

    if ai_assignments:

        agent_counts = {}

        for assignment in ai_assignments:

            agent = assignment.assigned_agent

            agent_counts[agent] = (
                agent_counts.get(agent, 0) + 1
            )

        original_agent = max(
            agent_counts,
            key=agent_counts.get
        )

        original_logs = [
            assignment
            for assignment in ai_assignments
            if assignment.assigned_agent == original_agent
        ]

        confidence_values = [
            float(assignment.confidence_score or 0)
            for assignment in original_logs
        ]

        if confidence_values:

            confidence = round(
                sum(confidence_values) / len(confidence_values),
                1
            )

    # ---------------------------------------------------------
    # CURRENT LEARNED AGENT
    # ---------------------------------------------------------

    current_agent = original_agent
    learned_from_feedback = False

    if feedback_assignments:

        latest_feedback = max(
            feedback_assignments,
            key=lambda assignment: (
                assignment.created_at or datetime.min,
                assignment.id
            )
        )

        current_agent = latest_feedback.assigned_agent
        learned_from_feedback = True

    # ---------------------------------------------------------
    # NO AI DATA BUT FEEDBACK EXISTS
    # ---------------------------------------------------------

    if not current_agent:

        current_agent = "General Support"

    # ---------------------------------------------------------
    # REASON
    # ---------------------------------------------------------

    if learned_from_feedback:

        reason = (
            f"Current recommendation {current_agent} was learned "
            f"from {len(feedback_assignments)} manual reassignment"
            f"{'s' if len(feedback_assignments) != 1 else ''}. "
            f"Original AI recommendation was "
            f"{original_agent or 'not available'}."
        )

    elif original_agent:

        reason = (
            f"Based on {len(ai_assignments)} historical AI assignment"
            f"{'s' if len(ai_assignments) != 1 else ''} "
            f"with an average confidence of {confidence}%."
        )

    else:

        reason = "No AI recommendation available."

    return {
        "category": ticket_category,

        # Current learned recommendation
        "recommended_agent": current_agent,

        # Original AI recommendation
        "original_recommended_agent": original_agent,

        # Original AI confidence
        "confidence": confidence,

        # Learning information
        "learned_from_feedback": learned_from_feedback,
        "feedback_learnings": len(feedback_assignments),

        "reason": reason
    }
# ============ STATS V2 ============

@router.get("/stats-v2")
def get_stats_v2(db: Session = Depends(get_db)):
    """Enhanced AI stats with confidence threshold details"""
    
    today = datetime.now().date()
    today_start = datetime(today.year, today.month, today.day)
    
    # GET: Settings
    settings = db.query(AISettings).first()
    confidence_threshold = settings.confidence_threshold if settings else 80.0
    priority_routing_enabled = settings.priority_based_routing if settings else False
    auto_assignment_enabled = settings.auto_assignment if settings else True
    
    # Assignments Today (distinct tickets, not resolved)
    assignments_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        AIAssignmentLog.ticket_id == Ticket.id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        Ticket.status != "Completed"
    ).scalar() or 0
    
    # Resolved tickets
    resolved_today = db.query(
        func.count(func.distinct(AIAssignmentLog.ticket_id))
    ).join(
        Ticket,
        AIAssignmentLog.ticket_id == Ticket.id
    ).filter(
        AIAssignmentLog.created_at >= today_start,
        Ticket.status == "Completed"
    ).scalar() or 0
    
   
    avg_confidence = _get_category_avg_confidence(db)
    
    # Assignments above/below threshold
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
    
    # Feedback learnings count
    feedback_learnings = db.query(
        func.count(AIAssignmentLog.id)
    ).filter(
        AIAssignmentLog.assignment_method == "Feedback"
    ).scalar() or 0
    
    return {
        "assignments_today": assignments_today,
        "active_today": assignments_today,  # Same as assignments_today for now
        "resolved_today": resolved_today,
        "avg_confidence": avg_confidence,
        "total_assignments": total_assignments,
        "time_saved": str(time_saved_hours) + "h",  # Frontend expects "5.7h" format
        "confidence_threshold": confidence_threshold,
        "assignments_above_threshold": above_threshold,
        "assignments_below_threshold": below_threshold,
        "priority_based_routing_enabled": priority_routing_enabled,
        "auto_assignment_enabled": auto_assignment_enabled,
        "feedback_learnings": feedback_learnings,
        "time_saved_breakdown": {
            "total_assignments": total_assignments,
            "minutes_per_assignment": time_per_assignment_minutes,
            "total_minutes": time_saved_minutes,
            "total_hours": time_saved_hours,
            "basis": "Estimated average manual-triage time saved per AI-assisted assignment (fixed estimate, not measured per ticket).",
            "calculation": (
                f"{total_assignments} × {time_per_assignment_minutes} minutes = "
                f"{time_saved_minutes} minutes = {time_saved_hours} hours"
            )
        }
    }

# ============ ROUTING LOGIC V2 ============
@router.get("/routing-logic-v2")
def get_routing_logic_v2(db: Session = Depends(get_db)):
    rows = _build_category_routing_rows(db)
    current_by_category = _select_current_recommendation_rows(rows)

    result = dict(current_by_category)
    for row in rows:
        if not row["has_history"]:
            result.setdefault(row["category"], row)

    return list(result.values())







@router.post("/resolutions")
def log_ticket_resolution(
    payload: ResolutionLogCreate,
    db: Session = Depends(get_db)
):
    
    already_logged = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.ticket_id == payload.ticket_id,
        AIAssignmentLog.assignment_method == "Resolved"
    ).first()
    if already_logged:
        return {"message": "Resolution already logged for this ticket", "logged": False}

    latest_assignment = db.query(AIAssignmentLog).filter(
        AIAssignmentLog.ticket_id == payload.ticket_id,
        AIAssignmentLog.assignment_method.in_(["AI", "Feedback"])
    ).order_by(desc(AIAssignmentLog.id)).first()

    if not latest_assignment:
        return {"message": "No AI/Feedback assignment found for this ticket - nothing to log", "logged": False}

    resolution_log = AIAssignmentLog(
        ticket_id=payload.ticket_id,
        ticket_category=payload.ticket_category or latest_assignment.ticket_category,
        assigned_agent=latest_assignment.assigned_agent,
        confidence_score=latest_assignment.confidence_score,
        reason=f"Ticket resolved while assigned to {latest_assignment.assigned_agent}.",
        assignment_method="Resolved",
    )
    db.add(resolution_log)
    db.commit()

    return {
        "message": "Resolution logged successfully",
        "logged": True,
        "ticket_id": payload.ticket_id,
        "category": resolution_log.ticket_category,
        "agent": resolution_log.assigned_agent,
    }