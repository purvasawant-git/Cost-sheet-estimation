from datetime import datetime, timedelta
import hashlib
import hmac
import secrets
import threading
import time
from collections import defaultdict
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token
from app.core.config import settings
from app.core.access import get_current_user, require_super_admin
from app.models.user import User, PasswordResetCode
from app.schemas.auth import (
    Token,
    LoginRequest,
    ForgotPasswordRequest,
    VerifyResetCodeRequest,
    ResetPasswordRequest,
)
from app.schemas.user import UserOut
from app.services.audit_service import create_audit_log
from app.services.email_service import (
    send_password_reset_code_email,
    send_notification_email,
    get_email_diagnostics,
)

router = APIRouter()

RESET_CODE_TTL_MINUTES = 10
MAX_CODE_ATTEMPTS = 5
RATE_WINDOW_SECONDS = 600
MAX_PER_EMAIL_IN_WINDOW = 5
MAX_PER_IP_IN_WINDOW = 15

_rate_lock = threading.Lock()
_email_requests = defaultdict(list)
_ip_requests = defaultdict(list)


def _hash_reset_code(user_id: int, code: str) -> str:
    payload = f"{user_id}:{code.strip()}:{settings.SECRET_KEY}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def _enforce_reset_rate_limit(email_key: str, client_ip: str):
    now_ts = time.time()
    cutoff = now_ts - RATE_WINDOW_SECONDS
    with _rate_lock:
        _email_requests[email_key] = [t for t in _email_requests[email_key] if t > cutoff]
        _ip_requests[client_ip] = [t for t in _ip_requests[client_ip] if t > cutoff]

        if len(_ip_requests[client_ip]) >= MAX_PER_IP_IN_WINDOW:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many password recovery requests from your network. Please wait a few minutes and try again."
            )
        if len(_email_requests[email_key]) >= MAX_PER_EMAIL_IN_WINDOW:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many verification code requests for this email. Please wait a few minutes before retrying."
            )

        _ip_requests[client_ip].append(now_ts)
        _email_requests[email_key].append(now_ts)


@router.post("/token", response_model=Token)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    email_norm = (form_data.username or "").strip().lower()
    user = db.query(User).filter(func.lower(User.email) == email_norm).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user account")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "user_type": user.user_type, "user_id": user.id},
        expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/login", response_model=Token)
def login_json(payload: LoginRequest, db: Session = Depends(get_db)):
    email_norm = (payload.username or "").strip().lower()
    user = db.query(User).filter(func.lower(User.email) == email_norm).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password"
        )
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user account")

    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "user_type": user.user_type, "user_id": user.id},
        expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=UserOut)
def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Initiates password recovery for Super Admin or Operator without revealing
    whether the email address is registered.
    Generates a unique 6-digit single-use code valid for 10 minutes.
    """
    email_norm = payload.email.strip().lower()
    client_ip = request.client.host if request.client else "unknown"
    _enforce_reset_rate_limit(email_norm, client_ip)

    generic_response = {
        "message": "If a registered account exists for this email address, a verification code has been sent. It will expire in 10 minutes."
    }

    user = db.query(User).filter(func.lower(User.email) == email_norm, User.is_active == True).first()
    if not user:
        return generic_response

    now = datetime.utcnow()
    # Invalidate any previously issued unused codes for this user
    db.query(PasswordResetCode).filter(
        PasswordResetCode.user_id == user.id,
        PasswordResetCode.used_at.is_(None)
    ).update({"used_at": now})

    code = f"{100000 + secrets.randbelow(900000)}"
    reset_entry = PasswordResetCode(
        user_id=user.id,
        code_hash=_hash_reset_code(user.id, code),
        expires_at=now + timedelta(minutes=RESET_CODE_TTL_MINUTES),
        used_at=None,
        attempt_count=0
    )
    db.add(reset_entry)
    db.commit()

    create_audit_log(
        db=db,
        action="Password Reset Code Issued",
        entity_type="User",
        entity_id=user.id,
        user_id=user.id,
        changes={"email": user.email}
    )

    send_password_reset_code_email(
        recipient_email=user.email,
        full_name=user.full_name,
        code=code,
        expires_minutes=RESET_CODE_TTL_MINUTES
    )

    return generic_response


def _validate_active_reset_record(db: Session, email_norm: str, code: str) -> tuple[User, PasswordResetCode]:
    invalid_exc = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired verification code."
    )
    user = db.query(User).filter(func.lower(User.email) == email_norm, User.is_active == True).first()
    if not user:
        raise invalid_exc

    now = datetime.utcnow()
    record = (
        db.query(PasswordResetCode)
        .filter(
            PasswordResetCode.user_id == user.id,
            PasswordResetCode.used_at.is_(None)
        )
        .order_by(PasswordResetCode.id.desc())
        .first()
    )
    if not record or record.expires_at < now or record.attempt_count >= MAX_CODE_ATTEMPTS:
        raise invalid_exc

    expected_hash = _hash_reset_code(user.id, code)
    if not hmac.compare_digest(record.code_hash, expected_hash):
        record.attempt_count += 1
        if record.attempt_count >= MAX_CODE_ATTEMPTS:
            record.used_at = now
        db.commit()
        raise invalid_exc

    return user, record


@router.post("/verify-reset-code")
def verify_reset_code(payload: VerifyResetCodeRequest, db: Session = Depends(get_db)):
    email_norm = payload.email.strip().lower()
    _validate_active_reset_record(db, email_norm, payload.code)
    return {"valid": True, "message": "Verification code confirmed."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    if len(payload.new_password or "") < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long."
        )

    email_norm = payload.email.strip().lower()
    user, record = _validate_active_reset_record(db, email_norm, payload.code)

    now = datetime.utcnow()
    record.used_at = now
    user.hashed_password = get_password_hash(payload.new_password)
    db.commit()

    create_audit_log(
        db=db,
        action="Password Reset Completed",
        entity_type="User",
        entity_id=user.id,
        user_id=user.id,
        changes={"email": user.email}
    )

    return {"message": "Password has been reset successfully. You can now sign in with your new password."}


@router.get("/email-status")
def email_status(current_user: User = Depends(require_super_admin)):
    """Super Admin diagnostic check for official SMTP email configuration (no passwords exposed)."""
    return get_email_diagnostics()


@router.post("/test-email")
def send_test_email(
    payload: ForgotPasswordRequest = None,
    current_user: User = Depends(require_super_admin)
):
    """Super Admin diagnostic action to test live SMTP delivery immediately."""
    target = payload.email.strip() if payload and payload.email else current_user.email
    res = send_notification_email(
        recipient_email=target,
        subject="V-Explore Cost Sheet Portal – SMTP Test Email",
        message_body="This is a test email from the V-Explore Cost Sheet Portal confirming your SMTP email configuration works.",
    )
    return res

