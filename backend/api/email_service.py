"""SMTP email alert service for crisis notifications."""

import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart


def send_email_alert(to_email: str, user_name: str, risk_level: str, user_statement: str, caregiver_action: str):
    """Send an HTML crisis alert email to the caregiver."""
    smtp_server = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", 465))
    smtp_from = os.environ.get("SMTP_FROM_ADDRESS", "")
    smtp_pass = os.environ.get("SMTP_PASSWORD", "")

    if not smtp_from or not smtp_pass:
        print("[SMTP Dispatch]: Skipped (missing SMTP credentials)")
        return

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"CRISIS ALERT: Recovery Crisis Triggered by {user_name} [{risk_level}]"
        msg["From"] = smtp_from
        msg["To"] = to_email

        body_html = f"""
        <html>
        <body style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 20px;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #1e293b; border-radius: 12px; padding: 24px; border: 1px solid #334155;">
                <h2 style="color: #f43f5e; margin-top: 0;">BridgeWay Crisis Alert Notification</h2>
                <p style="color: #e2e8f0;">Hello,</p>
                <p style="color: #cbd5e1;"><strong>{user_name}</strong> has triggered a crisis alert via the <strong>BridgeWay Recovery Engine</strong>.</p>

                <div style="background-color: #0f172a; border-left: 4px solid #f43f5e; padding: 12px; margin: 16px 0; border-radius: 4px;">
                    <p style="margin: 0; color: #cbd5e1;"><strong>Urgency Level:</strong> <span style="color: #f43f5e; font-weight: bold;">{risk_level}</span></p>
                    <p style="margin: 8px 0 0 0; color: #e2e8f0;"><em>"{user_statement}"</em></p>
                </div>

                <div style="background-color: #0d948820; border: 1px solid #0d948880; padding: 14px; border-radius: 8px; margin: 16px 0;">
                    <h4 style="color: #2dd4bf; margin: 0 0 6px 0;">Suggested Caregiver Action:</h4>
                    <p style="margin: 0; color: #f1f5f9;">{caregiver_action}</p>
                </div>

                <p style="font-size: 12px; color: #94a3b8; margin-top: 24px;">This is an automated alert from BridgeWay Dual-Portal Engine.</p>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(body_html, "html"))

        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_server, smtp_port) as server:
                server.login(smtp_from, smtp_pass)
                server.sendmail(smtp_from, to_email, msg.as_string())
        else:
            with smtplib.SMTP(smtp_server, smtp_port) as server:
                server.starttls()
                server.login(smtp_from, smtp_pass)
                server.sendmail(smtp_from, to_email, msg.as_string())

        print(f"[SMTP Dispatch Success]: Email sent to {to_email}")
    except Exception as e:
        print(f"[SMTP Dispatch Error]: {e}")
