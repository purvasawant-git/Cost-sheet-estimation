from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from app.core.database import get_db
from app.core.permissions import get_current_user, require_operator
from app.models.user import User
from app.models.trip import Trip, TripBasicInfo, TripParticipants, TripCostSummary
from app.schemas.trip import TripOut, TripCreate, TripUpdate
from app.services.audit_service import create_audit_log

router = APIRouter()

def compute_duration_from_dates(start_date_str: Optional[str], end_date_str: Optional[str]):
    """Calculate trip duration strictly from start date and end date."""
    if not start_date_str or not end_date_str:
        return None, None
    try:
        start = datetime.strptime(start_date_str[:10], "%Y-%m-%d").date()
        end = datetime.strptime(end_date_str[:10], "%Y-%m-%d").date()
        nights = max(0, (end - start).days)
        days = nights + 1
        return nights, days
    except Exception:
        return None, None

@router.get("/", response_model=List[TripOut])
def get_trips(
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Trip)

    # Scoping: Operators strictly see only their own assigned/created cost sheets.
    # Super Admin sees the company-wide master dashboard.
    user_roles = [r.name for r in current_user.roles]
    if "Super Admin" not in user_roles:
        query = query.filter(Trip.created_by_id == current_user.id)

    if status_filter:
        query = query.filter(Trip.status == status_filter)
    if search:
        query = query.filter(
            (Trip.trip_name.ilike(f"%{search}%")) |
            (Trip.client_name.ilike(f"%{search}%"))
        )
    trips = query.order_by(Trip.updated_at.desc()).all()
    dirty = False
    for trip in trips:
        if trip.basic_info and trip.basic_info.travel_start_date and trip.basic_info.travel_end_date:
            nights, days = compute_duration_from_dates(trip.basic_info.travel_start_date, trip.basic_info.travel_end_date)
            if nights is not None and (trip.duration_nights != nights or trip.duration_days != days):
                trip.duration_nights = nights
                trip.duration_days = days
                dirty = True
    if dirty:
        db.commit()
    return trips

@router.post("/", response_model=TripOut, status_code=status.HTTP_201_CREATED)
def create_trip(
    trip_in: TripCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    nights_calc, days_calc = compute_duration_from_dates(trip_in.travel_start_date, trip_in.travel_end_date)
    if nights_calc is not None:
        duration_nights = nights_calc
        duration_days = days_calc
    else:
        duration_nights = trip_in.duration_nights if trip_in.duration_nights is not None else max(0, trip_in.duration_days - 1)
        duration_days = duration_nights + 1 if trip_in.duration_nights is not None else trip_in.duration_days

    trip = Trip(
        trip_name=trip_in.trip_name,
        client_name=trip_in.client_name or "",
        duration_days=duration_days,
        duration_nights=duration_nights,
        category_id=trip_in.category_id,
        type_id=trip_in.type_id,
        planning_mode_id=trip_in.planning_mode_id,
        is_dmc=bool(trip_in.is_dmc),
        status="Draft",
        version=1,
        created_by_id=current_user.id
    )
    db.add(trip)
    db.flush()

    # Initialize default associated records with any initial parameters
    basic_info = TripBasicInfo(
        trip_id=trip.id,
        origin_city=trip_in.origin_city or "",
        primary_destination=trip_in.primary_destination or "",
        travel_start_date=trip_in.travel_start_date or "",
        travel_end_date=trip_in.travel_end_date or "",
        currency=trip_in.currency or "INR",
        exchange_rate=trip_in.exchange_rate or 1.0
    )
    participants = TripParticipants(trip_id=trip.id)
    cost_summary = TripCostSummary(trip_id=trip.id)
    
    db.add_all([basic_info, participants, cost_summary])
    db.commit()
    db.refresh(trip)

    create_audit_log(
        db=db,
        action="Trip Created",
        entity_type="Trip",
        entity_id=trip.id,
        user_id=current_user.id,
        changes={"trip_name": trip.trip_name, "client_name": trip.client_name}
    )
    return trip

@router.get("/{trip_id}", response_model=TripOut)
def get_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    user_roles = [r.name for r in current_user.roles]
    if "Super Admin" not in user_roles and trip.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this cost sheet")

    # Authoritative calculation: sync duration from travel dates if present
    if trip.basic_info and trip.basic_info.travel_start_date and trip.basic_info.travel_end_date:
        nights, days = compute_duration_from_dates(trip.basic_info.travel_start_date, trip.basic_info.travel_end_date)
        if nights is not None and (trip.duration_nights != nights or trip.duration_days != days):
            trip.duration_nights = nights
            trip.duration_days = days
            db.commit()
            db.refresh(trip)

    return trip

@router.put("/{trip_id}", response_model=TripOut)
def update_trip(
    trip_id: int,
    trip_in: TripUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    user_roles = [r.name for r in current_user.roles]
    if "Super Admin" not in user_roles:
        if trip.created_by_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to modify this cost sheet")
        if trip.status in ["Pending Review", "Approved"]:
            raise HTTPException(
                status_code=400,
                detail=f"This cost sheet is locked in '{trip.status}' status and cannot be edited by operators."
            )
        
    update_data = trip_in.model_dump(exclude_unset=True)

    # Strictly enforce: trip duration is determined solely by start date and end date
    has_dates = False
    if trip.basic_info and trip.basic_info.travel_start_date and trip.basic_info.travel_end_date:
        nights_calc, days_calc = compute_duration_from_dates(trip.basic_info.travel_start_date, trip.basic_info.travel_end_date)
        if nights_calc is not None:
            has_dates = True
            update_data.pop("duration_nights", None)
            update_data.pop("duration_days", None)
            trip.duration_nights = nights_calc
            trip.duration_days = days_calc

    for field, value in update_data.items():
        setattr(trip, field, value)

    if not has_dates and trip.duration_nights is not None:
        trip.duration_days = trip.duration_nights + 1
        
    trip.version += 1
    db.commit()
    db.refresh(trip)

    create_audit_log(
        db=db,
        action="Trip Step 1 Updated",
        entity_type="Trip",
        entity_id=trip.id,
        user_id=current_user.id
    )
    return trip

@router.delete("/{trip_id}")
def delete_trip(
    trip_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
        
    user_roles = [r.name for r in current_user.roles]
    if "Super Admin" not in user_roles and trip.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this trip")
        
    db.delete(trip)
    db.commit()
    return {"message": "Trip deleted successfully"}
