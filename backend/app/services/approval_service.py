from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from app.models.trip import Trip, TripApproval
from app.models.user import User, Role
from app.services.audit_service import create_audit_log
from app.services.email_service import (
    send_pending_review_alert,
    send_revision_required_alert,
    send_approved_alert
)

VALID_TRANSITIONS = {
    "Draft": ["Pending Review"],
    "Pending Review": ["Approved", "Revision Required"],
    "Revision Required": ["Pending Review", "Approved"],
    "Approved": ["Revision Required"]
}

def record_approval_action(
    db: Session,
    trip: Trip,
    user: User,
    action: str,
    comment: str = None
) -> TripApproval:
    """
    Records an approval action and transitions the trip status.
    Enforces that only Super Admin can Approve or Request Revision.
    """
    action = action.strip()
    user_roles = [r.name for r in user.roles]
    is_super_admin = "Super Admin" in user_roles

    if action in ["Approved", "Revision Required"] and not is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admin has authority to Approve or Request Revision."
        )

    if action not in ["Approved", "Revision Required", "Pending Review"]:
        raise HTTPException(status_code=400, detail=f"Invalid action: {action}")

    # Check state machine transition
    current_status = trip.status or "Draft"
    allowed = VALID_TRANSITIONS.get(current_status, [])
    if action not in allowed and action != current_status and not is_super_admin:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot transition from {current_status} to {action}. Allowed: {allowed}"
        )

    trip.status = action
    approval = TripApproval(
        trip_id=trip.id,
        approver_id=user.id,
        action=action,
        comment=comment
    )
    db.add(approval)
    
    # Audit log
    create_audit_log(
        db=db,
        action=f"Trip Status changed to {action}",
        entity_type="Trip",
        entity_id=trip.id,
        user_id=user.id,
        changes={"previous_status": current_status, "new_status": action, "comment": comment}
    )
    
    db.commit()
    db.refresh(trip)
    db.refresh(approval)

    # Automated Workflow Emails
    grand_total = float(trip.cost_summary.grand_total if trip.cost_summary and trip.cost_summary.grand_total else 0.0)

    if action == "Pending Review":
        # Notify all Super Admins that action is required
        super_admins = db.query(User).join(User.roles).filter(Role.name == "Super Admin", User.is_active == True).all()
        for sa in super_admins:
            send_pending_review_alert(
                recipient_email=sa.email,
                trip_name=trip.trip_name,
                operator_name=user.full_name,
                grand_total=grand_total
            )

    elif action == "Revision Required" and trip.created_by:
        # Notify the specific Operator who created the trip
        send_revision_required_alert(
            recipient_email=trip.created_by.email,
            trip_name=trip.trip_name,
            approver_name=user.full_name,
            comment=comment or ""
        )

    elif action == "Approved" and trip.created_by:
        # Notify the specific Operator of approval
        send_approved_alert(
            recipient_email=trip.created_by.email,
            trip_name=trip.trip_name,
            approver_name=user.full_name,
            grand_total=grand_total
        )

    return approval
