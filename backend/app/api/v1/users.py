from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.core.security import get_password_hash
from app.core.permissions import require_senior_operator_or_above, is_super_admin, is_senior_operator
from app.models.user import User, Role
from app.schemas.user import UserOut, UserCreate, UserUpdate
from app.services.audit_service import create_audit_log
from app.services.email_service import send_user_welcome_alert

router = APIRouter()

@router.get("/", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_senior_operator_or_above)
):
    """
    List users: accessible to Super Admin and Senior Operator.
    Operators cannot access (blocked with 403).
    """
    return db.query(User).all()

@router.post("/", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_senior_operator_or_above)
):
    """
    User creation constraints:
    - Super Admin: Can create Super Admin, Senior Operator, and Operator.
    - Senior Operator: Can ONLY create Operator accounts.
    - Operator: Cannot create any users (blocked by dependency).
    """
    user_is_super = is_super_admin(current_user)
    user_is_senior = is_senior_operator(current_user)

    # Validate role assignment privileges
    if user_is_senior and not user_is_super:
        # Senior Operator restriction: can only create Operator
        disallowed_roles = [r for r in user_in.roles if r != "Operator"]
        if disallowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Senior Operators can only create Operator accounts. Disallowed: {', '.join(disallowed_roles)}"
            )

    existing = db.query(User).filter(User.email == user_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = get_password_hash(user_in.password)
    user = User(
        email=user_in.email,
        full_name=user_in.full_name,
        hashed_password=hashed_password,
        is_active=user_in.is_active
    )
    
    for role_name in user_in.roles:
        role = db.query(Role).filter(Role.name == role_name).first()
        if role:
            user.roles.append(role)
            
    db.add(user)
    db.commit()
    db.refresh(user)
    
    create_audit_log(
        db=db,
        action="User Created",
        entity_type="User",
        entity_id=user.id,
        user_id=current_user.id,
        changes={"email": user.email, "roles": [r.name for r in user.roles]}
    )
    
    # Automated Welcome Notification to the user's receiving email
    try:
        role_names = [r.name for r in user.roles]
        send_user_welcome_alert(
            recipient_email=user.email,
            full_name=user.full_name,
            roles=role_names
        )
    except Exception:
        pass

    return user

@router.put("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_senior_operator_or_above)
):
    user_is_super = is_super_admin(current_user)
    user_is_senior = is_senior_operator(current_user)

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Senior Operator cannot modify Super Admin or Senior Operator accounts
    if user_is_senior and not user_is_super:
        target_roles = [r.name for r in user.roles]
        if any(r in ["Super Admin", "Senior Operator"] for r in target_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Senior Operators cannot modify Super Admin or Senior Operator accounts"
            )
        # Senior Operator can only assign Operator role
        if user_in.roles:
            disallowed = [r for r in user_in.roles if r != "Operator"]
            if disallowed:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Senior Operators can only assign the Operator role. Disallowed: {', '.join(disallowed)}"
                )
        
    if user_in.full_name is not None:
        user.full_name = user_in.full_name
    if user_in.is_active is not None:
        user.is_active = user_in.is_active
    if user_in.password:
        user.hashed_password = get_password_hash(user_in.password)
        
    if user_in.roles is not None:
        user.roles = []
        for role_name in user_in.roles:
            role = db.query(Role).filter(Role.name == role_name).first()
            if role:
                user.roles.append(role)
                
    db.commit()
    db.refresh(user)
    
    create_audit_log(
        db=db,
        action="User Updated",
        entity_type="User",
        entity_id=user.id,
        user_id=current_user.id
    )
    return user

@router.delete("/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_senior_operator_or_above)
):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot delete current active session user")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user_is_super = is_super_admin(current_user)
    user_is_senior = is_senior_operator(current_user)

    if user_is_senior and not user_is_super:
        target_roles = [r.name for r in user.roles]
        if any(r in ["Super Admin", "Senior Operator"] for r in target_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Senior Operators cannot delete Super Admin or Senior Operator accounts"
            )
        
    db.delete(user)
    db.commit()
    return {"message": "User deleted successfully"}
