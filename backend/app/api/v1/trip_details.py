from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models.user import User
from app.models.trip import (
    Trip,
    TripBasicInfo,
    TripParticipants,
    TripTravelSegment,
    TripAccommodation,
    TripMeal,
    TripActivity,
    TripVisa,
    TripInsurance,
    TripOverhead,
    TripCostSummary,
)
from app.schemas.trip import (
    TripOut,
    TripBasicInfoSchema,
    TripParticipantsSchema,
    TripTravelSegmentSchema,
    TripAccommodationSchema,
    TripMealSchema,
    TripActivitySchema,
    TripVisaSchema,
    TripInsuranceSchema,
    TripOverheadSchema,
    TripCostSummarySchema,
    TripApprovalCreate,
    TripApprovalSchema
)
from app.services.cost_calculator import calculate_trip_costs
from app.services.room_allocation import calculate_total_room_allocation
from app.services.approval_service import record_approval_action
from app.services.audit_service import create_audit_log

from app.models.trip import AuditLog

router = APIRouter()

def check_trip_edit_permission(trip: Trip, user: User):
    """
    Ensures that operators can only edit their own trips, and only when in Draft or Revision Required.
    Super Admin has full override permissions at any state.
    """
    user_roles = [r.name for r in user.roles]
    is_super_admin = "Super Admin" in user_roles
    
    if not is_super_admin and trip.created_by_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: You can only edit cost sheets assigned to or created by you."
        )
        
    if not is_super_admin and trip.status in ["Pending Review", "Approved"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This cost sheet is locked in '{trip.status}' status and cannot be modified by operators."
        )

def sync_trip_cost_summary(db: Session, trip: Trip):
    """Calculates authoritative financial summary and updates the database record."""
    calc_data = calculate_trip_costs(trip)
    cs = trip.cost_summary
    if not cs:
        cs = TripCostSummary(trip_id=trip.id)
        db.add(cs)
    
    for key, val in calc_data.items():
        setattr(cs, key, val)
        
    db.commit()
    db.refresh(trip)

# Step 2: Basic Info
@router.put("/{trip_id}/basic-info", response_model=TripOut)
def update_basic_info(
    trip_id: int,
    info_in: TripBasicInfoSchema,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    
    check_trip_edit_permission(trip, user)
    
    if not trip.basic_info:
        trip.basic_info = TripBasicInfo(trip_id=trip.id)
        db.add(trip.basic_info)
        
    for k, v in info_in.model_dump(exclude_unset=True).items():
        setattr(trip.basic_info, k, v)

    # Strictly enforce: trip nights and days are calculated solely from start date and end date
    if trip.basic_info.travel_start_date and trip.basic_info.travel_end_date:
        try:
            start = datetime.strptime(trip.basic_info.travel_start_date[:10], "%Y-%m-%d").date()
            end = datetime.strptime(trip.basic_info.travel_end_date[:10], "%Y-%m-%d").date()
            nights = max(0, (end - start).days)
            trip.duration_nights = nights
            trip.duration_days = nights + 1
        except Exception:
            pass
        
    db.commit()
    db.refresh(trip)
    return trip

# Step 3: Participants
@router.put("/{trip_id}/participants", response_model=TripOut)
def update_participants(
    trip_id: int,
    part_in: TripParticipantsSchema,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
        
    check_trip_edit_permission(trip, user)
        
    if not trip.participants:
        trip.participants = TripParticipants(trip_id=trip.id)
        db.add(trip.participants)
        
    for k, v in part_in.model_dump(exclude_unset=True).items():
        setattr(trip.participants, k, v)
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Room Allocation preview
@router.post("/{trip_id}/room-allocation/calculate")
def get_room_allocation(
    trip_id: int,
    params: Dict[str, Any],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip or not trip.participants:
        raise HTTPException(status_code=404, detail="Trip or participants not found")
        
    p = trip.participants
    student_mode = params.get("student_room_type") or getattr(p, "student_room_type", "Triple") or "Triple"
    faculty_mode = params.get("faculty_room_type") or getattr(p, "faculty_room_type", "Double") or "Double"
    staff_mode = params.get("staff_room_type") or getattr(p, "staff_room_type", "Single") or "Single"
    manager_mode = params.get("manager_room_type", "Single")
    guide_mode = params.get("guide_room_type", "Single")

    result = calculate_total_room_allocation(
        girls_count=p.girls_count or 0,
        boys_count=p.boys_count or 0,
        female_faculty_count=p.female_faculty_count or 0,
        male_faculty_count=p.male_faculty_count or 0,
        female_staff_count=getattr(p, "female_staff_count", 0) or 0,
        male_staff_count=getattr(p, "male_staff_count", 0) or 0,
        tour_managers_count=p.tour_managers_count or 0,
        local_guides_count=p.local_guides_count or 0,
        student_room_type=student_mode,
        girls_room_type=params.get("girls_room_type") or getattr(p, "girls_room_type", student_mode),
        boys_room_type=params.get("boys_room_type") or getattr(p, "boys_room_type", student_mode),
        faculty_room_type=faculty_mode,
        female_faculty_room_type=params.get("female_faculty_room_type") or getattr(p, "female_faculty_room_type", faculty_mode),
        male_faculty_room_type=params.get("male_faculty_room_type") or getattr(p, "male_faculty_room_type", faculty_mode),
        staff_room_type=staff_mode,
        female_staff_room_type=params.get("female_staff_room_type") or getattr(p, "female_staff_room_type", staff_mode),
        male_staff_room_type=params.get("male_staff_room_type") or getattr(p, "male_staff_room_type", staff_mode),
        manager_room_type=manager_mode,
        guide_room_type=guide_mode
    )
    return result

# Step 4: Travel Segments
@router.put("/{trip_id}/travel-segments", response_model=TripOut)
def update_travel_segments(
    trip_id: int,
    segments: List[TripTravelSegmentSchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripTravelSegment).filter(TripTravelSegment.trip_id == trip.id).delete()
    for seg in segments:
        data = seg.model_dump(exclude={"id"})
        db.add(TripTravelSegment(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 5: Accommodations
@router.put("/{trip_id}/accommodations", response_model=TripOut)
def update_accommodations(
    trip_id: int,
    accommodations: List[TripAccommodationSchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripAccommodation).filter(TripAccommodation.trip_id == trip.id).delete()
    for acc in accommodations:
        data = acc.model_dump(exclude={"id"})
        db.add(TripAccommodation(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 6: Meals
@router.put("/{trip_id}/meals", response_model=TripOut)
def update_meals(
    trip_id: int,
    meals: List[TripMealSchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripMeal).filter(TripMeal.trip_id == trip.id).delete()
    for m in meals:
        data = m.model_dump(exclude={"id"})
        db.add(TripMeal(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 7: Activities
@router.put("/{trip_id}/activities", response_model=TripOut)
def update_activities(
    trip_id: int,
    activities: List[TripActivitySchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripActivity).filter(TripActivity.trip_id == trip.id).delete()
    for a in activities:
        data = a.model_dump(exclude={"id"})
        db.add(TripActivity(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 8: Visas
@router.put("/{trip_id}/visas", response_model=TripOut)
def update_visas(
    trip_id: int,
    visas: List[TripVisaSchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripVisa).filter(TripVisa.trip_id == trip.id).delete()
    for v in visas:
        data = v.model_dump(exclude={"id"})
        db.add(TripVisa(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 9: Insurances
@router.put("/{trip_id}/insurances", response_model=TripOut)
def update_insurances(
    trip_id: int,
    insurances: List[TripInsuranceSchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripInsurance).filter(TripInsurance.trip_id == trip.id).delete()
    for i in insurances:
        data = i.model_dump(exclude={"id"})
        db.add(TripInsurance(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 10: Overheads
@router.put("/{trip_id}/overheads", response_model=TripOut)
def update_overheads(
    trip_id: int,
    overheads: List[TripOverheadSchema],
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    check_trip_edit_permission(trip, user)
        
    db.query(TripOverhead).filter(TripOverhead.trip_id == trip.id).delete()
    for o in overheads:
        data = o.model_dump(exclude={"id"})
        db.add(TripOverhead(trip_id=trip.id, **data))
        
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)
    return trip

# Step 11: Cost Summary percentages update & recalculation
@router.put("/{trip_id}/cost-summary", response_model=TripOut)
def update_cost_summary(
    trip_id: int,
    summary_in: TripCostSummarySchema,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
        
    check_trip_edit_permission(trip, user)

    cs = trip.cost_summary
    if not cs:
        cs = TripCostSummary(trip_id=trip.id)
        db.add(cs)
        
    old_margin_pct = float(cs.margin_percentage or 0)
    old_margin_amt = float(cs.margin_amount or 0)
    old_quoted = float(cs.quoted_cost or 0)
    old_grand = float(cs.grand_total or 0)
        
    if summary_in.margin_type:
        cs.margin_type = summary_in.margin_type
    cs.margin_percentage = summary_in.margin_percentage
    if summary_in.margin_amount is not None:
        cs.margin_amount = summary_in.margin_amount
    cs.contingency_percentage = summary_in.contingency_percentage
    cs.gst_percentage = summary_in.gst_percentage
    if summary_in.tcs_type:
        cs.tcs_type = summary_in.tcs_type
    cs.tcs_percentage = summary_in.tcs_percentage
    if summary_in.tcs_amount is not None:
        cs.tcs_amount = summary_in.tcs_amount
    cs.tds_percentage = summary_in.tds_percentage
    
    db.commit()
    db.refresh(trip)
    sync_trip_cost_summary(db, trip)

    # Detect & log change diffs if updated by Super Admin
    user_roles = [r.name for r in user.roles]
    if "Super Admin" in user_roles:
        new_margin_pct = float(cs.margin_percentage or 0)
        new_margin_amt = float(cs.margin_amount or 0)
        new_quoted = float(cs.quoted_cost or 0)
        new_grand = float(cs.grand_total or 0)

        diffs = {}
        if abs(old_margin_pct - new_margin_pct) > 0.05:
            diffs["Margin %"] = f"{old_margin_pct:.1f}% → {new_margin_pct:.1f}%"
        if abs(old_margin_amt - new_margin_amt) > 1.0:
            diffs["Margin Amount"] = f"₹{old_margin_amt:,.0f} → ₹{new_margin_amt:,.0f}"
        if abs(old_quoted - new_quoted) > 1.0:
            diffs["Quoted Cost"] = f"₹{old_quoted:,.0f} → ₹{new_quoted:,.0f}"
        if abs(old_grand - new_grand) > 1.0:
            diffs["Grand Total"] = f"₹{old_grand:,.0f} → ₹{new_grand:,.0f}"

        if diffs:
            create_audit_log(
                db=db,
                action="Super Admin Modified Commercials",
                entity_type="Trip",
                entity_id=trip.id,
                user_id=user.id,
                changes=diffs
            )

    return trip

# Approvals
@router.post("/{trip_id}/approvals", response_model=TripApprovalSchema)
def submit_approval(
    trip_id: int,
    approval_in: TripApprovalCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
        
    approval = record_approval_action(
        db=db,
        trip=trip,
        user=user,
        action=approval_in.action,
        comment=approval_in.comment
    )
    return approval

# Change Diff Log Endpoint for Operators & Super Admins
@router.get("/{trip_id}/changes")
def get_trip_admin_changes(
    trip_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    trip = db.query(Trip).filter(Trip.id == trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
        
    logs = db.query(AuditLog).filter(
        AuditLog.entity_type == "Trip",
        AuditLog.entity_id == trip_id,
        AuditLog.action.ilike("%Super Admin%")
    ).order_by(AuditLog.timestamp.desc()).all()
    
    return [
        {
            "id": l.id,
            "action": l.action,
            "changes": l.changes,
            "timestamp": l.timestamp.isoformat(),
            "admin_name": l.user.full_name if l.user else "Super Admin"
        }
        for l in logs
    ]
