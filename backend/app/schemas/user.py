from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class RoleOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True

class UserBase(BaseModel):
    email: str
    full_name: str
    is_active: bool = True

class UserCreate(UserBase):
    password: str
    roles: List[str] = ["Operator"]

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    is_active: Optional[bool] = None
    roles: Optional[List[str]] = None
    password: Optional[str] = None

class UserOut(UserBase):
    id: int
    roles: List[RoleOut] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
