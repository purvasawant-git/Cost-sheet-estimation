from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if payload is None:
        raise credentials_exception
    email: str = payload.get("sub")
    if email is None:
        raise credentials_exception
    user = db.query(User).filter(User.email == email).first()
    if user is None or not user.is_active:
        raise credentials_exception
    return user

def require_role(allowed_roles: list[str]):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        user_roles = [r.name for r in current_user.roles]
        if not any(role in user_roles for role in allowed_roles):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Operation not permitted for your role"
            )
        return current_user
    return role_checker

# RBAC 3-Tier Structure:
# 1. Super Admin: Apex executive authority (approves trips, views audit, manages all roles)
require_super_admin = require_role(["Super Admin"])

# 2. Senior Operator or above: Super Admin + Senior Operator (can manage Operators and view audit logs)
require_senior_operator_or_above = require_role(["Super Admin", "Senior Operator"])

# 3. All Operators: Super Admin + Senior Operator + Operator (can create and model trips)
require_operator = require_role(["Super Admin", "Senior Operator", "Operator"])

def is_super_admin(user: User) -> bool:
    return any(r.name == "Super Admin" for r in user.roles)

def is_senior_operator(user: User) -> bool:
    return any(r.name == "Senior Operator" for r in user.roles)

def is_operator(user: User) -> bool:
    return any(r.name == "Operator" for r in user.roles)
