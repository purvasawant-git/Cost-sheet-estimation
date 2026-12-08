from sqlalchemy.orm import Session
from app.models.trip import AuditLog
from typing import Optional, Dict, Any

def create_audit_log(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: Optional[int] = None,
    user_id: Optional[int] = None,
    changes: Optional[Dict[str, Any]] = None
) -> AuditLog:
    log_entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        changes=changes
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry
