import logging
import smtplib
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional, Dict, Any
from app.core.config import settings

logger = logging.getLogger("vexplore.email")

LAST_EMAIL_STATUS: Dict[str, Any] = {}


def _portal_url(path_suffix: str = "") -> str:
    base = (settings.APP_BASE_URL or "https://costsheet.autoriders.download").rstrip("/")
    if not path_suffix:
        return base
    return f"{base}{path_suffix}"


def get_email_diagnostics() -> Dict[str, Any]:
    smtp_host = (settings.SMTP_HOST or "").strip()
    smtp_user = (settings.SMTP_USER or "").strip()
    smtp_pwd = (settings.SMTP_PASSWORD or "").strip()
    from_email = (settings.EMAILS_FROM_EMAIL or smtp_user or "").strip()
    use_ssl = bool(settings.SMTP_USE_SSL or settings.SMTP_PORT == 465)

    return {
        "configured": bool(smtp_host and smtp_user and smtp_pwd),
        "smtp_host": smtp_host or None,
        "smtp_port": settings.SMTP_PORT,
        "use_ssl": use_ssl,
        "smtp_user": smtp_user or None,
        "smtp_password_set": bool(smtp_pwd),
        "from_email": from_email or None,
        "from_name": settings.EMAILS_FROM_NAME,
        "app_base_url": settings.APP_BASE_URL,
        "last_delivery": LAST_EMAIL_STATUS or None,
    }


def send_notification_email(
    recipient_email: str,
    subject: str,
    message_body: str,
    html_content: Optional[str] = None
) -> Dict[str, Any]:
    """
    Sends an automated email using the single configured official application email account.
    Handles SMTP errors safely so DB state transitions (approvals, password resets) are never lost.
    """
    global LAST_EMAIL_STATUS

    smtp_host = (settings.SMTP_HOST or "").strip()
    smtp_user = (settings.SMTP_USER or "").strip()
    smtp_pwd = (settings.SMTP_PASSWORD or "").strip()
    from_address = (settings.EMAILS_FROM_EMAIL or smtp_user or "noreply@localhost").strip()
    from_name = (settings.EMAILS_FROM_NAME or "V-Explore Cost Sheet Portal").strip()
    full_from = f"{from_name} <{from_address}>" if from_address else from_name
    use_ssl = bool(settings.SMTP_USE_SSL or settings.SMTP_PORT == 465)

    print(f"[EMAIL] Attempt -> To: {recipient_email} | From: {full_from} | Subject: {subject}", flush=True)

    if not (smtp_host and smtp_user and smtp_pwd):
        msg_info = "SMTP credentials missing (check SMTP_HOST, SMTP_USER, SMTP_PASSWORD in backend/.env)"
        print(f"[EMAIL] SKIPPED: {msg_info}", flush=True)
        logger.warning(msg_info)
        res = {"sent": False, "mode": "logged", "error": msg_info, "to": recipient_email, "at": datetime.utcnow().isoformat()}
        LAST_EMAIL_STATUS = res
        return res

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = full_from
        msg["To"] = recipient_email

        msg.attach(MIMEText(message_body, "plain", "utf-8"))
        if html_content:
            msg.attach(MIMEText(html_content, "html", "utf-8"))

        if use_ssl:
            with smtplib.SMTP_SSL(smtp_host, settings.SMTP_PORT, timeout=20) as server:
                server.login(smtp_user, smtp_pwd)
                server.sendmail(from_address, [recipient_email], msg.as_string())
        else:
            with smtplib.SMTP(smtp_host, settings.SMTP_PORT, timeout=20) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(smtp_user, smtp_pwd)
                server.sendmail(from_address, [recipient_email], msg.as_string())

        print(f"[EMAIL] DELIVERED -> To: {recipient_email} via {smtp_host}:{settings.SMTP_PORT}", flush=True)
        res = {"sent": True, "mode": "smtp", "error": None, "to": recipient_email, "at": datetime.utcnow().isoformat()}
        LAST_EMAIL_STATUS = res
        return res
    except Exception as exc:
        err_text = f"{type(exc).__name__}: {exc}"
        print(f"[EMAIL] FAILED -> To: {recipient_email} | {err_text}", flush=True)
        logger.error(f"SMTP delivery failed for {recipient_email}: {err_text}")
        res = {"sent": False, "mode": "failed", "error": err_text, "to": recipient_email, "at": datetime.utcnow().isoformat()}
        LAST_EMAIL_STATUS = res
        return res


def send_password_reset_code_email(
    recipient_email: str,
    full_name: str,
    code: str,
    expires_minutes: int = 10
) -> Dict[str, Any]:
    subject = "Password Recovery Verification Code – V-Explore Cost Sheet Portal"
    plain_text = (
        f"Hello {full_name},\n\n"
        f"We received a request to reset your password for the V-Explore Travel Cost Sheet Portal.\n\n"
        f"Your single-use verification code is: {code}\n"
        f"This code expires in {expires_minutes} minutes.\n\n"
        f"If you did not request a password reset, you can safely ignore this email.\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF8F5; padding: 24px;">
      <div style="background: #FFFFFF; padding: 28px; border-radius: 14px; border: 1px solid #EEE9DF; max-width: 540px; margin: auto;">
        <span style="background: #FEF3C7; color: #92400E; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Security · Password Recovery</span>
        <h2 style="color: #10264B; margin-top: 14px; margin-bottom: 8px;">Verification Code</h2>
        <p style="color: #475569; font-size: 14px; line-height: 1.5;">
          Hello <strong>{full_name}</strong>, use the verification code below to reset your portal password.
        </p>
        <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0;">
          <span style="font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #10264B;">{code}</span>
        </div>
        <p style="color: #B45309; font-size: 13px; font-weight: 600;">
          Valid for {expires_minutes} minutes · Single-use only
        </p>
        <p style="color: #64748B; font-size: 12px; margin-top: 16px;">
          If you did not initiate this request, please ignore this message. Your existing password remains unchanged.
        </p>
      </div>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)


def send_pending_review_alert(
    recipient_email: str,
    trip_id: int,
    trip_name: str,
    operator_name: str,
    operator_email: str,
    grand_total: float,
    destination: str = "",
    duration_text: str = "",
    submitted_at_str: str = "",
) -> Dict[str, Any]:
    review_link = _portal_url(f"/?trip_id={trip_id}&view=approval")
    subject = f"Approval Required – Trip Cost Estimation – {trip_name}"
    plain_text = (
        f"Hello Super Admin,\n\n"
        f"An operator has submitted a trip cost estimation for your approval.\n\n"
        f"• Trip Name: {trip_name}\n"
        f"• Trip ID: #{trip_id}\n"
        f"• Requested By: {operator_name} ({operator_email})\n"
        f"• Destination / Duration: {destination or 'N/A'} ({duration_text or 'N/A'})\n"
        f"• Quoted Grand Total: INR {grand_total:,.2f}\n"
        f"• Submitted At: {submitted_at_str}\n\n"
        f"Review and approve/request changes in the portal:\n{review_link}\n\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF8F5; padding: 24px;">
      <div style="background: #FFFFFF; padding: 28px; border-radius: 14px; border: 1px solid #EEE9DF; max-width: 580px; margin: auto;">
        <span style="background: #FEF3C7; color: #92400E; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Approval Required</span>
        <h2 style="color: #10264B; margin-top: 12px; margin-bottom: 4px;">{trip_name} <span style="color: #64748B; font-size: 14px; font-weight: 600;">(#{trip_id})</span></h2>
        <p style="color: #475569; font-size: 14px; margin-top: 0;">Requested by <strong>{operator_name}</strong> ({operator_email})</p>
        <table style="width: 100%; border-collapse: collapse; margin: 18px 0; background: #F8FAFC; border-radius: 10px; font-size: 13px;">
          <tr><td style="padding: 10px 14px; color: #64748B; border-bottom: 1px solid #E2E8F0;">Destination &amp; Duration</td><td style="padding: 10px 14px; font-weight: 700; text-align: right; border-bottom: 1px solid #E2E8F0;">{destination or 'N/A'} · {duration_text or 'N/A'}</td></tr>
          <tr><td style="padding: 10px 14px; color: #64748B; border-bottom: 1px solid #E2E8F0;">Submission Time</td><td style="padding: 10px 14px; font-weight: 600; text-align: right; border-bottom: 1px solid #E2E8F0;">{submitted_at_str}</td></tr>
          <tr><td style="padding: 10px 14px; color: #64748B;">Quoted Package Total</td><td style="padding: 10px 14px; font-weight: 800; color: #047857; text-align: right; font-size: 15px;">₹{grand_total:,.2f}</td></tr>
        </table>
        <div style="text-align: center; margin-top: 22px;">
          <a href="{review_link}" style="display: inline-block; background: #FACC15; color: #1E293B; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px; text-decoration: none;">Review Trip Cost Sheet</a>
        </div>
        <p style="font-size: 11px; color: #94A3B8; margin-top: 18px; text-align: center;">Authentication is required when opening the review link.</p>
      </div>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)


def send_changes_requested_alert(
    recipient_email: str,
    trip_id: int,
    trip_name: str,
    approver_name: str,
    comment: str,
    reviewed_at_str: str = ""
) -> Dict[str, Any]:
    edit_link = _portal_url(f"/?trip_id={trip_id}")
    subject = f"Approval Update – {trip_name}"
    plain_text = (
        f"Hello,\n\n"
        f"Changes have been requested on your travel cost sheet '{trip_name}' (Trip ID: #{trip_id}) by {approver_name}.\n\n"
        f"Required Changes / Comments:\n\"{comment}\"\n\n"
        f"Reviewed At: {reviewed_at_str}\n\n"
        f"Reopen and edit the trip here:\n{edit_link}\n\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF8F5; padding: 24px;">
      <div style="background: #FFFFFF; padding: 28px; border-radius: 14px; border: 1px solid #EEE9DF; max-width: 580px; margin: auto;">
        <span style="background: #FEF3C7; color: #B45309; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Changes Requested</span>
        <h2 style="color: #10264B; margin-top: 12px; margin-bottom: 4px;">{trip_name} <span style="color: #64748B; font-size: 14px; font-weight: 600;">(#{trip_id})</span></h2>
        <p style="color: #475569; font-size: 14px; margin-top: 0;">Reviewed by <strong>{approver_name}</strong> · {reviewed_at_str}</p>
        <div style="background: #FFFBEB; border-left: 4px solid #F59E0B; padding: 14px; margin: 16px 0; color: #92400E; font-size: 14px; border-radius: 6px;">
          <strong>Super Admin Comments:</strong><br/>
          "{comment}"
        </div>
        <p style="font-size: 13px; color: #64748B;">Please update the cost sheet based on these remarks and click <strong>Request Approval</strong> again when ready.</p>
        <div style="text-align: center; margin-top: 20px;">
          <a href="{edit_link}" style="display: inline-block; background: #FACC15; color: #1E293B; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px; text-decoration: none;">Reopen &amp; Edit Trip</a>
        </div>
      </div>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)


def send_approved_alert(
    recipient_email: str,
    trip_id: int,
    trip_name: str,
    approver_name: str,
    grand_total: float,
    reviewed_at_str: str = ""
) -> Dict[str, Any]:
    trip_link = _portal_url(f"/?trip_id={trip_id}")
    subject = f"Approval Update – {trip_name}"
    plain_text = (
        f"Hello,\n\n"
        f"Your travel cost sheet '{trip_name}' (Trip ID: #{trip_id}) has been APPROVED by {approver_name}.\n"
        f"Final Package Total: INR {grand_total:,.2f}\n"
        f"Approved At: {reviewed_at_str}\n\n"
        f"Open the approved trip in the portal:\n{trip_link}\n\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF8F5; padding: 24px;">
      <div style="background: #FFFFFF; padding: 28px; border-radius: 14px; border: 1px solid #EEE9DF; max-width: 580px; margin: auto;">
        <span style="background: #D1FAE5; color: #065F46; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Approved</span>
        <h2 style="color: #10264B; margin-top: 12px; margin-bottom: 4px;">{trip_name} <span style="color: #64748B; font-size: 14px; font-weight: 600;">(#{trip_id})</span></h2>
        <p style="color: #475569; font-size: 14px; margin-top: 0;">Approved by <strong>{approver_name}</strong> · {reviewed_at_str}</p>
        <p style="font-size: 16px; font-weight: bold; color: #047857; margin: 16px 0;">Final Package Total: ₹{grand_total:,.2f}</p>
        <p style="font-size: 13px; color: #64748B;">This cost sheet is now marked as Approved and ready for Excel export and client delivery.</p>
        <div style="text-align: center; margin-top: 20px;">
          <a href="{trip_link}" style="display: inline-block; background: #10264B; color: #FFFFFF; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px; text-decoration: none;">Open Trip</a>
        </div>
      </div>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)


def send_user_welcome_alert(recipient_email: str, full_name: str, user_type: str = "operator") -> Dict[str, Any]:
    is_admin = user_type == "super_admin"
    type_label = "Super Admin" if is_admin else "Operator"
    subject = f"V-Explore Cost Sheet Portal Account Created ({type_label})"
    plain_text = (
        f"Hello {full_name},\n\n"
        f"Your {type_label} account on the V-Explore Travel Cost Sheet Portal has been created.\n"
        f"Login Email ID: {recipient_email}\n"
        f"Portal URL: {_portal_url()}\n\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF8F5; padding: 24px;">
      <div style="background: #FFFFFF; padding: 28px; border-radius: 14px; border: 1px solid #EEE9DF; max-width: 540px; margin: auto;">
        <span style="background: #E0E7FF; color: #3730A3; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Account Created</span>
        <h2 style="color: #10264B; margin-top: 12px;">Welcome to V-Explore</h2>
        <p style="color: #475569; font-size: 14px;">Hello <strong>{full_name}</strong>, your <strong>{type_label}</strong> portal account is ready.</p>
        <p style="color: #1E293B; font-size: 13px;"><strong>Login ID:</strong> {recipient_email}</p>
        <div style="text-align: center; margin-top: 20px;">
          <a href="{_portal_url()}" style="display: inline-block; background: #FACC15; color: #1E293B; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px; text-decoration: none;">Sign In to Portal</a>
        </div>
      </div>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)
