from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
from decimal import Decimal
from app.schemas.classification import ClassificationItem
from app.schemas.user import UserOut

# Step 1: Base Trip
class TripBase(BaseModel):
    trip_name: str
    client_name: Optional[str] = ""
    duration_days: int = 1
    duration_nights: Optional[int] = 0
    category_id: Optional[int] = None
    type_id: Optional[int] = None
    planning_mode_id: Optional[int] = None
    is_dmc: Optional[bool] = False

class TripCreate(TripBase):
    origin_city: Optional[str] = None
    primary_destination: Optional[str] = None
    travel_start_date: Optional[str] = None
    travel_end_date: Optional[str] = None
    currency: Optional[str] = "INR"
    exchange_rate: Optional[Decimal] = Decimal("1.0")

class TripUpdate(BaseModel):
    trip_name: Optional[str] = None
    client_name: Optional[str] = None
    duration_days: Optional[int] = None
    duration_nights: Optional[int] = None
    category_id: Optional[int] = None
    type_id: Optional[int] = None
    planning_mode_id: Optional[int] = None
    is_dmc: Optional[bool] = None
    status: Optional[str] = None

# Step 2: Basic Info
class TripBasicInfoSchema(BaseModel):
    hotel_category: Optional[str] = "Standard"
    meal_plan: Optional[str] = "Full Board"
    vehicle_type: Optional[str] = "Luxury Coach"
    currency: Optional[str] = "INR"
    exchange_rate: Optional[Decimal] = Decimal("1.0")
    travel_start_date: Optional[str] = None
    travel_end_date: Optional[str] = None
    primary_destination: Optional[str] = None
    origin_city: Optional[str] = None
    special_instructions: Optional[str] = None

    class Config:
        from_attributes = True

# Step 3: Participants
class TripParticipantsSchema(BaseModel):
    girls_count: int = 0
    boys_count: int = 0
    student_room_type: Optional[str] = "Triple"
    girls_room_type: Optional[str] = "Triple"
    boys_room_type: Optional[str] = "Triple"

    female_faculty_count: int = 0
    male_faculty_count: int = 0
    faculty_room_type: Optional[str] = "Double"
    female_faculty_room_type: Optional[str] = "Double"
    male_faculty_room_type: Optional[str] = "Double"

    female_staff_count: int = 0
    male_staff_count: int = 0
    staff_room_type: Optional[str] = "Single"
    female_staff_room_type: Optional[str] = "Single"
    male_staff_room_type: Optional[str] = "Single"

    tour_managers_count: int = 0
    local_guides_count: int = 0
    foc_count: Optional[int] = 0
    foc_room_type: Optional[str] = "Single"
    allocation_details: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

# Step 4: Travel Segment
class TripTravelSegmentSchema(BaseModel):
    id: Optional[int] = None
    transport_type: str
    vendor_name: Optional[str] = None
    departure_city: Optional[str] = None
    arrival_city: Optional[str] = None
    booking_reference: Optional[str] = None
    total_cost: Decimal = Decimal("0.0")
    notes: Optional[str] = None
    fare_details: Optional[Any] = None

    class Config:
        from_attributes = True

# Step 5: Accommodation
class TripAccommodationSchema(BaseModel):
    id: Optional[int] = None
    hotel_name: Optional[str] = "Hotel #1"
    city: Optional[str] = None
    nights: Optional[int] = 1
    check_in: Optional[str] = None
    check_out: Optional[str] = None
    student_room_type: Optional[str] = "Triple"
    double_rooms_count: int = 0
    triple_rooms_count: int = 0
    single_rooms_count: int = 0
    quad_rooms_count: int = 0
    cost_per_room_night: Decimal = Decimal("0.0")
    single_room_cost: Decimal = Decimal("0.0")
    double_room_cost: Decimal = Decimal("0.0")
    triple_room_cost: Decimal = Decimal("0.0")
    meal_included: Optional[bool] = False
    total_room_cost: Decimal = Decimal("0.0")
    category_details: Optional[Any] = None

    class Config:
        from_attributes = True

# Step 6: Meal
class TripMealSchema(BaseModel):
    id: Optional[int] = None
    meal_type: str
    vendor_name: Optional[str] = None
    total_cost: Decimal = Decimal("0.0")
    notes: Optional[str] = None

    class Config:
        from_attributes = True

# Step 7: Activity
class TripActivitySchema(BaseModel):
    id: Optional[int] = None
    activity_name: str
    location: Optional[str] = None
    total_cost: Decimal = Decimal("0.0")
    notes: Optional[str] = None

    class Config:
        from_attributes = True

# Step 8: Visa
class TripVisaSchema(BaseModel):
    id: Optional[int] = None
    country: str
    per_person_cost: Decimal = Decimal("0.0")
    total_applicants: int = 0
    total_cost: Decimal = Decimal("0.0")

    class Config:
        from_attributes = True

# Step 9: Insurance
class TripInsuranceSchema(BaseModel):
    id: Optional[int] = None
    provider: str
    per_person_cost: Decimal = Decimal("0.0")
    total_insured: int = 0
    total_cost: Decimal = Decimal("0.0")

    class Config:
        from_attributes = True

# Step 10: Overhead
class TripOverheadSchema(BaseModel):
    id: Optional[int] = None
    category: str
    description: Optional[str] = None
    total_cost: Decimal = Decimal("0.0")

    class Config:
        from_attributes = True

# Step 11: Cost Summary
class TripCostSummarySchema(BaseModel):
    total_direct_costs: Decimal = Decimal("0.0")
    overheads_cost: Decimal = Decimal("0.0")
    subtotal: Decimal = Decimal("0.0")
    bucket_foreign_amount: Decimal = Decimal("0.0")
    bucket_inr_amount: Decimal = Decimal("0.0")
    
    margin_type: Optional[str] = "percentage"
    margin_percentage: Decimal = Decimal("10.0")
    margin_amount: Decimal = Decimal("0.0")
    quoted_cost: Decimal = Decimal("0.0")
    contingency_percentage: Decimal = Decimal("0.0")
    contingency_amount: Decimal = Decimal("0.0")
    total_before_tax: Decimal = Decimal("0.0")
    
    gst_percentage: Decimal = Decimal("5.0")
    gst_amount: Decimal = Decimal("0.0")
    tcs_type: Optional[str] = "percentage"
    tcs_percentage: Decimal = Decimal("0.0")
    tcs_amount: Decimal = Decimal("0.0")
    tds_percentage: Decimal = Decimal("0.0")
    tds_amount: Decimal = Decimal("0.0")
    
    grand_total: Decimal = Decimal("0.0")
    total_students: int = 0
    payable_count: int = 0
    cost_per_student: Decimal = Decimal("0.0")
    cost_per_payable_pax: Decimal = Decimal("0.0")
    cost_per_student_before_tax: Decimal = Decimal("0.0")
    cost_per_payable_pax_before_tax: Decimal = Decimal("0.0")
    price_per_person_before_tax: Optional[Decimal] = Decimal("0.0")
    price_per_person_after_tax: Optional[Decimal] = Decimal("0.0")
    net_profit: Decimal = Decimal("0.0")

    class Config:
        from_attributes = True

# Trip Edit Access
class TripEditAccessGrant(BaseModel):
    email: str


class TripEditAccessOut(BaseModel):
    id: int
    trip_id: int
    user_id: int
    granted_by_id: Optional[int] = None
    created_at: datetime
    user: Optional[UserOut] = None

    class Config:
        from_attributes = True


# Approval
class TripApprovalCreate(BaseModel):
    action: str # Pending Approval, Approved, Changes Requested
    comment: Optional[str] = None

class TripApprovalSchema(BaseModel):
    id: int
    trip_id: int
    approver: Optional[UserOut] = None
    submitted_by: Optional[UserOut] = None
    submitted_at: Optional[datetime] = None
    reviewed_by: Optional[UserOut] = None
    reviewed_at: Optional[datetime] = None
    action: str
    comment: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Full Trip Out
class TripOut(BaseModel):
    id: int
    trip_name: str
    client_name: Optional[str] = ""
    duration_days: int
    duration_nights: Optional[int] = 0
    category_id: Optional[int] = None
    type_id: Optional[int] = None
    planning_mode_id: Optional[int] = None
    is_dmc: Optional[bool] = False
    status: str
    version: int
    created_by_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    category: Optional[ClassificationItem] = None
    trip_type: Optional[ClassificationItem] = None
    planning_mode: Optional[ClassificationItem] = None
    created_by: Optional[UserOut] = None
    edit_accesses: List[TripEditAccessOut] = []

    basic_info: Optional[TripBasicInfoSchema] = None
    participants: Optional[TripParticipantsSchema] = None
    travel_segments: List[TripTravelSegmentSchema] = []
    accommodations: List[TripAccommodationSchema] = []
    meals: List[TripMealSchema] = []
    activities: List[TripActivitySchema] = []
    visas: List[TripVisaSchema] = []
    insurances: List[TripInsuranceSchema] = []
    overheads: List[TripOverheadSchema] = []
    cost_summary: Optional[TripCostSummarySchema] = None
    approvals: List[TripApprovalSchema] = []

    class Config:
        from_attributes = True
