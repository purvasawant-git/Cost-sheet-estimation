from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Numeric, Text, JSON, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class Trip(Base):
    __tablename__ = "trips"

    id = Column(Integer, primary_key=True, index=True)
    trip_name = Column(String(255), nullable=False)
    client_name = Column(String(255), nullable=True, default="")
    duration_days = Column(Integer, nullable=False, default=1)
    duration_nights = Column(Integer, default=0)
    
    category_id = Column(Integer, ForeignKey("trip_categories.id"), nullable=True)
    type_id = Column(Integer, ForeignKey("trip_types.id"), nullable=True)
    planning_mode_id = Column(Integer, ForeignKey("planning_modes.id"), nullable=True)
    is_dmc = Column(Boolean, default=False, nullable=False)
    
    status = Column(String(50), default="Draft", index=True) # Draft, Pending Approval, Changes Requested, Approved
    version = Column(Integer, default=1)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    category = relationship("TripCategory")
    trip_type = relationship("TripType")
    planning_mode = relationship("PlanningMode")
    created_by = relationship("User")

    edit_accesses = relationship("TripEditAccess", back_populates="trip", cascade="all, delete-orphan")
    basic_info = relationship("TripBasicInfo", back_populates="trip", uselist=False, cascade="all, delete-orphan")
    participants = relationship("TripParticipants", back_populates="trip", uselist=False, cascade="all, delete-orphan")
    travel_segments = relationship("TripTravelSegment", back_populates="trip", cascade="all, delete-orphan")
    accommodations = relationship("TripAccommodation", back_populates="trip", cascade="all, delete-orphan")
    meals = relationship("TripMeal", back_populates="trip", cascade="all, delete-orphan")
    activities = relationship("TripActivity", back_populates="trip", cascade="all, delete-orphan")
    visas = relationship("TripVisa", back_populates="trip", cascade="all, delete-orphan")
    insurances = relationship("TripInsurance", back_populates="trip", cascade="all, delete-orphan")
    overheads = relationship("TripOverhead", back_populates="trip", cascade="all, delete-orphan")
    cost_summary = relationship("TripCostSummary", back_populates="trip", uselist=False, cascade="all, delete-orphan")
    approvals = relationship("TripApproval", back_populates="trip", cascade="all, delete-orphan")


class TripEditAccess(Base):
    __tablename__ = "trip_edit_access"
    __table_args__ = (
        UniqueConstraint("trip_id", "user_id", name="uq_trip_edit_access_trip_user"),
    )

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    granted_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="edit_accesses")
    user = relationship("User", foreign_keys=[user_id])
    granted_by = relationship("User", foreign_keys=[granted_by_id])

class TripBasicInfo(Base):
    __tablename__ = "trip_basic_info"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), unique=True, nullable=False)
    hotel_category = Column(String(100), default="Standard")
    meal_plan = Column(String(100), default="Full Board")
    vehicle_type = Column(String(100), default="Luxury Coach")
    currency = Column(String(10), default="INR")
    exchange_rate = Column(Numeric(12, 4), default=1.0)
    travel_start_date = Column(String(50), nullable=True)
    travel_end_date = Column(String(50), nullable=True)
    primary_destination = Column(String(255), nullable=True)
    origin_city = Column(String(255), nullable=True)
    special_instructions = Column(Text, nullable=True)

    trip = relationship("Trip", back_populates="basic_info")

class TripParticipants(Base):
    __tablename__ = "trip_participants"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), unique=True, nullable=False)
    girls_count = Column(Integer, default=0)
    boys_count = Column(Integer, default=0)
    student_room_type = Column(String(50), default="Triple") # Single, Double, Triple
    girls_room_type = Column(String(50), default="Triple")
    boys_room_type = Column(String(50), default="Triple")
    
    female_faculty_count = Column(Integer, default=0)
    male_faculty_count = Column(Integer, default=0)
    faculty_room_type = Column(String(50), default="Double") # Single, Double, Triple
    female_faculty_room_type = Column(String(50), default="Double")
    male_faculty_room_type = Column(String(50), default="Double")

    female_staff_count = Column(Integer, default=0)
    male_staff_count = Column(Integer, default=0)
    staff_room_type = Column(String(50), default="Single") # Single, Double, Triple
    female_staff_room_type = Column(String(50), default="Single")
    male_staff_room_type = Column(String(50), default="Single")

    allocation_details = Column(JSON, nullable=True)
    foc_count = Column(Integer, default=0)
    foc_room_type = Column(String(50), default="Single")

    tour_managers_count = Column(Integer, default=0)
    local_guides_count = Column(Integer, default=0)

    trip = relationship("Trip", back_populates="participants")

class TripTravelSegment(Base):
    __tablename__ = "trip_travel_segments"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    transport_type = Column(String(100), nullable=False) # Flight, Train, Bus, Private Coach, Ferry
    vendor_name = Column(String(255), nullable=True)
    departure_city = Column(String(255), nullable=True)
    arrival_city = Column(String(255), nullable=True)
    booking_reference = Column(String(100), nullable=True)
    total_cost = Column(Numeric(14, 2), default=0.0)
    notes = Column(Text, nullable=True)
    fare_details = Column(JSON, nullable=True)

    trip = relationship("Trip", back_populates="travel_segments")

class TripAccommodation(Base):
    __tablename__ = "trip_accommodations"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    hotel_name = Column(String(255), nullable=True, default="Hotel #1")
    city = Column(String(255), nullable=True)
    nights = Column(Integer, default=1)
    check_in = Column(String(50), nullable=True)
    check_out = Column(String(50), nullable=True)
    student_room_type = Column(String(50), default="Triple") # Triple or Quad
    double_rooms_count = Column(Integer, default=0)
    triple_rooms_count = Column(Integer, default=0)
    single_rooms_count = Column(Integer, default=0)
    quad_rooms_count = Column(Integer, default=0)
    cost_per_room_night = Column(Numeric(14, 2), default=0.0)
    single_room_cost = Column(Numeric(14, 2), default=0.0)
    double_room_cost = Column(Numeric(14, 2), default=0.0)
    triple_room_cost = Column(Numeric(14, 2), default=0.0)
    meal_included = Column(Boolean, default=False)
    total_room_cost = Column(Numeric(14, 2), default=0.0)
    category_details = Column(JSON, nullable=True)

    trip = relationship("Trip", back_populates="accommodations")

class TripMeal(Base):
    __tablename__ = "trip_meals"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    meal_type = Column(String(100), nullable=False) # Breakfast, Lunch, Dinner, Packed Snacks
    vendor_name = Column(String(255), nullable=True)
    total_cost = Column(Numeric(14, 2), default=0.0) # Group total cost
    notes = Column(Text, nullable=True)

    trip = relationship("Trip", back_populates="meals")

class TripActivity(Base):
    __tablename__ = "trip_activities"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    activity_name = Column(String(255), nullable=False)
    location = Column(String(255), nullable=True)
    total_cost = Column(Numeric(14, 2), default=0.0)
    notes = Column(Text, nullable=True)

    trip = relationship("Trip", back_populates="activities")

class TripVisa(Base):
    __tablename__ = "trip_visas"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    country = Column(String(100), nullable=False)
    per_person_cost = Column(Numeric(14, 2), default=0.0)
    total_applicants = Column(Integer, default=0)
    total_cost = Column(Numeric(14, 2), default=0.0)

    trip = relationship("Trip", back_populates="visas")

class TripInsurance(Base):
    __tablename__ = "trip_insurances"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    provider = Column(String(255), nullable=False)
    per_person_cost = Column(Numeric(14, 2), default=0.0)
    total_insured = Column(Integer, default=0)
    total_cost = Column(Numeric(14, 2), default=0.0)

    trip = relationship("Trip", back_populates="insurances")

class TripOverhead(Base):
    __tablename__ = "trip_overheads"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False)
    category = Column(String(100), nullable=False) # Tour Manager, Contingency, Office Markup, Tips, Toll & Parking
    description = Column(String(255), nullable=True)
    total_cost = Column(Numeric(14, 2), default=0.0)

    trip = relationship("Trip", back_populates="overheads")

class TripCostSummary(Base):
    __tablename__ = "trip_cost_summaries"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), unique=True, nullable=False)
    total_direct_costs = Column(Numeric(14, 2), default=0.0)
    overheads_cost = Column(Numeric(14, 2), default=0.0)
    subtotal = Column(Numeric(14, 2), default=0.0)
    bucket_foreign_amount = Column(Numeric(14, 2), default=0.0)
    bucket_inr_amount = Column(Numeric(14, 2), default=0.0)
    
    margin_type = Column(String(20), default="percentage")
    margin_percentage = Column(Numeric(6, 2), default=10.0)
    margin_amount = Column(Numeric(14, 2), default=0.0)
    quoted_cost = Column(Numeric(14, 2), default=0.0)
    contingency_percentage = Column(Numeric(6, 2), default=0.0)
    contingency_amount = Column(Numeric(14, 2), default=0.0)
    total_before_tax = Column(Numeric(14, 2), default=0.0)
    
    gst_percentage = Column(Numeric(6, 2), default=5.0)
    gst_amount = Column(Numeric(14, 2), default=0.0)
    tcs_type = Column(String(20), default="percentage")
    tcs_percentage = Column(Numeric(6, 2), default=0.0)
    tcs_amount = Column(Numeric(14, 2), default=0.0)
    tds_percentage = Column(Numeric(6, 2), default=0.0)
    tds_amount = Column(Numeric(14, 2), default=0.0)
    
    grand_total = Column(Numeric(14, 2), default=0.0)
    total_students = Column(Integer, default=0)
    payable_count = Column(Integer, default=0)
    cost_per_student = Column(Numeric(14, 2), default=0.0)
    cost_per_payable_pax = Column(Numeric(14, 2), default=0.0)
    cost_per_student_before_tax = Column(Numeric(14, 2), default=0.0)
    cost_per_payable_pax_before_tax = Column(Numeric(14, 2), default=0.0)
    net_profit = Column(Numeric(14, 2), default=0.0)

    trip = relationship("Trip", back_populates="cost_summary")

class TripApproval(Base):
    __tablename__ = "trip_approvals"

    id = Column(Integer, primary_key=True, index=True)
    trip_id = Column(Integer, ForeignKey("trips.id", ondelete="CASCADE"), nullable=False, index=True)
    approver_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    submitted_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    submitted_at = Column(DateTime, nullable=True)
    reviewed_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    action = Column(String(50), nullable=False) # Pending Approval, Approved, Changes Requested
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    trip = relationship("Trip", back_populates="approvals")
    approver = relationship("User", foreign_keys=[approver_id])
    submitted_by = relationship("User", foreign_keys=[submitted_by_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id])

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(100), nullable=False)
    entity_id = Column(Integer, nullable=True)
    changes = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

    user = relationship("User")
