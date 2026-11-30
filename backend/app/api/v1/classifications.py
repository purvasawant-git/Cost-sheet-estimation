from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.models.classification import TripCategory, TripType, PlanningMode
from app.schemas.classification import ClassificationItem, ClassificationItemCreate
from app.core.permissions import require_operator, require_super_admin
from app.models.user import User

router = APIRouter()

@router.get("/categories", response_model=List[ClassificationItem])
def get_categories(db: Session = Depends(get_db)):
    return db.query(TripCategory).filter(TripCategory.is_active == True).all()

@router.post("/categories", response_model=ClassificationItem)
def create_category(item: ClassificationItemCreate, db: Session = Depends(get_db), user: User = Depends(require_super_admin)):
    cat = TripCategory(name=item.name, is_active=item.is_active)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat

@router.get("/types", response_model=List[ClassificationItem])
def get_types(db: Session = Depends(get_db)):
    return db.query(TripType).filter(TripType.is_active == True).all()

@router.post("/types", response_model=ClassificationItem)
def create_type(item: ClassificationItemCreate, db: Session = Depends(get_db), user: User = Depends(require_super_admin)):
    t = TripType(name=item.name, is_active=item.is_active)
    db.add(t)
    db.commit()
    db.refresh(t)
    return t

@router.get("/planning-modes", response_model=List[ClassificationItem])
def get_planning_modes(db: Session = Depends(get_db)):
    return db.query(PlanningMode).filter(PlanningMode.is_active == True).all()

@router.post("/planning-modes", response_model=ClassificationItem)
def create_planning_mode(item: ClassificationItemCreate, db: Session = Depends(get_db), user: User = Depends(require_super_admin)):
    pm = PlanningMode(name=item.name, is_active=item.is_active)
    db.add(pm)
    db.commit()
    db.refresh(pm)
    return pm
