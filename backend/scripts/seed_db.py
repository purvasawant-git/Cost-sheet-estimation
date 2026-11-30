import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.database import Base, engine, SessionLocal
from app.core.security import get_password_hash
from app.models.user import User, Role
from app.models.classification import TripCategory, TripType, PlanningMode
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
    TripCostSummary
)
from app.services.cost_calculator import calculate_trip_costs

def seed():
    print("🌱 Initializing and dropping old tables if necessary...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # 1. Roles
    roles = {
        "Super Admin": "Full administrator privileges across the entire system",
        "Operator": "Trip cost sheet creator and editor",
        "Senior Manager": "Department approval authority",
        "Finance Manager": "Commercial and financial signoff authority"
    }
    role_objs = {}
    for r_name, r_desc in roles.items():
        role = db.query(Role).filter(Role.name == r_name).first()
        if not role:
            role = Role(name=r_name, description=r_desc)
            db.add(role)
            db.flush()
        role_objs[r_name] = role

    # 2. Users (Super Admin and Operator)
    admin_user = db.query(User).filter(User.email == "admin@vexplore.com").first()
    if not admin_user:
        admin_user = User(
            email="admin@vexplore.com",
            full_name="V-Explore Super Admin",
            hashed_password=get_password_hash("AdminPassword@123"),
            is_active=True
        )
        admin_user.roles.append(role_objs["Super Admin"])
        db.add(admin_user)
        db.flush()
        print("  ✅ Created Super Admin: admin@vexplore.com / AdminPassword@123")

    operator_user = db.query(User).filter(User.email == "operator@vexplore.com").first()
    if not operator_user:
        operator_user = User(
            email="operator@vexplore.com",
            full_name="V-Explore Lead Operator",
            hashed_password=get_password_hash("OperatorPassword@123"),
            is_active=True
        )
        operator_user.roles.append(role_objs["Operator"])
        db.add(operator_user)
        db.flush()
        print("  ✅ Created Operator: operator@vexplore.com / OperatorPassword@123")

    # 3. Classifications
    categories = ["Domestic", "International"]
    cat_objs = {}
    for c in categories:
        cat = db.query(TripCategory).filter(TripCategory.name == c).first()
        if not cat:
            cat = TripCategory(name=c, is_active=True)
            db.add(cat)
            db.flush()
        cat_objs[c] = cat

    types = ["Institute Trip", "Commercial Trip", "FIT Trip"]
    type_objs = {}
    for t in types:
        item = db.query(TripType).filter(TripType.name == t).first()
        if not item:
            item = TripType(name=t, is_active=True)
            db.add(item)
            db.flush()
        type_objs[t] = item

    modes = ["Self-Planned", "Tour Planner"]
    mode_objs = {}
    for m in modes:
        item = db.query(PlanningMode).filter(PlanningMode.name == m).first()
        if not item:
            item = PlanningMode(name=m, is_active=True)
            db.add(item)
            db.flush()
        mode_objs[m] = item

    # 4. Sample Trip: "Singapore Educational Tour"
    trip = db.query(Trip).filter(Trip.trip_name == "Singapore Educational Tour").first()
    if not trip:
        trip = Trip(
            trip_name="Singapore Educational Tour",
            client_name="ABC International School",
            duration_days=6,
            category_id=cat_objs["International"].id,
            type_id=type_objs["Institute Trip"].id,
            planning_mode_id=mode_objs["Self-Planned"].id,
            status="Draft",
            version=1,
            created_by_id=operator_user.id
        )
        db.add(trip)
        db.flush()

        # Step 2: Basic Info
        b_info = TripBasicInfo(
            trip_id=trip.id,
            hotel_category="4-Star Deluxe",
            meal_plan="Full Board (Buffet)",
            vehicle_type="45-Seater Luxury AC Coach",
            currency="SGD",
            exchange_rate=63.50,
            travel_start_date="2026-12-10",
            travel_end_date="2026-12-16",
            primary_destination="Singapore",
            origin_city="Mumbai",
            special_instructions="Pure vegetarian and Jain food required for 12 students. Passport validity verified."
        )
        db.add(b_info)

        # Step 3: Participants
        part = TripParticipants(
            trip_id=trip.id,
            girls_count=25,
            boys_count=25,
            female_faculty_count=2,
            male_faculty_count=2,
            tour_managers_count=2,
            local_guides_count=1
        )
        db.add(part)

        # Step 4: Travel Segments
        seg1 = TripTravelSegment(
            trip_id=trip.id,
            transport_type="Flight (Roundtrip)",
            vendor_name="Singapore Airlines",
            departure_city="Mumbai (BOM)",
            arrival_city="Singapore (SIN)",
            booking_reference="SQ-421/422",
            total_cost=1650000.00,
            notes="Group booking ticket inclusive of 30kg baggage allowance"
        )
        seg2 = TripTravelSegment(
            trip_id=trip.id,
            transport_type="Private Coach",
            vendor_name="ComfortDelGro Singapore",
            departure_city="Changi Airport",
            arrival_city="Singapore City Tour",
            booking_reference="CDG-9921",
            total_cost=240000.00,
            notes="6 full days exclusive 45-seater luxury coach"
        )
        db.add_all([seg1, seg2])

        # Step 5: Accommodation
        acc = TripAccommodation(
            trip_id=trip.id,
            hotel_name="Hotel Boss / Ibis Singapore",
            city="Singapore",
            check_in="2026-12-10",
            check_out="2026-12-16",
            student_room_type="Triple",
            double_rooms_count=4,
            triple_rooms_count=16,
            single_rooms_count=3,
            quad_rooms_count=0,
            cost_per_room_night=12500.00,
            total_room_cost=1437500.00
        )
        db.add(acc)

        # Step 6: Meals
        m1 = TripMeal(
            trip_id=trip.id,
            meal_type="Buffet Breakfast & Indian Dinners",
            vendor_name="Ananda Bhavan & Hotel Rest.",
            total_cost=420000.00,
            notes="Special Indian and Jain meals catered each evening"
        )
        db.add(m1)

        # Step 7: Activities
        act1 = TripActivity(
            trip_id=trip.id,
            activity_name="Universal Studios Singapore + SEA Aquarium Pass",
            location="Sentosa Island",
            total_cost=380000.00,
            notes="All-day access ticket including meal voucher"
        )
        act2 = TripActivity(
            trip_id=trip.id,
            activity_name="Gardens by the Bay & Singapore Science Centre",
            location="Marina Bay / Jurong",
            total_cost=210000.00,
            notes="Educational interactive workshops included"
        )
        db.add_all([act1, act2])

        # Step 8: Visa
        v1 = TripVisa(
            trip_id=trip.id,
            country="Singapore",
            per_person_cost=2500.00,
            total_applicants=54,
            total_cost=135000.00
        )
        db.add(v1)

        # Step 9: Insurance
        ins1 = TripInsurance(
            trip_id=trip.id,
            provider="Tata AIG Travel Guard Comprehensive",
            per_person_cost=950.00,
            total_insured=57,
            total_cost=54150.00
        )
        db.add(ins1)

        # Step 10: Overheads
        o1 = TripOverhead(
            trip_id=trip.id,
            category="Tour Managers & Guide Tips",
            description="Daily per diem, tips for drivers and guide stipend",
            total_cost=95000.00
        )
        db.add(o1)

        # Initial Cost Summary
        cs = TripCostSummary(
            trip_id=trip.id,
            margin_percentage=10.0,
            contingency_percentage=5.0,
            gst_percentage=5.0,
            tcs_percentage=5.0,
            tds_percentage=0.0
        )
        db.add(cs)
        db.flush()

        # Recalculate
        calc = calculate_trip_costs(trip)
        for k, v in calc.items():
            setattr(cs, k, v)

        db.commit()
        print(f"  ✅ Created Demo Trip: '{trip.trip_name}' (ID: {trip.id})")
        print(f"     Grand Total: INR {cs.grand_total:,.2f}")
        print(f"     Cost Per Student (50 students): INR {cs.cost_per_student:,.2f}")

    db.close()
    print("✨ Database seed completed successfully!")

if __name__ == "__main__":
    seed()
