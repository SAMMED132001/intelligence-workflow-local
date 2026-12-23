# fastapi_app/services/ai_service.py - COMPLETE UPDATED VERSION

from typing import Dict, Any, Optional, List, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_
from datetime import datetime, timedelta
import random
import re
import json
from fastapi_app.models.ai_insights import AISettings, AIRoutingRule, AIAssignmentLog
from fastapi_app.models.ticket import Ticket, TicketAssignment
from fastapi_app.models.department import Department
from fastapi_app.models.team import Team
from fastapi_app.models.team_member import TeamMember
from fastapi_app.models.project import Project
from fastapi_app.models.user import User


class AIService:
    """AI Service with dynamic organizational awareness and learning capabilities"""
    
    def __init__(self, db: Session):
        self.db = db
        self._load_org_data()
        self._load_historical_data()
    
    def _load_org_data(self):
        """Load dynamic organizational data"""
        self.departments = self.db.query(Department).filter(
            Department.status == "active"
        ).all()
        
        self.projects = self.db.query(Project).filter(
            Project.status == "Active"
        ).all()
        
        self.teams = self.db.query(Team).all()
        
        # Build lookups
        self.department_map = {
            d.department_name.lower(): d for d in self.departments
        }
        
        self.project_map = {
            p.name.lower(): p for p in self.projects
        }
        
        self.team_map = {
            t.team_name.lower(): t for t in self.teams
        }
        
        # Build department -> teams mapping
        self.department_teams = {}
        for dept in self.departments:
            self.department_teams[dept.department_name.lower()] = [
                t for t in self.teams 
                if t.project and t.project.lower() == dept.department_name.lower()
            ]
        
        # Build project -> teams mapping
        self.project_teams = {}
        for proj in self.projects:
            self.project_teams[proj.name.lower()] = [
                t for t in self.teams 
                if t.project and t.project.lower() == proj.name.lower()
            ]
        
        # Load team members with user details
        self.team_members = self.db.query(
            TeamMember, User
        ).join(
            User, TeamMember.user_id == User.id
        ).filter(
            User.is_active == True
        ).all()
        
        # Build team -> members mapping
        self.team_members_map = {}
        for tm, user in self.team_members:
            if tm.team_id not in self.team_members_map:
                self.team_members_map[tm.team_id] = []
            self.team_members_map[tm.team_id].append({
                "user": user,
                "is_team_lead": tm.is_team_lead
            })
    
    def _load_historical_data(self):
        """Load historical assignment data for learning"""
        # Get last 100 assignments for pattern learning
        self.historical_assignments = self.db.query(AIAssignmentLog).order_by(
            AIAssignmentLog.created_at.desc()
        ).limit(100).all()
        
        # Build category -> agent mapping based on historical success
        self.category_agent_map = {}
        for assignment in self.historical_assignments:
            category = assignment.ticket_category
            agent = assignment.assigned_agent
            confidence = assignment.confidence_score or 0
            
            if category not in self.category_agent_map:
                self.category_agent_map[category] = {}
            
            if agent not in self.category_agent_map[category]:
                self.category_agent_map[category][agent] = {
                    "count": 0,
                    "total_confidence": 0,
                    "avg_confidence": 0
                }
            
            self.category_agent_map[category][agent]["count"] += 1
            self.category_agent_map[category][agent]["total_confidence"] += confidence
            self.category_agent_map[category][agent]["avg_confidence"] = (
                self.category_agent_map[category][agent]["total_confidence"] / 
                self.category_agent_map[category][agent]["count"]
            )
    
    def get_ai_settings(self) -> Dict[str, Any]:
        """Get current AI settings"""
        settings = self.db.query(AISettings).first()
        if not settings:
            settings = AISettings(
                ai_enabled=True,
                auto_assignment=True,
                learning_enabled=True,
                priority_based_routing=True,
                confidence_threshold=80.0
            )
            self.db.add(settings)
            self.db.commit()
            self.db.refresh(settings)
        
        return {
            "ai_enabled": settings.ai_enabled,
            "auto_assignment": settings.auto_assignment,
            "learning_enabled": settings.learning_enabled,
            "priority_based_routing": settings.priority_based_routing,
            "confidence_threshold": settings.confidence_threshold
        }
    
    def update_ai_settings(self, settings_data: Dict[str, Any]) -> Dict[str, Any]:
        """Update AI settings"""
        settings = self.db.query(AISettings).first()
        if not settings:
            settings = AISettings()
            self.db.add(settings)
        
        for key, value in settings_data.items():
            if hasattr(settings, key):
                setattr(settings, key, value)
        
        self.db.commit()
        self.db.refresh(settings)
        
        return self.get_ai_settings()
    
    def classify_ticket_with_org(self, ticket_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        AI Classification using dynamic organizational data
        """
        settings = self.get_ai_settings()
        
        if not settings["ai_enabled"]:
            return self._default_response()
        
        # Refresh org data
        self._load_org_data()
        self._load_historical_data()
        
        # Extract ticket data
        title = ticket_data.get("issue_title") or ""
        description = ticket_data.get("description") or ""
        department_name = (ticket_data.get("department") or "").lower()
        project_name = (ticket_data.get("project") or "").lower()
        priority_input = (ticket_data.get("priority") or "medium").lower()
        
        # Find matching department and project
        department = self.department_map.get(department_name)
        project = self.project_map.get(project_name)
        
       
        classification, classification_confidence, keywords = self._enhanced_classify_text(
            title + " " + description,
            department=department,
            project=project
        )
        
        
        report_category = department.department_name if department else (classification or "Unclassified")
        
        
        recommended_agent, recommended_team, match_confidence = self._recommend_agent_with_learning(
            classification=report_category,
            confidence=classification_confidence,
            department=department,
            project=project,
            priority=priority_input,
            ticket_data=ticket_data
        )
        
        
        if not recommended_agent:
            dept_fallback_user = None
            if department_name:
               
                dept_fallback_user = self.db.query(User).filter(
                    func.lower(User.department) == department_name,
                    User.is_active == True,
                ).first()

            if dept_fallback_user:
                recommended_agent = dept_fallback_user.email
                recommended_team = f"{dept_fallback_user.department} Team"
                # Matched on department alone, no real scoring - low confidence
                match_confidence = 35.0
            elif department_name:
                # The ticket has a department but literally nobody in the org
                # has it - do not paper over that by handing the ticket to an
                # unrelated agent. Leave unassigned; ticket.py's manual
                # fallback (which understands admin departments) takes it
                # from here.
                recommended_agent = None
                recommended_team = "General Support"
                match_confidence = 0.0
            else:
                # No department was specified on the ticket at all, so there
                # is no "wrong department" to avoid - any active agent is a
                # reasonable, low-confidence catch-all.
                any_active_user = self.db.query(User).filter(
                    ~func.lower(User.role).in_(self.NON_AGENT_ROLES),
                    User.is_active == True,
                ).first()
                if any_active_user:
                    recommended_agent = any_active_user.email
                    recommended_team = "General Support"
                    # No matching signal at all - very low confidence
                    match_confidence = 15.0
                else:
                   
                    recommended_agent = None
                    recommended_team = "General Support"
                    match_confidence = 0.0
        
        
        predicted_priority = self._predict_priority_with_rules(
            text=title + " " + description,
            classification=classification,
            department=department,
            project=project,
            keywords=keywords
        )

        
        if ticket_data.get("priority"):
            priority = priority_input
        else:
            priority = predicted_priority
        
        # SLA Calculation with department/project rules
        sla_hours = self._calculate_sla_with_dept(priority, department, project)
        
        # Find team lead
        team_lead = self._find_team_lead(recommended_team)
        
        # Check if agent is available (not overloaded)
        is_available = self._check_agent_availability(recommended_agent)
        
        return {
            "classification": report_category or "Unclassified",
            "priority": priority or "medium",
            "confidence": match_confidence if match_confidence is not None else 50.0,
            "classification_confidence": classification_confidence or 50.0,
            "recommended_agent": recommended_agent,  # ✅ Now returns email
            "recommended_team": recommended_team or "IWF Team",
            "team_lead": team_lead,
            "sla_hours": sla_hours or 24,
            "department": department_name,
            "project": project_name,
            "is_confident": match_confidence >= settings["confidence_threshold"],
            "is_available": is_available,
            "reasoning": self._generate_reasoning(
                report_category, classification_confidence, match_confidence, recommended_agent, keywords
            ),
            "matched_keywords": keywords or []
        }
    
    def _enhanced_classify_text(
        self, 
        text: str, 
        department: Optional[Department] = None,
        project: Optional[Project] = None
    ) -> Tuple[str, float, List[str]]:
        """Enhanced classification with department/project context"""
        
        text_lower = text.lower()
        
        # Extended category keywords with weights
        categories = {
            "security": {
                "keywords": [
                    "security", "breach", "unauthorized", "hack", "access", 
                    "vulnerability", "cyber", "attack", "malware", "phishing",
                    "ransomware", "data breach", "compromised", "intrusion"
                ],
                "weight": 2
            },
            "technical": {
                "keywords": [
                    "error", "bug", "server", "database", "api", "code", 
                    "system", "crash", "timeout", "connection", "500",
                    "performance", "slow", "load", "memory", "cpu", "disk"
                ],
                "weight": 1.5
            },
            "billing": {
                "keywords": [
                    "invoice", "payment", "subscription", "price", "bill", 
                    "charge", "refund", "credit", "account", "transaction",
                    "overcharge", "statement", "receipt", "tax"
                ],
                "weight": 1.5
            },
            "support": {
                "keywords": [
                    "help", "how to", "assistance", "guide", "tutorial",
                    "support", "question", "issue", "problem", "unable",
                    "can't", "cannot", "need help", "confused"
                ],
                "weight": 1
            },
            "feature_request": {
                "keywords": [
                    "new feature", "enhancement", "improve", "add", "request",
                    "suggestion", "idea", "would like", "want", "need",
                    "could we", "can we", "feature"
                ],
                "weight": 1.5
            }
        }
        
        # Department-based classification override
        if department:
            dept_name = department.department_name.lower()
            if "security" in dept_name:
                categories["security"]["weight"] = 3
            elif "engineering" in dept_name or "tech" in dept_name:
                categories["technical"]["weight"] = 3
            elif "finance" in dept_name or "billing" in dept_name:
                categories["billing"]["weight"] = 3
            elif "support" in dept_name:
                categories["support"]["weight"] = 3
        
        # Score each category
        scores = {}
        matched_keywords = []
        
        for category, data in categories.items():
            score = 0
            for keyword in data["keywords"]:
                if keyword in text_lower:
                    score += data["weight"]
                    matched_keywords.append(keyword)
            scores[category] = score
        
        # Get best category
        max_score = max(scores.values()) if scores else 0
        
        if max_score == 0:
            return "general", 50.0, []
        
        # Weighted confidence calculation
        total_keywords = len(matched_keywords)
        unique_keywords = len(set(matched_keywords))
        
        # Calculate confidence based on matches and weights
        confidence = min(98, 50 + (unique_keywords * 5))
        
        # Boost confidence if department matches
        if department:
            confidence += 5
        
        best_category = max(scores, key=scores.get)
        
        return best_category, min(confidence, 98), list(set(matched_keywords[:10]))
    
    
    NON_AGENT_ROLES = {"admin", "super_admin", "client", "viewer"}

    @staticmethod
    def _infer_level(role: Optional[str]) -> str:
       
        role_lower = (role or "").lower()
        if "senior" in role_lower or "lead" in role_lower:
            return "Senior"
        if "junior" in role_lower:
            return "Junior"
        return "Mid"

    
    MATCH_SCORE_FOR_STRONG_CONFIDENCE = 130.0
    STRONG_MATCH_CONFIDENCE = 85.0
    MIN_MATCH_CONFIDENCE = 30.0
    MAX_MATCH_CONFIDENCE = 98.0

    def _score_to_confidence(self, score: float) -> float:
        
        scale = self.STRONG_MATCH_CONFIDENCE / self.MATCH_SCORE_FOR_STRONG_CONFIDENCE
        confidence = score * scale
        return round(
            min(self.MAX_MATCH_CONFIDENCE, max(self.MIN_MATCH_CONFIDENCE, confidence)),
            1
        )

    def _recommend_agent_with_learning(
        self,
        classification: str,
        confidence: float,
        department: Optional[Department],
        project: Optional[Project],
        priority: str,
        ticket_data: Dict[str, Any]
    ) -> Tuple[Optional[str], str, float]:
        
        
        # First, check historical data for this classification
        historical_agents = self.category_agent_map.get(classification, {})
        
        # Get all potential agents from department/project
        potential_agents = []
        potential_teams = []
        
        if department:
            # Get teams in this department
            dept_teams = self.department_teams.get(department.department_name.lower(), [])
            potential_teams.extend(dept_teams)
        
        if project:
            # Get teams for this project
            proj_teams = self.project_teams.get(project.name.lower(), [])
            potential_teams.extend(proj_teams)

        teams_are_scoped = bool(potential_teams)
        if not potential_teams:
            potential_teams = self.teams

        print(f"   🔍 _recommend_agent_with_learning: dept="
              f"{department.department_name if department else None!r}, "
              f"project={project.name if project else None!r}, "
              f"priority={priority!r}")
        print(f"   📋 Candidate teams ({'scoped' if teams_are_scoped else 'UNSCOPED - all teams'}): "
              f"{[t.team_name for t in potential_teams]}")
        
        # Get priority level
        if priority in ["critical", "high"]:
            required_level = "Senior"
        elif priority == "medium":
            required_level = "Mid"
        else:
            required_level = "Junior"
        print(f"   🎯 Required level for this ticket: {required_level}")

        
        level_rank = {"Junior": 1, "Mid": 2, "Senior": 3}
        required_rank = level_rank[required_level]
        
        # Find team members, scored by closeness to the required level
        available_agents = []
        for team in potential_teams:
            members = self.team_members_map.get(team.id, [])
            for member_data in members:
                user = member_data["user"]

                
                role_lower = (user.role or "").lower()
                if not teams_are_scoped and any(
                    excluded in role_lower for excluded in self.NON_AGENT_ROLES
                ):
                    print(f"      ⛔ Skipping {user.email} (role={user.role!r}) - "
                          f"non-agent role excluded from unscoped fallback")
                    continue

                user_level = self._infer_level(user.role)
                level_distance = abs(level_rank[user_level] - required_rank)
              
                level_score = max(0, 30 - (level_distance * 15))

               
                user_dept = (user.department or "").lower()
                dept_match = bool(department) and user_dept == department.department_name.lower()

                # Check workload
                active_tickets = self.db.query(TicketAssignment).join(
                    Ticket, Ticket.id == TicketAssignment.ticket_id
                ).filter(
                    TicketAssignment.user_id == user.id,
                    Ticket.status.in_(["Pending", "InProgress"])
                ).count()

                # Historical score
                historical_score = 0
                if user.full_name in historical_agents:
                    hist_data = historical_agents[user.full_name]
                    historical_score = hist_data["avg_confidence"] * hist_data["count"] / 100

                total_score = (100 - active_tickets * 5) + historical_score + level_score
                print(f"      👤 {user.email} | role={user.role!r} -> level={user_level} | "
                      f"dept={user.department!r} (match={dept_match}) | "
                      f"active_tickets={active_tickets} | level_score={level_score} | "
                      f"historical_score={historical_score:.1f} | TOTAL={total_score:.1f} | "
                      f"team={team.team_name} | team_lead={member_data['is_team_lead']}")

                available_agents.append({
                    "user": user,
                    "active_tickets": active_tickets,
                    "historical_score": historical_score,
                    "is_team_lead": member_data["is_team_lead"],
                    "team_name": team.team_name,
                    "level": user_level,
                    "dept_match": dept_match,
                    "score": total_score
                })

       
        if department:
            dept_matched = [a for a in available_agents if a["dept_match"]]
            if dept_matched:
                print(f"   🎯 {len(dept_matched)} agent(s) match ticket department "
                      f"'{department.department_name}' - narrowing pool to them")
                available_agents = dept_matched
            else:
                # Never assign a ticket to someone outside its department just
                # because they happen to be on the same project team. Drop the
                # whole pool so we fall through to the "no eligible agents"
                # branch below, which either finds a real department match
                # elsewhere or leaves the ticket unassigned.
                print(f"   ❌ No agent on the candidate team(s) has department "
                      f"'{department.department_name}' - refusing to assign "
                      f"cross-department, falling through to department fallback")
                available_agents = []
        
        # Sort by score
        available_agents.sort(key=lambda x: x["score"], reverse=True)
        
        if available_agents:
            best_agent = available_agents[0]
            # Boost team lead for critical tickets
            if priority in ["critical", "high"]:
                for agent in available_agents:
                    if agent["is_team_lead"]:
                        agent["score"] += 20
                available_agents.sort(key=lambda x: x["score"], reverse=True)
                best_agent = available_agents[0]

            print(f"   🏆 Winner: {best_agent['user'].email} "
                  f"(level={best_agent['level']}, score={best_agent['score']:.1f}, "
                  f"team={best_agent['team_name']})")
            
            # ✅ FIXED: Return email instead of name
            return (
                best_agent["user"].email,
                best_agent["team_name"],
                self._score_to_confidence(best_agent["score"])
            )

        print("   ⚠️ No eligible agents found in any candidate team - falling through to department fallback")
      
        if department:
            dept_name = department.department_name.lower()
            if dept_name == "developing":
                dev_user = self.db.query(User).filter(
                    User.department == "Developing",
                    ~func.lower(User.role).in_(self.NON_AGENT_ROLES),
                    User.is_active == True,
                ).first()
                if dev_user:
                    # Matched on department name alone, no real scoring - low confidence
                    return dev_user.email, "Developing Team", 35.0
            elif dept_name == "testing":
                test_user = self.db.query(User).filter(
                    User.department == "Testing",
                    ~func.lower(User.role).in_(self.NON_AGENT_ROLES),
                    User.is_active == True,
                ).first()
                if test_user:
                    # Matched on department name alone, no real scoring - low confidence
                    return test_user.email, "Testing Team", 35.0
        
        if department:
            # A department was specified but nobody matching it could be
            # found anywhere (project team, org-wide dev/testing lookups).
            # Do NOT grab a random agent from an unrelated department -
            # leave it unassigned so the caller's fallback chain (which
            # knows about admin departments, etc.) can decide what to do.
            print(f"   ❌ No agent found for department "
                  f"'{department.department_name}' anywhere - leaving unassigned "
                  f"rather than assigning cross-department")
            return None, "General Support", 0.0

        # Final fallback (only when the ticket has no department at all):
        # try to find any active, non-admin agent.
        any_dev = self.db.query(User).filter(
            ~func.lower(User.role).in_(self.NON_AGENT_ROLES),
            User.is_active == True,
        ).first()
        if any_dev:
            # No department/skill match at all - very low confidence
            return any_dev.email, "General Support", 15.0
        
        return None, "General Support", 0.0
    
    def _check_agent_availability(self, agent_email: str) -> bool:
        """Check if agent is available (not overloaded)"""
        if not agent_email:
            return False
        
        # Find user by email
        user = self.db.query(User).filter(User.email == agent_email).first()
        if not user:
            return False
        
        # Count active tickets
        active_count = self.db.query(TicketAssignment).join(
            Ticket, Ticket.id == TicketAssignment.ticket_id
        ).filter(
            TicketAssignment.user_id == user.id,
            Ticket.status.in_(["Pending", "InProgress"])
        ).count()
        
        # Max 10 active tickets
        return active_count < 10
    
    def _fallback_agent_recommendation(self, classification: str, priority: str) -> tuple:
        """Fallback when no org data available"""
        agent_map = {
            "security": "Security Team",
            "technical": "Engineering Team",
            "billing": "Finance Team",
            "support": "Support Team",
            "feature_request": "Product Team",
            "general": "Support Team"
        }
        
        if priority in ["critical", "high"]:
            agent = f"Senior {agent_map.get(classification, 'Support')}"
        else:
            agent = agent_map.get(classification, "Support Team")
        
        return agent, agent
    
    def _find_team_lead(self, team_name: str) -> Optional[str]:
        """Find team lead for a given team"""
        if not team_name:
            return None
        
        team = self.team_map.get(team_name.lower())
        if not team:
            return None
        
        team_lead = self.db.query(
            User
        ).join(
            TeamMember, TeamMember.user_id == User.id
        ).filter(
            TeamMember.team_id == team.id,
            TeamMember.is_team_lead == True
        ).first()
        
        return team_lead.full_name if team_lead else None
    
    def _predict_priority_with_rules(
        self, 
        text: str, 
        classification: str, 
        department: Optional[Department],
        project: Optional[Project],
        keywords: List[str]
    ) -> str:
        """Predict priority using department rules and keywords"""
        text_lower = text.lower()
        
        # Critical keywords (highest priority)
        urgent_keywords = [
            "critical", "urgent", "emergency", "asap", "blocked", 
            "down", "security breach", "exploit", "immediate",
            "p0", "p1", "sev1", "production down"
        ]
        if any(keyword in text_lower for keyword in urgent_keywords):
            return "critical"
        
        # High priority keywords
        high_keywords = [
            "high", "major", "severe", "significant", "important",
            "affecting many", "widespread", "data loss"
        ]
        if any(keyword in text_lower for keyword in high_keywords):
            return "high"
        
        # Department-based priority
        if department:
            dept_name = department.department_name.lower()
            if "security" in dept_name and classification == "security":
                return "critical"
            elif "engineering" in dept_name and classification == "technical":
                return "high"
        
        # Priority map based on classification
        priority_map = {
            "security": "critical",
            "technical": "high",
            "billing": "high",
            "support": "medium",
            "feature_request": "low",
            "general": "medium"
        }
        
        return priority_map.get(classification, "medium")
    
    def _calculate_sla_with_dept(
        self, 
        priority: str, 
        department: Optional[Department],
        project: Optional[Project]
    ) -> int:
        """Calculate SLA using department and project rules"""
        base_sla = {
            "critical": 4,
            "high": 8,
            "medium": 24,
            "low": 48
        }
        
        sla_hours = base_sla.get(priority, 24)
        
        # Department-specific SLA
        if department:
            dept_name = department.department_name.lower()
            if "security" in dept_name and priority == "critical":
                sla_hours = 1  # Security critical: 1 hour
            elif "engineering" in dept_name and priority in ["high", "critical"]:
                sla_hours = min(sla_hours, 6)  # Engineering: max 6 hours for high/critical
        
        return sla_hours
    
    def _generate_reasoning(
        self, 
        category: str, 
        classification_confidence: float, 
        match_confidence: float,
        agent: Optional[str],
        keywords: List[str]
    ) -> str:
        """Generate human-readable reasoning"""
        keyword_str = ", ".join(keywords[:5]) if keywords else "No specific keywords"
        
        if agent:
            return (
                f"Routed under '{category}'. "
                f"Matched keywords: {keyword_str}. "
                f"Recommended agent: {agent} "
                f"({match_confidence:.1f}% agent-match confidence)"
            )
        else:
            return (
                f"Routed under '{category}'. "
                f"Matched keywords: {keyword_str}. "
                f"No suitable agent found (match confidence {match_confidence:.1f}%)"
            )
    
    def _default_response(self) -> Dict[str, Any]:
        return {
            "classification": "Unclassified",
            "priority": "medium",
            "confidence": 0,
            "recommended_agent": None,
            "recommended_team": "General Support",
            "team_lead": None,
            "sla_hours": 24,
            "department": "",
            "project": "",
            "is_confident": False,
            "is_available": False,
            "reasoning": "AI is disabled",
            "matched_keywords": []
        }
    
    # =========================================================================
    # PUBLIC METHODS FOR EXTERNAL USE
    # =========================================================================
    
    def get_agent_performance(self, agent_email: str) -> Dict[str, Any]:
        """Get performance metrics for an agent"""
        user = self.db.query(User).filter(User.email == agent_email).first()
        if not user:
            return {"error": "Agent not found"}
        
        # Get assignments
        assignments = self.db.query(AIAssignmentLog).filter(
            AIAssignmentLog.assigned_agent == agent_email
        ).all()
        
        if not assignments:
            return {
                "agent_name": user.full_name,
                "agent_email": agent_email,
                "total_assignments": 0,
                "avg_confidence": 0,
                "success_rate": 0
            }
        
        total = len(assignments)
        avg_confidence = sum(a.confidence_score or 0 for a in assignments) / total
        
        return {
            "agent_name": user.full_name,
            "agent_email": agent_email,
            "total_assignments": total,
            "avg_confidence": round(avg_confidence, 1),
        }
    
    def get_top_performers(self, limit: int = 5) -> List[Dict[str, Any]]:
        """Get top performing agents"""
        # Group by agent
        agent_stats = {}
        assignments = self.db.query(AIAssignmentLog).all()
        
        for assignment in assignments:
            agent = assignment.assigned_agent
            if agent not in agent_stats:
                agent_stats[agent] = {
                    "count": 0,
                    "total_confidence": 0
                }
            agent_stats[agent]["count"] += 1
            agent_stats[agent]["total_confidence"] += assignment.confidence_score or 0
        
        # Calculate averages
        result = []
        for agent, stats in agent_stats.items():
            result.append({
                "agent": agent,
                "assignments": stats["count"],
                "avg_confidence": round(stats["total_confidence"] / stats["count"], 1)
            })
        
        result.sort(key=lambda x: x["avg_confidence"], reverse=True)
        return result[:limit]
    
    def get_department_agents(self, department_name: str) -> List[Dict[str, Any]]:
        
        
        users = self.db.query(User).filter(
            User.department == department_name
        ).all()
        
        result = []
        for user in users:
            active_count = self.db.query(TicketAssignment).join(
                Ticket, Ticket.id == TicketAssignment.ticket_id
            ).filter(
                TicketAssignment.user_id == user.id,
                Ticket.status.in_(["Pending", "InProgress"])
            ).count()
            
            result.append({
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "role": user.role,
                "level": self._infer_level(user.role),
                "active_tickets": active_count,
                "is_available": active_count < 10
            })
        
        return result
    
    def get_ai_analytics(self) -> Dict[str, Any]:
        """Get AI analytics and insights"""
        total_assignments = self.db.query(AIAssignmentLog).count()
        
        if total_assignments == 0:
            return {
                "total_assignments": 0,
                "avg_confidence": 0,
                "high_confidence_count": 0,
                "medium_confidence_count": 0,
                "low_confidence_count": 0,
                "top_categories": [],
                "top_agents": []
            }
        
        # Confidence distribution
        high_confidence = self.db.query(AIAssignmentLog).filter(
            AIAssignmentLog.confidence_score >= 80
        ).count()
        
        medium_confidence = self.db.query(AIAssignmentLog).filter(
            AIAssignmentLog.confidence_score >= 60,
            AIAssignmentLog.confidence_score < 80
        ).count()
        
        low_confidence = self.db.query(AIAssignmentLog).filter(
            AIAssignmentLog.confidence_score < 60
        ).count()
        
        # Average confidence
        avg_confidence = self.db.query(
            func.avg(AIAssignmentLog.confidence_score)
        ).scalar() or 0
        
        # Top categories
        categories = self.db.query(
            AIAssignmentLog.ticket_category,
            func.count(AIAssignmentLog.id).label('count')
        ).group_by(
            AIAssignmentLog.ticket_category
        ).order_by(
            func.count(AIAssignmentLog.id).desc()
        ).limit(5).all()
        
        # Top agents
        agents = self.db.query(
            AIAssignmentLog.assigned_agent,
            func.count(AIAssignmentLog.id).label('count')
        ).group_by(
            AIAssignmentLog.assigned_agent
        ).order_by(
            func.count(AIAssignmentLog.id).desc()
        ).limit(5).all()
        
        return {
            "total_assignments": total_assignments,
            "avg_confidence": round(avg_confidence or 0, 1),
            "high_confidence_count": high_confidence,
            "medium_confidence_count": medium_confidence,
            "low_confidence_count": low_confidence,
            "top_categories": [
                {"category": c[0] or "Unknown", "count": c[1]}
                for c in categories
            ],
            "top_agents": [
                {"agent": a[0] or "Unknown", "count": a[1]}
                for a in agents
            ]
        }