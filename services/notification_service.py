import smtplib
import json
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from typing import List, Dict, Optional
import os
import requests

from config.database import db_config

class NotificationService:
    def __init__(self):
        self.email_config = {
            'smtp_server': os.getenv('SMTP_SERVER', 'smtp.gmail.com'),
            'smtp_port': int(os.getenv('SMTP_PORT', '587')),
            'email': os.getenv('NOTIFICATION_EMAIL'),
            'password': os.getenv('NOTIFICATION_EMAIL_PASSWORD')
        }
        self.webhook_url = os.getenv('SLACK_WEBHOOK_URL')
    
    def send_email_alert(self, recipient: str, subject: str, message: str, alert_data: Dict) -> bool:
        """Send email alert"""
        try:
            if not self.email_config['email'] or not self.email_config['password']:
                print("Email configuration not available")
                return False
            
            msg = MIMEMultipart()
            msg['From'] = self.email_config['email']
            msg['To'] = recipient
            msg['Subject'] = subject
            
            # Create HTML email body
            html_body = self.create_email_template(message, alert_data)
            msg.attach(MIMEText(html_body, 'html'))
            
            # Send email
            server = smtplib.SMTP(self.email_config['smtp_server'], self.email_config['smtp_port'])
            server.starttls()
            server.login(self.email_config['email'], self.email_config['password'])
            server.send_message(msg)
            server.quit()
            
            print(f"Email alert sent to {recipient}")
            return True
            
        except Exception as e:
            print(f"Error sending email alert: {e}")
            return False
    
    def send_slack_notification(self, message: str, alert_data: Dict) -> bool:
        """Send Slack notification"""
        try:
            if not self.webhook_url:
                print("Slack webhook URL not configured")
                return False
            
            # Create Slack message payload
            payload = {
                "text": f"🚨 Air Quality Alert",
                "attachments": [
                    {
                        "color": self.get_alert_color(alert_data.get('severity', 'medium')),
                        "fields": [
                            {
                                "title": "Location",
                                "value": alert_data.get('location', 'Unknown'),
                                "short": True
                            },
                            {
                                "title": "AQI",
                                "value": str(alert_data.get('aqi', 'N/A')),
                                "short": True
                            },
                            {
                                "title": "Risk Level",
                                "value": alert_data.get('risk_level', 'Unknown'),
                                "short": True
                            },
                            {
                                "title": "Message",
                                "value": message,
                                "short": False
                            }
                        ],
                        "footer": "Air Quality Monitor",
                        "ts": int(datetime.now().timestamp())
                    }
                ]
            }
            
            response = requests.post(self.webhook_url, json=payload)
            response.raise_for_status()
            
            print("Slack notification sent successfully")
            return True
            
        except Exception as e:
            print(f"Error sending Slack notification: {e}")
            return False
    
    def create_email_template(self, message: str, alert_data: Dict) -> str:
        """Create HTML email template"""
        return f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }}
                .container {{ max-width: 600px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }}
                .header {{ background-color: #1f2937; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center; }}
                .alert-high {{ border-left: 4px solid #ef4444; }}
                .alert-medium {{ border-left: 4px solid #f59e0b; }}
                .alert-low {{ border-left: 4px solid #10b981; }}
                .content {{ padding: 20px; }}
                .data-grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 20px 0; }}
                .data-item {{ background-color: #f9fafb; padding: 10px; border-radius: 4px; }}
                .footer {{ text-align: center; color: #6b7280; font-size: 12px; margin-top: 20px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🌬️ Air Quality Alert</h1>
                    <p>Smart Cities Air Quality Monitor</p>
                </div>
                <div class="content alert-{alert_data.get('severity', 'medium')}">
                    <h2>{alert_data.get('title', 'Air Quality Alert')}</h2>
                    <p><strong>Location:</strong> {alert_data.get('location', 'Unknown')}</p>
                    <p><strong>Time:</strong> {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}</p>
                    
                    <div class="data-grid">
                        <div class="data-item">
                            <strong>AQI</strong><br>
                            {alert_data.get('aqi', 'N/A')}
                        </div>
                        <div class="data-item">
                            <strong>Risk Level</strong><br>
                            {alert_data.get('risk_level', 'Unknown')}
                        </div>
                        <div class="data-item">
                            <strong>PM2.5</strong><br>
                            {alert_data.get('pm25', 'N/A')} μg/m³
                        </div>
                        <div class="data-item">
                            <strong>PM10</strong><br>
                            {alert_data.get('pm10', 'N/A')} μg/m³
                        </div>
                    </div>
                    
                    <div style="background-color: #fef3c7; padding: 15px; border-radius: 4px; margin: 20px 0;">
                        <strong>Alert Message:</strong><br>
                        {message}
                    </div>
                    
                    <h3>Health Recommendations:</h3>
                    <ul>
                        {"".join([f"<li>{rec}</li>" for rec in alert_data.get('recommendations', [])])}
                    </ul>
                </div>
                <div class="footer">
                    <p>This is an automated alert from the Smart Cities Air Quality Monitoring System</p>
                </div>
            </div>
        </body>
        </html>
        """
    
    def get_alert_color(self, severity: str) -> str:
        """Get color for alert based on severity"""
        colors = {
            'high': 'danger',
            'medium': 'warning',
            'low': 'good'
        }
        return colors.get(severity, 'warning')
    
    def store_notification_log(self, notification_type: str, recipient: str, message: str, success: bool):
        """Store notification log in database"""
        try:
            db = db_config.connect()
            notifications_collection = db['notifications']
            
            log_entry = {
                'type': notification_type,
                'recipient': recipient,
                'message': message,
                'success': success,
                'timestamp': datetime.now()
            }
            
            notifications_collection.insert_one(log_entry)
            
        except Exception as e:
            print(f"Error storing notification log: {e}")
    
    def send_alert_notification(self, alert_data: Dict, recipients: List[str] = None):
        """Send alert notification via multiple channels"""
        if not recipients:
            recipients = []
        
        message = alert_data.get('message', 'Air quality alert')
        subject = f"Air Quality Alert - {alert_data.get('location', 'Unknown Location')}"
        
        # Send email notifications
        for recipient in recipients:
            success = self.send_email_alert(recipient, subject, message, alert_data)
            self.store_notification_log('email', recipient, message, success)
        
        # Send Slack notification
        slack_success = self.send_slack_notification(message, alert_data)
        self.store_notification_log('slack', 'team-channel', message, slack_success)

# Service instance
notification_service = NotificationService()
