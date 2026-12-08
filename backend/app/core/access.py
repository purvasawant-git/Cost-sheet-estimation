from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User
from app.models.trip import Trip, TripEditAccess, AuditLog

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if payload is None:
        raise credentials_exception
    email: str = payload.get("sub")
    if not email:
        raise credentials_exception
    user = db.query(User).filter(func.lower(User.email) == email.strip().lower()).first()
    if user is None or not user.is_active:
        raise credentials_exception
    return user


def is_super_admin(user: User) -> bool:
    return getattr(user, "user_type", None) == "super_admin"


def is_operator(user: User) -> bool:
    return getattr(user, "user_type", None) == "operator"


def require_super_admin(current_user: User = Depends(get_current_user)) -> User:
    if not is_super_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Admin is permitted to perform this operation."
        )
    return current_user


def can_edit_trip(db: Session, trip: Trip, user: User) -> bool:
    """
    Super Admin always retains editing access to every trip.
    Operators may edit a trip only when explicitly listed in trip_edit_access.
    """
    if is_super_admin(user):
        return True
    entry = db.query(TripEditAccess).filter(
        TripEditAccess.trip_id == trip.id,
        TripEditAccess.user_id == user.id
    ).first()
    return entry is not None


def mark_trip_modified_if_approved(
    db: Session,
    trip: Trip,
    user: User,
    context: str = "Trip modified after approval"
):
    """
    If an already Approved trip is edited, its previous approval is invalidated:
    status resets to 'Draft', version increments, and an audit entry is recorded
    so fresh approval is required before treating the updated cost sheet as approved.
    """
    if trip.status == "Approved":
        trip.status = "Draft"
        trip.version = (trip.version or 1) + 1
        db.add(AuditLog(
            user_id=user.id,
            action="Approval Invalidated by Modification",
            entity_type="Trip",
            entity_id=trip.id,
            changes={
                "previous_status": "Approved",
                "new_status": "Draft",
                "reason": context,
                "new_version": trip.version,
            }
        ))


def enforce_trip_edit_access(
    db: Session,
    trip: Trip,
    user: User,
    context: str = "Trip updated"
):
    """
    Enforces trip-level editing restrictions for API endpoints:
    1. Checks user has editing rights (Super Admin or in trip_edit_access).
    2. Prevents operators from editing while a trip is Pending Approval.
    3. Invalidates prior approval if modifying an Approved trip.
    """
    if not can_edit_trip(db, trip, user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="View-only access: You do not have editing access for this trip."
        )

    if not is_super_admin(user) and trip.status == "Pending Approval":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This trip is currently Pending Approval and cannot be edited until reviewed by Super Admin."
        )

    mark_trip_modified_if_approved(db, trip, user, context=context)
