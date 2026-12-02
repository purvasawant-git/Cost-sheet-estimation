from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional
from app.core.database import get_db
from app.core.access import get_current_user, is_super_admin
from app.models.user import User
from app.models.trip import AuditLog, Trip

router = APIRouter()


@router.get("/")
def get_audit_logs(
    trip_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if trip_id is not None:
        trip = db.query(Trip).filter(Trip.id == trip_id).first()
        if not trip:
            raise HTTPException(status_code=404, detail="Trip not found")
        # Both Super Admin and Operators have visibility into all trips and their approval/access audit history
    else:
        if not is_super_admin(current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admin can view global system audit logs."
            )

    query = db.query(AuditLog)
    if trip_id is not None:
        query = query.filter(AuditLog.entity_type == "Trip", AuditLog.entity_id == trip_id)
    logs = query.order_by(AuditLog.timestamp.desc()).limit(100).all()
    return [
        {
            "id": log.id,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "changes": log.changes,
            "timestamp": log.timestamp.isoformat(),
            "user_email": log.user.email if log.user else "System",
        }
        for log in logs
    ]
