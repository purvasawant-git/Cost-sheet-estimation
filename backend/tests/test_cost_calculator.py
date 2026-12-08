import pytest
from decimal import Decimal
from app.core.database import SessionLocal, Base, engine
from app.models.trip import Trip, TripParticipants, TripTravelSegment, TripCostSummary
from app.services.cost_calculator import calculate_trip_costs

def setup_module(module):
    Base.metadata.create_all(bind=engine)

def test_cost_calculation_per_student_divisor():
    db = SessionLocal()
    # Create test trip
    trip = Trip(trip_name="Test Calculation Trip", client_name="Test School", duration_days=3)
    db.add(trip)
    db.flush()
    
    # 20 girls, 20 boys = 40 students. 2 faculty, 1 guide
    part = TripParticipants(
        trip_id=trip.id,
        girls_count=20,
        boys_count=20,
        female_faculty_count=2,
        local_guides_count=1
    )
    db.add(part)
    
    # Direct cost = 100,000
    seg = TripTravelSegment(trip_id=trip.id, transport_type="Bus", total_cost=Decimal("100000.00"))
    db.add(seg)
    
    # 0% margin, 0% contingency, 0% tax for pure divisor check
    cs = TripCostSummary(
        trip_id=trip.id,
        margin_percentage=Decimal("0.0"),
        contingency_percentage=Decimal("0.0"),
        gst_percentage=Decimal("0.0"),
        tcs_percentage=Decimal("0.0"),
        tds_percentage=Decimal("0.0")
    )
    db.add(cs)
    db.commit()
    
    calc = calculate_trip_costs(trip)
    # Total students = 40 (NOT 43 pax)
    assert calc["total_students"] == 40
    assert calc["grand_total"] == Decimal("100000.00")
    # Cost per student = 100000 / 40 = 2500.00
    assert calc["cost_per_student"] == Decimal("2500.00")
    assert calc["cost_per_student_before_tax"] == Decimal("2500.00")
    assert calc["cost_per_student_after_tax"] == Decimal("2500.00")
    
    db.delete(trip)
    db.commit()
    db.close()

def test_price_per_person_before_and_after_tax():
    db = SessionLocal()
    trip = Trip(trip_name="Test Tax Separation Trip", client_name="School A", duration_days=4)
    db.add(trip)
    db.flush()

    # 10 paying students
    part = TripParticipants(
        trip_id=trip.id,
        girls_count=5,
        boys_count=5,
        female_faculty_count=1,
        local_guides_count=1
    )
    db.add(part)

    # Direct cost = 100,000
    seg = TripTravelSegment(trip_id=trip.id, transport_type="Flight", total_cost=Decimal("100000.00"))
    db.add(seg)

    # 10% margin, 5% GST -> Quoted Cost = 110,000, GST = 5,500, Grand Total = 115,500
    cs = TripCostSummary(
        trip_id=trip.id,
        margin_percentage=Decimal("10.0"),
        contingency_percentage=Decimal("0.0"),
        gst_percentage=Decimal("5.0"),
        tcs_percentage=Decimal("0.0"),
        tds_percentage=Decimal("0.0")
    )
    db.add(cs)
    db.commit()

    calc = calculate_trip_costs(trip)
    assert calc["quoted_cost"] == Decimal("110000.00")
    assert calc["grand_total"] == Decimal("115500.00")
    assert calc["payable_count"] == 10
    # Price per person before tax = Net Cost (before margin) / 10 = 100,000 / 10 = 10,000
    assert calc["cost_per_student_before_tax"] == Decimal("10000.00")
    # Price per person after tax = 115,500 / 10 = 11,550
    assert calc["cost_per_student_after_tax"] == Decimal("11550.00")

    db.delete(trip)
    db.commit()
    db.close()

def test_commercial_and_fit_payable_count():
    from app.models.classification import TripType
    db = SessionLocal()
    
    comm_type = db.query(TripType).filter(TripType.name.like("%Commercial%")).first()
    if not comm_type:
        comm_type = TripType(name="Commercial Trip", is_active=True)
        db.add(comm_type)
        db.flush()

    fit_type = db.query(TripType).filter(TripType.name.like("%FIT%")).first()
    if not fit_type:
        fit_type = TripType(name="FIT Trip", is_active=True)
        db.add(fit_type)
        db.flush()

    # Commercial trip test: 10 girls, 10 boys, 5 female adults, 5 male adults, 2 staff
    # Total kids = 20, Total adults = 10 -> Total payable = 30 (staff of 2 is absorbed)
    trip_comm = Trip(trip_name="Commercial Tour", client_name="Corp", duration_days=4, type_id=comm_type.id)
    db.add(trip_comm)
    db.flush()

    part_comm = TripParticipants(
        trip_id=trip_comm.id,
        girls_count=10,
        boys_count=10,
        female_faculty_count=5,
        male_faculty_count=5,
        female_staff_count=2
    )
    db.add(part_comm)
    db.commit()

    calc_comm = calculate_trip_costs(trip_comm)
    assert calc_comm["payable_count"] == 30

    # FIT trip test: 2 kids (1 girl, 1 boy), 2 adults (1 female, 1 male), 1 guide
    # Total payable = 4 (guide is excluded)
    trip_fit = Trip(trip_name="FIT Family Tour", client_name="Family", duration_days=5, type_id=fit_type.id)
    db.add(trip_fit)
    db.flush()

    part_fit = TripParticipants(
        trip_id=trip_fit.id,
        girls_count=1,
        boys_count=1,
        female_faculty_count=1,
        male_faculty_count=1,
        female_staff_count=1
    )
    db.add(part_fit)
    db.commit()

    calc_fit = calculate_trip_costs(trip_fit)
    assert calc_fit["payable_count"] == 4

    db.delete(trip_comm)
    db.delete(trip_fit)
    db.commit()
    db.close()
