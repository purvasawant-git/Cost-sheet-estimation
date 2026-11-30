from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Any, Optional
from app.core.database import get_db
from app.core.permissions import get_current_user, is_super_admin, is_senior_operator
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
        if not (is_super_admin(current_user) or is_senior_operator(current_user)):
            if trip.created_by_id != current_user.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to view audit logs for this trip")
    else:
        if not (is_super_admin(current_user) or is_senior_operator(current_user)):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operation not permitted for your role")

    query = db.query(AuditLog)
    if trip_id is not None:
        query = query.filter(AuditLog.entity_type == "Trip", AuditLog.entity_id == trip_id)
    logs = query.order_by(AuditLog.timestamp.desc()).limit(100).all()
    result = []
    for log in logs:
        result.append({
            "id": log.id,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "changes": log.changes,
            "timestamp": log.timestamp.isoformat(),
            "user_email": log.user.email if log.user else "System"
        })
    return result
