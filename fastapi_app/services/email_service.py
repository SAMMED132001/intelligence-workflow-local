# fastapi_app/services/email_service.py
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Dict, Any, Optional
import os
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

# fastapi_app/services/email_service.py - COMPLETE UPDATED

import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Dict, Any, Optional
import os
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

class EmailService:
    def __init__(self):
        # ✅ Use your email settings
        self.smtp_host = os.getenv("EMAIL_HOST", "smtp.gmail.com")
        self.smtp_port = int(os.getenv("EMAIL_PORT", 587))
        self.smtp_user = os.getenv("EMAIL_USERNAME", "bindumurthy98@gmail.com")
        self.smtp_password = os.getenv("EMAIL_PASSWORD")
        self.from_email = self.smtp_user
        self.app_url = os.getenv("APP_URL", "http://localhost:3000")
        self.enabled = os.getenv("EMAIL_ENABLED", "true").lower() == "true"
        
        print(f"📧 Email Service initialized:")
        print(f"   Host: {self.smtp_host}")
        print(f"   Port: {self.smtp_port}")
        print(f"   User: {self.smtp_user}")
        print(f"   Enabled: {self.enabled}")
    
    def send_email(
        self, 
        to_email: str, 
        subject: str, 
        body: str, 
        ticket_id: Optional[int] = None,
        cc: Optional[str] = None
    ) -> Dict:
        """Send email with proper formatting"""
        if not self.enabled:
            print(f"📧 Email disabled - would send to {to_email}: {subject}")
            return {"status": "disabled", "to": to_email, "subject": subject}
        
        if not self.smtp_user or not self.smtp_password:
            print(f"⚠️ SMTP credentials not configured - would send to {to_email}: {subject}")
            return {
                "status": "no_credentials", 
                "to": to_email, 
                "subject": subject,
                "message": "SMTP credentials not configured"
            }
        
        try:
            msg = MIMEMultipart("alternative")
            msg["From"] = self.from_email
            msg["To"] = to_email
            if cc:
                msg["Cc"] = cc
            msg["Subject"] = subject
            
            # HTML body with styling
            html_body = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body {{ font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #333; }}
                    .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
                    .header {{ background: linear-gradient(135deg, #3B82F6, #4F46E5); color: white; padding: 20px 25px; border-radius: 8px 8px 0 0; }}
                    .content {{ padding: 25px; background: #f9fafb; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; }}
                    .footer {{ padding: 15px 25px; background: #f3f4f6; border-radius: 0 0 8px 8px; font-size: 12px; color: #6B7280; text-align: center; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; border-bottom: 1px solid #e5e7eb; }}
                    .button {{ display: inline-block; padding: 10px 20px; background: #3B82F6; color: white; text-decoration: none; border-radius: 5px; }}
                    .ticket-detail {{ background: white; padding: 15px; border-radius: 5px; margin: 10px 0; border-left: 4px solid #3B82F6; }}
                    .priority-critical {{ border-left-color: #ef4444; }}
                    .priority-high {{ border-left-color: #f59e0b; }}
                    .priority-medium {{ border-left-color: #3B82F6; }}
                    .priority-low {{ border-left-color: #10b981; }}
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h2 style="margin: 0;">🎫 Ticket Management System</h2>
                    </div>
                    <div class="content">
                        {body}
                    </div>
                    <div class="footer">
                        <p>This is an automated message from the Ticket Management System.</p>
                        <p>© {datetime.now().year} All rights reserved.</p>
                        <p style="font-size: 10px; color: #9CA3AF;">If you received this email in error, please ignore it.</p>
                    </div>
                </div>
            </body>
            </html>
            """
            
            msg.attach(MIMEText(html_body, "html"))
            
            # Send email
            with smtplib.SMTP(self.smtp_host, self.smtp_port) as server:
                server.starttls()
                server.login(self.smtp_user, self.smtp_password)
                
                # Handle cc
                recipients = [to_email]
                if cc:
                    recipients.append(cc)
                
                server.send_message(msg)
            
            print(f"✅ Email sent to {to_email}: {subject}")
            return {"status": "sent", "to": to_email, "subject": subject}
            
        except Exception as e:
            print(f"❌ Email sending failed: {e}")
            return {"status": "failed", "to": to_email, "error": str(e)}
    
    def send_ticket_created_email(self, ticket_data: Dict, user_email: str) -> Dict:
        """Send ticket creation email"""
        body = f"""
        <h3>✅ Ticket Created Successfully</h3>
        <p>Your ticket has been created and is being processed.</p>
        
        <div class="ticket-detail priority-{ticket_data.get('priority', 'medium').lower()}">
            <p><strong>Ticket ID:</strong> #{ticket_data.get('id')}</p>
            <p><strong>Title:</strong> {ticket_data.get('issue_title')}</p>
            <p><strong>Department:</strong> {ticket_data.get('department')}</p>
            <p><strong>Project:</strong> {ticket_data.get('project')}</p>
            <p><strong>Priority:</strong> {ticket_data.get('priority')}</p>
            <p><strong>Status:</strong> Pending</p>
        </div>
        
        <p><strong>Description:</strong></p>
        <p style="background: white; padding: 10px; border-radius: 5px;">{ticket_data.get('description')}</p>
        
        <p>You can track the progress of your ticket here:</p>
        <a href="{self.app_url}/tickets/{ticket_data.get('id')}" class="button">View Ticket</a>
        
        <p style="margin-top: 20px; font-size: 14px; color: #6B7280;">
            <strong>Assigned to:</strong> {ticket_data.get('assigned_to', 'Awaiting assignment')}
        </p>
        """
        
        return self.send_email(
            to_email=user_email,
            subject=f"Ticket #{ticket_data.get('id')} Created: {ticket_data.get('issue_title')}",
            body=body,
            ticket_id=ticket_data.get('id')
        )
    
    def send_ticket_assigned_email(self, ticket_data: Dict, engineer_email: str) -> Dict:
        """Send ticket assignment email"""
        body = f"""
        <h3>📋 New Ticket Assigned to You</h3>
        <p>A new ticket has been assigned to you. Please review and take action.</p>
        
        <div class="ticket-detail priority-{ticket_data.get('priority', 'medium').lower()}">
            <p><strong>Ticket ID:</strong> #{ticket_data.get('id')}</p>
            <p><strong>Title:</strong> {ticket_data.get('issue_title')}</p>
            <p><strong>Department:</strong> {ticket_data.get('department')}</p>
            <p><strong>Project:</strong> {ticket_data.get('project')}</p>
            <p><strong>Priority:</strong> {ticket_data.get('priority')}</p>
            <p><strong>Status:</strong> Pending</p>
        </div>
        
        <p><strong>Description:</strong></p>
        <p style="background: white; padding: 10px; border-radius: 5px;">{ticket_data.get('description')}</p>
        
        <p style="margin-top: 10px;">Please work on this ticket at your earliest convenience.</p>
        
        <a href="{self.app_url}/tickets/{ticket_data.get('id')}" class="button">View & Work on Ticket</a>
        """
        
        return self.send_email(
            to_email=engineer_email,
            subject=f"Ticket #{ticket_data.get('id')} Assigned: {ticket_data.get('issue_title')}",
            body=body,
            ticket_id=ticket_data.get('id')
        )