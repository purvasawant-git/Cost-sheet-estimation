import re
from pydantic import BaseModel, field_validator
from typing import Optional, Literal
from datetime import datetime

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def validate_email_format(v: str) -> str:
    val = (v or "").strip()
    if not _EMAIL_RE.match(val):
        raise ValueError("Invalid email address format")
    return val


class UserBase(BaseModel):
    email: str
    full_name: str
    is_active: bool = True
    user_type: Literal["super_admin", "operator"] = "operator"

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return validate_email_format(v)


class UserCreate(BaseModel):
    email: str
    full_name: str
    password: str
    is_active: bool = True

    @field_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        return validate_email_format(v)


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    user_type: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
