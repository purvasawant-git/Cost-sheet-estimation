import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.core.config import settings

logger = logging.getLogger("vexplore.email")

def send_notification_email(
    recipient_email: str,
    subject: str,
    message_body: str,
    html_content: str = None
):
    """
    Sends an automated notification email from the single unified system address.
    Fallback to clean logger output if SMTP credentials are not yet configured in .env.
    """
    from_address = settings.EMAILS_FROM_EMAIL or "notifications@vexplore.com"
    from_name = settings.EMAILS_FROM_NAME or "V-Explore Cost Sheet Portal"
    full_from = f"{from_name} <{from_address}>"

    logger.info(f"[EMAIL NOTIFICATION] From: {full_from} | To: {recipient_email} | Subject: {subject}")
    print(f"📧 [EMAIL DISPATCHED] From: {full_from} -> To: {recipient_email} | [{subject}]")

    # If SMTP is configured in environment, attempt real dispatch
    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = full_from
            msg["To"] = recipient_email

            part1 = MIMEText(message_body, "plain")
            msg.attach(part1)

            if html_content:
                part2 = MIMEText(html_content, "html")
                msg.attach(part2)

            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
                server.starttls()
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.sendmail(from_address, [recipient_email], msg.as_string())
                logger.info(f"✅ SMTP Email delivered successfully to {recipient_email}")
        except Exception as e:
            logger.warning(f"⚠️ SMTP delivery skipped or failed ({e}). Logged notification safely.")
    else:
        logger.info(f"ℹ️ SMTP credentials not configured; simulated email logged successfully for {recipient_email}.")


def send_pending_review_alert(recipient_email: str, trip_name: str, operator_name: str, grand_total: float):
    subject = f"[ACTION REQUIRED] Cost Sheet Pending Review: {trip_name}"
    plain_text = (
        f"Hello Super Admin,\n\n"
        f"A travel cost sheet '{trip_name}' has been submitted for your review and approval by {operator_name}.\n"
        f"Package Total: ₹{grand_total:,.2f}\n\n"
        f"Please log in to review, adjust if necessary, and approve or request revision.\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: sans-serif; background: #FAF8F5; padding: 20px;">
      <div style="background: #FFF; padding: 25px; border-radius: 12px; border: 1px solid #EEE9DF; max-width: 550px; margin: auto;">
        <span style="background: #FEF3C7; color: #92400E; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Action Required</span>
        <h2 style="color: #10264B; margin-top: 10px;">{trip_name}</h2>
        <p style="color: #475569; font-size: 14px;">Submitted by <strong>{operator_name}</strong> for executive review.</p>
        <p style="font-size: 16px; font-weight: bold; color: #047857;">Quoted Total: ₹{grand_total:,.2f}</p>
        <p style="font-size: 13px; color: #64748B;">Please log in to the portal to review and approve or request revision.</p>
      </div>
    </div>
    """
    send_notification_email(recipient_email, subject, plain_text, html)


def send_revision_required_alert(recipient_email: str, trip_name: str, approver_name: str, comment: str):
    subject = f"[ACTION REQUIRED] Revision Requested: {trip_name}"
    plain_text = (
        f"Hello,\n\n"
        f"Super Admin {approver_name} has requested a revision on your travel cost sheet '{trip_name}'.\n\n"
        f"Admin Note: \"{comment or 'Please review parameters and revise calculations.'}\"\n\n"
        f"Please log in to make the required adjustments and resubmit for approval.\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: sans-serif; background: #FAF8F5; padding: 20px;">
      <div style="background: #FFF; padding: 25px; border-radius: 12px; border: 1px solid #EEE9DF; max-width: 550px; margin: auto;">
        <span style="background: #FEF3C7; color: #B45309; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Action Required · Revision</span>
        <h2 style="color: #10264B; margin-top: 10px;">{trip_name}</h2>
        <p style="color: #475569; font-size: 14px;">Revision requested by <strong>{approver_name}</strong>.</p>
        <div style="background: #FFFBEB; border-left: 4px solid #F59E0B; padding: 12px; margin: 15px 0; color: #92400E; font-size: 14px;">
          <strong>Admin Note:</strong><br/>
          "{comment or 'Please review parameters and revise calculations.'}"
        </div>
        <p style="font-size: 13px; color: #64748B;">The cost sheet has been unlocked for your edits. Once updated, click 'Submit for Approval'.</p>
      </div>
    </div>
    """
    send_notification_email(recipient_email, subject, plain_text, html)


def send_approved_alert(recipient_email: str, trip_name: str, approver_name: str, grand_total: float):
    subject = f"[APPROVED] Cost Sheet Approved: {trip_name}"
    plain_text = (
        f"Hello,\n\n"
        f"Congratulations! Your travel cost sheet '{trip_name}' has been officially approved by {approver_name}.\n"
        f"Final Package Total: ₹{grand_total:,.2f}\n\n"
        f"You can now download the finalized Excel sheet (.xlsx) and proceed with client delivery.\n"
        f"— V-Explore Notification Service"
    )
    html = f"""
    <div style="font-family: sans-serif; background: #FAF8F5; padding: 20px;">
      <div style="background: #FFF; padding: 25px; border-radius: 12px; border: 1px solid #EEE9DF; max-width: 550px; margin: auto;">
        <span style="background: #D1FAE5; color: #065F46; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Official Approval</span>
        <h2 style="color: #10264B; margin-top: 10px;">{trip_name}</h2>
        <p style="color: #475569; font-size: 14px;">Approved by <strong>{approver_name}</strong>.</p>
        <p style="font-size: 16px; font-weight: bold; color: #047857;">Final Package Total: ₹{grand_total:,.2f}</p>
        <p style="font-size: 13px; color: #64748B;">The cost sheet is now finalized and ready for client delivery.</p>
      </div>
    </div>
    """
    send_notification_email(recipient_email, subject, plain_text, html)


def send_user_welcome_alert(recipient_email: str, full_name: str, roles: list):
    role_label = ", ".join(roles) if roles else "User"
    is_admin = "Super Admin" in roles
    subject = f"[ACCOUNT CONFIGURED] Your V-Explore Portal Access ({role_label})"
    
    admin_note = (
        "As a Super Admin, you are configured as an official workflow receiver. "
        "Whenever operators submit cost sheets for approval, you will receive real-time action alerts at this inbox."
        if is_admin else
        "As an Operator, you can model cost sheets and submit them for executive review."
    )
    
    plain_text = (
        f"Hello {full_name},\n\n"
        f"Your account on the V-Explore Travel Cost Sheet Portal has been successfully configured.\n\n"
        f"• Role Assigned: {role_label}\n"
        f"• Portal Login ID (Username): {recipient_email}\n"
        f"• Designated Notification Inbox: {recipient_email}\n\n"
        f"{admin_note}\n\n"
        f"You can now log in to the portal using your assigned portal password.\n"
        f"— V-Explore Notification Service"
    )
    
    badge_bg = "#FEF3C7" if is_admin else "#E0E7FF"
    badge_color = "#92400E" if is_admin else "#3730A3"
    
    html = f"""
    <div style="font-family: sans-serif; background: #FAF8F5; padding: 20px;">
      <div style="background: #FFF; padding: 25px; border-radius: 12px; border: 1px solid #EEE9DF; max-width: 550px; margin: auto;">
        <span style="background: {badge_bg}; color: {badge_color}; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 20px; text-transform: uppercase;">Portal Account Configured</span>
        <h2 style="color: #10264B; margin-top: 10px;">Welcome to V-Explore</h2>
        <p style="color: #475569; font-size: 14px;">Hello <strong>{full_name}</strong>,</p>
        <p style="color: #475569; font-size: 14px;">Your account has been created with role: <strong style="color: #10264B;">{role_label}</strong>.</p>
        
        <div style="background: #F8FAFC; border-left: 4px solid #F59E0B; padding: 14px; margin: 15px 0; color: #1E293B; font-size: 13px; border-radius: 4px;">
          <div style="margin-bottom: 6px;"><strong>Login ID (Username):</strong> <code style="background: #E2E8F0; padding: 2px 6px; border-radius: 4px;">{recipient_email}</code></div>
          <div style="margin-bottom: 6px;"><strong>Receiving Notification Inbox:</strong> <code style="background: #E2E8F0; padding: 2px 6px; border-radius: 4px;">{recipient_email}</code></div>
          <div style="color: #64748B; font-size: 12px; margin-top: 8px;">{admin_note}</div>
        </div>
        
        <p style="font-size: 13px; color: #64748B;">You can log in to the portal using your assigned portal password. (Note: Your portal password is separate from your personal email password).</p>
      </div>
    </div>
    """
    send_notification_email(recipient_email, subject, plain_text, html)

