from datetime import datetime
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.core.config import settings
from app.core.access import is_super_admin, can_edit_trip
from app.models.trip import Trip, TripApproval
from app.models.user import User
from app.services.audit_service import create_audit_log
from app.services.cost_calculator import calculate_trip_costs
from app.services.email_service import (
    send_pending_review_alert,
    send_changes_requested_alert,
    send_approved_alert
)

ACTION_ALIASES = {
    "Pending Approval": "Pending Approval",
    "Request Approval": "Pending Approval",
    "Approved": "Approved",
    "Approve": "Approved",
    "Changes Requested": "Changes Requested",
    "Request Changes": "Changes Requested",
}


def record_approval_action(
    db: Session,
    trip: Trip,
    user: User,
    action: str,
    comment: str = None
) -> TripApproval:
    """
    Records an approval submission or Super Admin review decision, updates trip status,
    persists approval history and audit log first, and dispatches automated email notifications safely.
    """
    raw_action = (action or "").strip()
    normalized_action = ACTION_ALIASES.get(raw_action)
    if not normalized_action:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid approval action '{raw_action}'. Must be 'Pending Approval', 'Approved', or 'Changes Requested'."
        )

    admin = is_super_admin(user)
    clean_comment = (comment or "").strip() or None
    now = datetime.utcnow()
    previous_status = trip.status or "Draft"

    # Permission checks
    if normalized_action == "Pending Approval":
        if not can_edit_trip(db, trip, user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admin or operators with editing access can request approval for this trip."
            )
        if previous_status == "Pending Approval":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This trip is already Pending Approval."
            )
        if previous_status == "Approved":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This trip is already Approved."
            )

        approval = TripApproval(
            trip_id=trip.id,
            approver_id=user.id,
            submitted_by_id=user.id,
            submitted_at=now,
            reviewed_by_id=None,
            reviewed_at=None,
            action="Pending Approval",
            comment=clean_comment
        )
        db.add(approval)
        trip.status = "Pending Approval"
        audit_action = "Trip Approval Requested"
        notify_operators = []

    else:
        # Approve or Request Changes -> strictly Super Admin only
        if not admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admin is permitted to Approve or Request Changes on trips."
            )
        if normalized_action == "Changes Requested" and not clean_comment:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please enter comments explaining the required changes before submitting."
            )

        # Attach review onto the open Pending Approval submission record if present so
        # each approval cycle tracks submitted_by/submitted_at + reviewed_by/reviewed_at cleanly
        pending_record = (
            db.query(TripApproval)
            .filter(
                TripApproval.trip_id == trip.id,
                TripApproval.action == "Pending Approval",
                TripApproval.reviewed_at.is_(None)
            )
            .order_by(TripApproval.id.desc())
            .first()
        )

        # Resolve the operator(s) to notify:
        # 1) The requester on the open pending record (if not a Super Admin)
        # 2) Otherwise the most recent non-Super-Admin approval requester on this trip
        # 3) Otherwise non-Super-Admin operators with editing access (or trip creator if not Super Admin)
        notify_operators = []
        if pending_record and pending_record.submitted_by and not is_super_admin(pending_record.submitted_by):
            notify_operators = [pending_record.submitted_by]
        else:
            last_op_approval = (
                db.query(TripApproval)
                .filter(TripApproval.trip_id == trip.id, TripApproval.submitted_by_id.isnot(None))
                .order_by(TripApproval.id.desc())
                .all()
            )
            for appr in last_op_approval:
                if appr.submitted_by and not is_super_admin(appr.submitted_by):
                    notify_operators = [appr.submitted_by]
                    break

        if not notify_operators:
            seen_ids = set()
            for acc in (trip.edit_accesses or []):
                if acc.user and not is_super_admin(acc.user) and acc.user.id not in seen_ids:
                    seen_ids.add(acc.user.id)
                    notify_operators.append(acc.user)
            if not notify_operators and trip.created_by and not is_super_admin(trip.created_by):
                notify_operators = [trip.created_by]

        if pending_record:
            pending_record.approver_id = user.id
            pending_record.reviewed_by_id = user.id
            pending_record.reviewed_at = now
            pending_record.action = normalized_action
            pending_record.comment = clean_comment
            approval = pending_record
        else:
            fallback_submitter_id = notify_operators[0].id if notify_operators else trip.created_by_id
            approval = TripApproval(
                trip_id=trip.id,
                approver_id=user.id,
                submitted_by_id=fallback_submitter_id,
                submitted_at=now,
                reviewed_by_id=user.id,
                reviewed_at=now,
                action=normalized_action,
                comment=clean_comment
            )
            db.add(approval)

        trip.status = normalized_action
        audit_action = "Trip Approved" if normalized_action == "Approved" else "Trip Changes Requested"

    db.commit()
    db.refresh(trip)
    db.refresh(approval)

    create_audit_log(
        db=db,
        action=audit_action,
        entity_type="Trip",
        entity_id=trip.id,
        user_id=user.id,
        changes={
            "previous_status": previous_status,
            "new_status": trip.status,
            "comment": clean_comment
        }
    )

    # Automated Emails (failures logged safely inside email_service without losing approval state)
    costs = calculate_trip_costs(trip)
    currency = trip.basic_info.currency if trip.basic_info and trip.basic_info.currency else "INR"
    direct_costs_inr = (
        float(costs["subtotal"]) - float(costs["overheads_cost"])
        if currency != "INR"
        else float(costs["total_direct_costs"])
    )
    type_name = ""
    if getattr(trip, "trip_type", None) and getattr(trip.trip_type, "name", None):
        type_name = trip.trip_type.name
    elif getattr(trip, "type", None) and getattr(trip.type, "name", None):
        type_name = trip.type.name
    is_institute = "commercial" not in type_name.lower() and "fit" not in type_name.lower() and getattr(trip, "type_id", None) not in [2, 3]
    is_domestic = bool(
        (trip.category and "domestic" in (trip.category.name or "").lower())
        or getattr(trip, "category_id", None) == 1
    )
    grand_total = float(costs["grand_total"])
    destination = trip.basic_info.primary_destination if trip.basic_info and trip.basic_info.primary_destination else ""
    duration_text = f"{trip.duration_nights or 0} Nights / {trip.duration_days or 1} Days"
    timestamp_str = now.strftime("%Y-%m-%d %H:%M UTC")

    trip_meta = {
        "category_name": trip.category.name if trip.category else ("Domestic" if is_domestic else "International"),
        "trip_type_name": type_name or ("Institute Trip" if is_institute else "Commercial / FIT"),
        "is_dmc": bool(trip.is_dmc),
        "is_institute": is_institute,
        "destination": destination,
        "duration_text": duration_text,
        "currency": currency,
        "exchange_rate": float(trip.basic_info.exchange_rate) if trip.basic_info and trip.basic_info.exchange_rate else 1.0,
        "paying_count": int(costs["payable_count"] or 0),
    }
    financial_summary = {
        "direct_costs_inr": direct_costs_inr,
        "overheads_cost": float(costs["overheads_cost"]),
        "subtotal": float(costs["subtotal"]),
        "margin_percentage": float(costs["margin_percentage"]),
        "margin_amount": float(costs["margin_amount"]),
        "total_before_tax": float(costs["total_before_tax"]),
        "gst_percentage": float(costs["gst_percentage"]),
        "gst_amount": float(costs["gst_amount"]),
        "tcs_percentage": float(costs["tcs_percentage"]),
        "tcs_amount": float(costs["tcs_amount"]),
        "grand_total": grand_total,
        "paying_count": int(costs["payable_count"] or 0),
        "cost_per_pax_before_tax": float(costs["cost_per_payable_pax_before_tax"]),
        "cost_per_pax_after_tax": float(costs["cost_per_payable_pax_after_tax"]),
        "net_profit": float(costs["net_profit"]),
        "is_institute": is_institute,
        "is_domestic": is_domestic,
    }

    if normalized_action == "Pending Approval":
        super_admins = db.query(User).filter(User.user_type == "super_admin", User.is_active == True).all()
        recipients = {sa.email.strip().lower(): (sa.email, sa.full_name or "Super Admin") for sa in super_admins if sa.email}
        if settings.SUPER_ADMIN_EMAIL and settings.SUPER_ADMIN_EMAIL.strip():
            env_sa = settings.SUPER_ADMIN_EMAIL.strip()
            recipients.setdefault(env_sa.lower(), (env_sa, "Super Admin"))

        for recipient_email, recipient_name in recipients.values():
            send_pending_review_alert(
                recipient_email=recipient_email,
                trip_id=trip.id,
                trip_name=trip.trip_name,
                operator_name=user.full_name,
                operator_email=user.email,
                grand_total=grand_total,
                destination=destination,
                duration_text=duration_text,
                submitted_at_str=timestamp_str,
                trip_meta=trip_meta,
                financial_summary=financial_summary,
                recipient_name=recipient_name,
            )

    elif normalized_action == "Changes Requested":
        for op in notify_operators:
            if op and op.email and not is_super_admin(op):
                send_changes_requested_alert(
                    recipient_email=op.email,
                    trip_id=trip.id,
                    trip_name=trip.trip_name,
                    approver_name=user.full_name,
                    comment=clean_comment or "",
                    reviewed_at_str=timestamp_str,
                    grand_total=grand_total,
                    trip_meta=trip_meta,
                    financial_summary=financial_summary,
                    recipient_name=op.full_name or "Team",
                )

    elif normalized_action == "Approved":
        for op in notify_operators:
            if op and op.email and not is_super_admin(op):
                send_approved_alert(
                    recipient_email=op.email,
                    trip_id=trip.id,
                    trip_name=trip.trip_name,
                    approver_name=user.full_name,
                    grand_total=grand_total,
                    reviewed_at_str=timestamp_str,
                    trip_meta=trip_meta,
                    financial_summary=financial_summary,
                    recipient_name=op.full_name or "Team",
                )

    return approval
