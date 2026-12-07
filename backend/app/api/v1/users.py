from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from app.core.database import get_db
from app.core.security import get_password_hash
from app.core.access import get_current_user, require_super_admin, is_super_admin
from app.models.user import User
from app.schemas.user import UserOut, UserCreate, UserUpdate
from app.services.audit_service import create_audit_log
from app.services.email_service import send_user_welcome_alert

router = APIRouter()


@router.get("/", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Lists registered accounts (Super Admin + Operators).
    Accessible to both Super Admin and Operators so operators can view and assign peers.
    """
    return db.query(User).order_by(User.user_type.desc(), User.full_name.asc()).all()


@router.post("/", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_operator(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Any existing Operator or Super Admin can create a new Operator account.
    Super Admin cannot be escalated or created through operator provisioning.
    """
    normalized_email = user_in.email.strip().lower()
    if not normalized_email:
        raise HTTPException(status_code=400, detail="Valid email address is required")
    if len(user_in.password or "") < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    existing = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = get_password_hash(user_in.password)
    user = User(
        email=normalized_email,
        full_name=user_in.full_name.strip(),
        hashed_password=hashed_password,
        user_type="operator",
        is_active=user_in.is_active
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    create_audit_log(
        db=db,
        action="Operator Created",
        entity_type="User",
        entity_id=user.id,
        user_id=current_user.id,
        changes={"email": user.email, "user_type": user.user_type}
    )

    try:
        send_user_welcome_alert(
            recipient_email=user.email,
            full_name=user.full_name,
            user_type=user.user_type,
            password=user_in.password,
        )
    except Exception:
        pass

    return user


@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin)
):
    """
    Only Super Admin can update operator details or active/inactive status.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user_in.full_name is not None:
        user.full_name = user_in.full_name.strip()
    if user_in.is_active is not None:
        if user.id == current_user.id and not user_in.is_active:
            raise HTTPException(status_code=400, detail="Cannot deactivate current active Super Admin session")
        user.is_active = user_in.is_active
    if user_in.password:
        if len(user_in.password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        user.hashed_password = get_password_hash(user_in.password)

    db.commit()
    db.refresh(user)

    create_audit_log(
        db=db,
        action="User Updated",
        entity_type="User",
        entity_id=user.id,
        user_id=current_user.id,
        changes={"email": user.email, "is_active": user.is_active}
    )
    return user


@router.delete("/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin)
):
    """
    Only Super Admin can remove an Operator account.
    Super Admin accounts are protected.
    """
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete current active session user")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if is_super_admin(user):
        raise HTTPException(status_code=403, detail="Super Admin accounts cannot be deleted")

    deleted_email = user.email
    db.delete(user)
    db.commit()

    create_audit_log(
        db=db,
        action="Operator Deleted",
        entity_type="User",
        entity_id=user_id,
        user_id=current_user.id,
        changes={"email": deleted_email}
    )
    return {"message": "User deleted successfully"}
