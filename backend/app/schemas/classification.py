from pydantic import BaseModel
from typing import Optional

class ClassificationItem(BaseModel):
    id: int
    name: str
    is_active: bool

    class Config:
        from_attributes = True

class ClassificationItemCreate(BaseModel):
    name: str
    is_active: bool = True
