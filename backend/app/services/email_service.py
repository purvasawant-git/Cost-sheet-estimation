import logging
import html as html_lib
import smtplib
import uuid
from contextvars import ContextVar
from datetime import datetime
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formatdate
from typing import Optional, Dict, Any, List
from urllib.parse import urlparse
from app.core.config import settings

logger = logging.getLogger("vexplore.email")

LAST_EMAIL_STATUS: Dict[str, Any] = {}
_PENDING_EMAIL_HEADERS: ContextVar[Optional[Dict[str, str]]] = ContextVar("_PENDING_EMAIL_HEADERS", default=None)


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
        msg["Date"] = formatdate(localtime=True)

        extra_headers = _PENDING_EMAIL_HEADERS.get()
        if extra_headers:
            for hdr_name, hdr_val in extra_headers.items():
                if hdr_val:
                    msg[hdr_name] = hdr_val
        if "Message-ID" not in msg:
            domain = urlparse(_portal_url()).hostname or "costsheet.autoriders.download"
            msg["Message-ID"] = f"<{uuid.uuid4().hex}@{domain}>"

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
        f"This is an autogenerated email. Please do not respond.\n"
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
        <p style="font-size: 11px; color: #94A3B8; margin-top: 16px; text-align: center;">
          This is an autogenerated email. Please do not respond.
        </p>
      </div>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)


def _fmt_inr(value: float, dash_if_zero: bool = False) -> str:
    """Format a numeric amount using Indian comma grouping (e.g. 42,19,791.00)."""
    num = float(value or 0.0)
    if dash_if_zero and abs(num) < 0.005:
        return "-"
    sign = "-" if num < 0 else ""
    num = abs(num)
    whole, dec = f"{num:.2f}".split(".")
    if len(whole) <= 3:
        grouped = whole
    else:
        last3 = whole[-3:]
        rest = whole[:-3]
        parts = []
        while len(rest) > 2:
            parts.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.insert(0, rest)
        grouped = ",".join(parts) + "," + last3
    return f"{sign}{grouped}.{dec}"


def _build_consolidation_groups(fs: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Build grouped Financial Consolidation rows (without Basis/Note column) matching the email layout."""
    if not fs:
        return []
    paying = int(fs.get("paying_count") or 0)
    is_inst = bool(fs.get("is_institute", True))
    is_dom = bool(fs.get("is_domestic", False))

    def per_pax(total_val: float, dash_if_zero: bool = False) -> str:
        if paying <= 0:
            return "-"
        if dash_if_zero and abs(float(total_val or 0.0)) < 0.005:
            return "-"
        return _fmt_inr(float(total_val or 0.0) / paying)

    direct_inr = float(fs.get("direct_costs_inr") or 0.0)
    overheads = float(fs.get("overheads_cost") or 0.0)
    subtotal = float(fs.get("subtotal") or 0.0)
    margin_pct = float(fs.get("margin_percentage") or 0.0)
    margin_amt = float(fs.get("margin_amount") or 0.0)
    before_tax = float(fs.get("total_before_tax") or 0.0)
    gst_pct = float(fs.get("gst_percentage") or 0.0)
    gst_amt = float(fs.get("gst_amount") or 0.0)
    tcs_pct = float(fs.get("tcs_percentage") or 0.0)
    tcs_amt = float(fs.get("tcs_amount") or 0.0)
    grand_total = float(fs.get("grand_total") or 0.0)
    cpp_before = float(fs.get("cost_per_pax_before_tax") or 0.0)
    cpp_after = float(fs.get("cost_per_pax_after_tax") or 0.0)
    net_profit = float(fs.get("net_profit") or 0.0)

    return [
        {
            "heading": "DIRECT & OVERHEAD COSTS",
            "rows": [
                {"label": "Total Direct Costs", "rate": "-", "total": _fmt_inr(direct_inr), "per_pax": per_pax(direct_inr), "highlight": False},
                {"label": "Operational Overheads", "rate": "-", "total": _fmt_inr(overheads, dash_if_zero=True), "per_pax": per_pax(overheads, dash_if_zero=True), "highlight": False},
                {"label": "Subtotal (Net Cost)", "rate": "-", "total": _fmt_inr(subtotal), "per_pax": per_pax(subtotal), "highlight": False},
            ],
        },
        {
            "heading": "MARGIN",
            "rows": [
                {"label": "Company Margin", "rate": f"{margin_pct:.2f}%", "total": _fmt_inr(margin_amt), "per_pax": per_pax(margin_amt), "highlight": False, "rate_blue": True},
                {"label": "Total Before Tax (Quoted Cost)", "rate": "-", "total": _fmt_inr(before_tax), "per_pax": per_pax(before_tax), "highlight": True},
            ],
        },
        {
            "heading": "TAXES",
            "rows": [
                {"label": "Goods & Services Tax (GST)", "rate": f"{gst_pct:.2f}%", "total": _fmt_inr(gst_amt), "per_pax": per_pax(gst_amt), "highlight": False, "rate_blue": True},
                {"label": "Tax Collected at Source (TCS)", "rate": "0.00%" if is_dom else f"{tcs_pct:.2f}%", "total": _fmt_inr(tcs_amt, dash_if_zero=is_dom), "per_pax": per_pax(tcs_amt, dash_if_zero=is_dom), "highlight": False, "rate_blue": not is_dom},
                {"label": "GRAND TOTAL", "rate": "-", "total": _fmt_inr(grand_total), "per_pax": per_pax(grand_total), "highlight": True},
            ],
        },
        {
            "heading": "PER STUDENT & PROFIT" if is_inst else "PER PAYING PAX & PROFIT",
            "rows": [
                {"label": "Total Paying Students" if is_inst else "Total Paying Pax", "rate": "-", "total": str(paying), "per_pax": "-", "highlight": False},
                {"label": "Cost Per Student (Before Margin & Tax)" if is_inst else "Cost Per Paying Pax (Before Margin & Tax)", "rate": "-", "total": _fmt_inr(subtotal), "per_pax": _fmt_inr(cpp_before), "highlight": True},
                {"label": "Final Price Per Student (After Tax)" if is_inst else "Final Price Per Paying Pax (After Tax)", "rate": "-", "total": _fmt_inr(grand_total), "per_pax": _fmt_inr(cpp_after), "highlight": True},
                {"label": "Net Profit / Margin Realized", "rate": "-", "total": _fmt_inr(net_profit), "per_pax": per_pax(net_profit), "highlight": False},
            ],
        },
    ]


def _render_trip_email_sections(
    trip_name: str,
    recipient_name: str,
    message_html: str,
    action_label: str,
    action_url: str,
    trip_meta: Optional[Dict[str, Any]] = None,
    financial_summary: Optional[Dict[str, Any]] = None,
    comment_text: str = "",
) -> str:
    esc = html_lib.escape
    meta = trip_meta or {}
    fs = financial_summary or {}

    is_inst = bool(fs.get("is_institute", meta.get("is_institute", True)))
    per_pax_label = "Per Student" if is_inst else "Per Payable"

    comment_html = ""
    clean_comment = (comment_text or "").strip()
    if clean_comment:
        comment_html = f"""
        <div style="background:#FEF3C7;border-radius:10px;padding:14px 16px;margin:0 0 18px 0;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.6px;color:#0F172A;text-transform:uppercase;margin-bottom:4px;">
            Super Admin Comments
          </div>
          <div style="font-size:13px;color:#334155;line-height:1.45;">
            &ldquo;{esc(clean_comment)}&rdquo;
          </div>
        </div>
        """

    groups = _build_consolidation_groups(fs) if fs else []
    table_html = ""
    if groups:
        body_trs = []
        for g in groups:
            body_trs.append(
                f"<tr>"
                f"<td colspan='4' style='padding:14px 4px 6px 4px;font-size:11px;font-weight:800;letter-spacing:0.8px;color:#A16207;text-transform:uppercase;border-bottom:2px solid #EAB308;'>"
                f"{esc(g['heading'])}"
                f"</td>"
                f"</tr>"
            )
            for r in g["rows"]:
                bg = "#FEF9E7" if r["highlight"] else "#FFFFFF"
                fw = "700" if r["highlight"] else "500"
                rate_color = "#1D4ED8" if r.get("rate_blue") else "#64748B"
                rate_fw = "600" if r.get("rate_blue") else "500"
                body_trs.append(
                    f"<tr style='background:{bg};'>"
                    f"<td style='padding:9px 8px;border-bottom:1px solid #E2E8F0;font-weight:{fw};color:#0F172A;'>{esc(r['label'])}</td>"
                    f"<td style='padding:9px 8px;border-bottom:1px solid #E2E8F0;text-align:center;font-weight:{rate_fw};color:{rate_color};white-space:nowrap;'>{esc(r['rate'])}</td>"
                    f"<td style='padding:9px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;color:#0F172A;white-space:nowrap;'>{esc(r['total'])}</td>"
                    f"<td style='padding:9px 8px;border-bottom:1px solid #E2E8F0;text-align:right;font-weight:700;color:#0F172A;white-space:nowrap;'>{esc(r['per_pax'])}</td>"
                    f"</tr>"
                )
        table_html = f"""
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:8px;">
          <thead>
            <tr>
              <th style="padding:8px;text-align:left;font-weight:600;color:#475569;border-bottom:1px solid #CBD5E1;">Item</th>
              <th style="padding:8px;text-align:center;font-weight:600;color:#475569;border-bottom:1px solid #CBD5E1;white-space:nowrap;">Rate</th>
              <th style="padding:8px;text-align:right;font-weight:600;color:#475569;border-bottom:1px solid #CBD5E1;white-space:nowrap;">Total (INR)</th>
              <th style="padding:8px;text-align:right;font-weight:600;color:#475569;border-bottom:1px solid #CBD5E1;white-space:nowrap;">{esc(per_pax_label)}</th>
            </tr>
          </thead>
          <tbody>
            {''.join(body_trs)}
          </tbody>
        </table>
        """

    return f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#FFFFFF;width:100%;margin:0;padding:20px 24px;box-sizing:border-box;">
      <h2 style="color:#10264B;margin:0 0 12px 0;font-size:22px;font-weight:700;">{esc(trip_name)}</h2>
      <p style="margin:0 0 8px 0;font-size:14px;color:#334155;">Hello,</p>
      <p style="margin:0 0 16px 0;font-size:14px;line-height:1.5;color:#475569;">{message_html}</p>

      {comment_html}
      {table_html}

      <div style="text-align:center;margin-top:24px;">
        <a href="{action_url}" style="display:inline-block;background:#FACC15;color:#1E293B;font-weight:700;font-size:14px;padding:12px 28px;border-radius:8px;text-decoration:none;">{esc(action_label)}</a>
      </div>
      <p style="margin:20px 0 0 0;font-size:14px;font-weight:700;color:#0F172A;">Regards,</p>
      <p style="font-size:13px;color:#64748B;margin:14px 0 0 0;text-align:center;">
        Kindly note: this is an autogenerated email. Please do not respond to it.
      </p>
    </div>
    """


def _build_plain_text_consolidation(
    financial_summary: Optional[Dict[str, Any]],
) -> str:
    fs = financial_summary or {}
    if not fs:
        return ""
    lines: List[str] = ["FINANCIAL SUMMARY"]
    for g in _build_consolidation_groups(fs):
        lines.append(f"\n[{g['heading']}]")
        for r in g["rows"]:
            lines.append(f"- {r['label']} ({r['rate']}): Total INR {r['total']} | Per Pax INR {r['per_pax']}")
    return "\n".join(lines)


def _trip_thread_subject(trip_id: int, trip_name: str) -> str:
    return f"Cost Sheet Approval – {trip_name} (#{trip_id})"


def _send_trip_threaded_email(
    trip_id: int,
    trip_name: str,
    recipient_email: str,
    plain_text: str,
    html: str,
) -> Dict[str, Any]:
    domain = urlparse(_portal_url()).hostname or "costsheet.autoriders.download"
    root_msg_id = f"<trip-{trip_id}-thread@{domain}>"
    subject = _trip_thread_subject(trip_id, trip_name)
    token = _PENDING_EMAIL_HEADERS.set({
        "Message-ID": f"<trip-{trip_id}-{uuid.uuid4().hex[:12]}@{domain}>",
        "In-Reply-To": root_msg_id,
        "References": root_msg_id,
        "Thread-Topic": subject,
    })
    try:
        return send_notification_email(recipient_email, subject, plain_text, html)
    finally:
        _PENDING_EMAIL_HEADERS.reset(token)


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
    trip_meta: Optional[Dict[str, Any]] = None,
    financial_summary: Optional[Dict[str, Any]] = None,
    recipient_name: str = "Super Admin",
) -> Dict[str, Any]:
    review_link = _portal_url(f"/?trip_id={trip_id}&view=approval")
    meta = {**(trip_meta or {})}
    if destination and not meta.get("destination"):
        meta["destination"] = destination
    if duration_text and not meta.get("duration_text"):
        meta["duration_text"] = duration_text

    plain_breakdown = _build_plain_text_consolidation(financial_summary)
    plain_text = (
        f"Hello,\n\n"
        f"[Status: Approval Required]\n"
        f"The cost sheet for {trip_name} has been submitted by {operator_name} ({operator_email}) for approval.\n"
        f"Please go through the financial summary below, then open the trip to review and approve.\n\n"
        f"{plain_breakdown or f'Grand Total: INR {_fmt_inr(grand_total)}'}\n\n"
        f"Open the trip in the portal:\n{review_link}\n\n"
        f"Regards,\n"
        f"Kindly note: this is an autogenerated email. Please do not respond to it.\n"
        f"— V-Explore Notification Service"
    )
    esc = html_lib.escape
    message_html = (
        f"The cost sheet for <strong>{esc(trip_name)}</strong> has been submitted by "
        f"<strong>{esc(operator_name)}</strong> ({esc(operator_email)}) for <strong>approval</strong>. "
        f"Please go through the financial summary below, then open the trip to review and approve."
    )
    html = _render_trip_email_sections(
        trip_name=trip_name,
        recipient_name=recipient_name or "Super Admin",
        message_html=message_html,
        action_label="Review & Approve Trip",
        action_url=review_link,
        trip_meta=meta,
        financial_summary=financial_summary,
    )
    return _send_trip_threaded_email(trip_id, trip_name, recipient_email, plain_text, html)


def send_changes_requested_alert(
    recipient_email: str,
    trip_id: int,
    trip_name: str,
    approver_name: str,
    comment: str,
    reviewed_at_str: str = "",
    grand_total: float = 0.0,
    trip_meta: Optional[Dict[str, Any]] = None,
    financial_summary: Optional[Dict[str, Any]] = None,
    recipient_name: str = "Team",
) -> Dict[str, Any]:
    edit_link = _portal_url(f"/?trip_id={trip_id}")
    plain_breakdown = _build_plain_text_consolidation(financial_summary)
    comment_block = f"\nSuper Admin Comments:\n\"{comment}\"\n" if (comment or "").strip() else ""
    plain_text = (
        f"Hello,\n\n"
        f"[Status: Changes Requested]\n"
        f"The cost sheet for {trip_name} has been reviewed by {approver_name} and changes have been requested.\n"
        f"Please go through the comments and financial summary below, then reopen the trip to make the updates.\n"
        f"{comment_block}\n"
        f"{(plain_breakdown + chr(10) + chr(10)) if plain_breakdown else ''}"
        f"Reopen and edit the trip here:\n{edit_link}\n\n"
        f"Regards,\n"
        f"Kindly note: this is an autogenerated email. Please do not respond to it.\n"
        f"— V-Explore Notification Service"
    )
    esc = html_lib.escape
    message_html = (
        f"The cost sheet for <strong>{esc(trip_name)}</strong> has been reviewed by "
        f"<strong>{esc(approver_name)}</strong> and <strong>changes have been requested</strong>. "
        f"Please go through the comments and financial summary below, then reopen the trip to make the updates."
    )
    html = _render_trip_email_sections(
        trip_name=trip_name,
        recipient_name=recipient_name or "Team",
        message_html=message_html,
        action_label="Reopen & Edit Trip",
        action_url=edit_link,
        trip_meta=trip_meta,
        financial_summary=financial_summary,
        comment_text=comment,
    )
    return _send_trip_threaded_email(trip_id, trip_name, recipient_email, plain_text, html)


def send_approved_alert(
    recipient_email: str,
    trip_id: int,
    trip_name: str,
    approver_name: str,
    grand_total: float,
    reviewed_at_str: str = "",
    trip_meta: Optional[Dict[str, Any]] = None,
    financial_summary: Optional[Dict[str, Any]] = None,
    recipient_name: str = "Team",
) -> Dict[str, Any]:
    trip_link = _portal_url(f"/?trip_id={trip_id}")
    plain_breakdown = _build_plain_text_consolidation(financial_summary)
    plain_text = (
        f"Hello,\n\n"
        f"[Status: Approved]\n"
        f"The cost sheet for {trip_name} has been reviewed by {approver_name} and has been APPROVED.\n"
        f"Please go through the financial summary below, then open the trip to export and deliver.\n\n"
        f"{plain_breakdown or f'Grand Total: INR {_fmt_inr(grand_total)}'}\n\n"
        f"Open the trip in the portal:\n{trip_link}\n\n"
        f"Regards,\n"
        f"Kindly note: this is an autogenerated email. Please do not respond to it.\n"
        f"— V-Explore Notification Service"
    )
    esc = html_lib.escape
    message_html = (
        f"The cost sheet for <strong>{esc(trip_name)}</strong> has been reviewed by "
        f"<strong>{esc(approver_name)}</strong> and has been <strong>approved</strong>. "
        f"Please go through the financial summary below, then open the trip to export and deliver."
    )
    html = _render_trip_email_sections(
        trip_name=trip_name,
        recipient_name=recipient_name or "Team",
        message_html=message_html,
        action_label="Open Approved Trip",
        action_url=trip_link,
        trip_meta=trip_meta,
        financial_summary=financial_summary,
    )
    return _send_trip_threaded_email(trip_id, trip_name, recipient_email, plain_text, html)


def send_user_welcome_alert(
    recipient_email: str,
    full_name: str,
    user_type: str = "operator",
    password: Optional[str] = None,
) -> Dict[str, Any]:
    is_admin = user_type == "super_admin"
    type_label = "Super Admin" if is_admin else "Operator"
    portal_link = _portal_url()
    subject = f"V-Explore Cost Sheet Portal – Your {type_label} Account Credentials"
    pwd_display = password if password else "(Set by administrator)"
    plain_text = (
        f"Hello {full_name},\n\n"
        f"This is to inform you that your {type_label} account has been created.\n\n"
        f"Login ID: {recipient_email}\n"
        f"Default Password: {pwd_display} | Website Link : {portal_link}\n\n"
        f"In case you forget your password in the future, you can use the Forgot Password option. "
        f"An OTP will be sent to your registered email ID, which you can use to reset your password and regain access to your account.\n\n"
        f"Regards,\n"
        f"Kindly note: this is an autogenerated email. Please do not respond to it.\n"
        f"— V-Explore Notification Service"
    )
    esc = html_lib.escape
    html = f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#FFFFFF;width:100%;margin:0;padding:20px 24px;box-sizing:border-box;">
      <p style="margin:0 0 12px 0;font-size:14px;color:#334155;">Hello <strong>{esc(full_name)}</strong>,</p>
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.55;color:#334155;">
        This is to inform you that your <strong>{esc(type_label)}</strong> account has been created.
      </p>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px 16px;margin:0 0 16px 0;font-size:13px;line-height:1.7;color:#0F172A;">
        <div><strong>Login ID:</strong> {esc(recipient_email)}</div>
        <div><strong>Default Password:</strong> {esc(pwd_display)} &nbsp;|&nbsp; <strong>Website Link:</strong> <a href="{portal_link}" style="color:#1D4ED8;text-decoration:underline;">{esc(portal_link)}</a></div>
      </div>
      <p style="margin:0 0 18px 0;font-size:14px;line-height:1.55;color:#334155;">
        In case you forget your password in the future, you can use the <strong>Forgot Password</strong> option. An OTP will be sent to your registered email ID, which you can use to reset your password and regain access to your account.
      </p>
      <div style="text-align:center;margin:20px 0;">
        <a href="{portal_link}" style="display:inline-block;background:#FACC15;color:#1E293B;font-weight:700;font-size:14px;padding:11px 24px;border-radius:8px;text-decoration:none;">Sign In to Portal</a>
      </div>
      <p style="margin:20px 0 0 0;font-size:14px;font-weight:700;color:#0F172A;">Regards,</p>
      <p style="font-size:13px;color:#64748B;margin:14px 0 0 0;text-align:center;">
        Kindly note: this is an autogenerated email. Please do not respond to it.
      </p>
    </div>
    """
    return send_notification_email(recipient_email, subject, plain_text, html)
