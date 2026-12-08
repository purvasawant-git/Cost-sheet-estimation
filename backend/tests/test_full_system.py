import io
import json
import uuid
import openpyxl
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def get_admin_headers():
    res = client.post(
        "/api/v1/auth/login",
        json={"username": "admin@vexplore.com", "password": "AdminPassword@123"},
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_full_end_to_end_institute_international_and_excel():
    """
    Full 9-step system test for an International Institute Trip with:
    - Foreign currency (USD -> INR @ 96)
    - Roster + FOC
    - Standard Accommodation, Travel (Flight + Bus), Meals, Activities, Visa & Insurance, Overheads
    - Cost Summary margin/GST/TCS & Pure Net Cost per student before margin & tax
    - Excel (.xlsx) workbook export & structure verification
    Cleans up created test trip in finally block.
    """
    headers = get_admin_headers()

    cats = client.get("/api/v1/classifications/categories", headers=headers)
    assert cats.status_code == 200
    assert len(cats.json()) >= 2

    typs = client.get("/api/v1/classifications/types", headers=headers)
    assert typs.status_code == 200
    assert len(typs.json()) >= 3

    create_res = client.post(
        "/api/v1/trips/",
        headers=headers,
        json={
            "trip_name": f"__TEST_SYS_INTL_{uuid.uuid4().hex[:6]}",
            "category_id": 2,  # International
            "type_id": 1,      # Institute Trip
            "is_dmc": False,
            "duration_nights": 5,
            "duration_days": 6,
            "origin_city": "Mumbai",
            "primary_destination": "Dubai",
            "travel_start_date": "2026-12-10",
            "travel_end_date": "2026-12-15",
            "currency": "USD",
            "exchange_rate": 96.0,
        },
    )
    assert create_res.status_code == 201, create_res.text
    trip_id = create_res.json()["id"]

    try:
        # Step 1: Update classification & basic info
        r1 = client.put(
            f"/api/v1/trips/{trip_id}",
            headers=headers,
            json={
                "trip_name": f"__TEST_SYS_INTL_UPD_{trip_id}",
                "category_id": 2,
                "type_id": 1,
                "is_dmc": False,
                "duration_nights": 5,
                "duration_days": 6,
            },
        )
        assert r1.status_code == 200, r1.text

        r1b = client.put(
            f"/api/v1/trips/{trip_id}/basic-info",
            headers=headers,
            json={
                "origin_city": "Mumbai",
                "primary_destination": "Dubai",
                "travel_start_date": "2026-12-10",
                "travel_end_date": "2026-12-15",
                "currency": "USD",
                "exchange_rate": 96.0,
            },
        )
        assert r1b.status_code == 200, r1b.text

        # Step 2: Participants (all 0s first, then 30 students + 4 faculty + 1 staff + 1 FOC)
        r2_zero = client.put(
            f"/api/v1/trips/{trip_id}/participants",
            headers=headers,
            json={"girls_count": 0, "boys_count": 0},
        )
        assert r2_zero.status_code == 200, r2_zero.text

        r2 = client.put(
            f"/api/v1/trips/{trip_id}/participants",
            headers=headers,
            json={
                "girls_count": 15,
                "boys_count": 15,
                "student_room_type": "Triple",
                "girls_room_type": "Triple",
                "boys_room_type": "Triple",
                "female_faculty_count": 2,
                "male_faculty_count": 2,
                "faculty_room_type": "Double",
                "female_faculty_room_type": "Double",
                "male_faculty_room_type": "Double",
                "female_staff_count": 1,
                "male_staff_count": 0,
                "staff_room_type": "Single",
                "female_staff_room_type": "Single",
                "male_staff_room_type": "Single",
                "tour_managers_count": 1,
                "local_guides_count": 0,
                "foc_count": 1,
                "foc_room_type": "Single",
                "allocation_details": {"foc_count": 1, "foc_room_type": "Single"},
            },
        )
        assert r2.status_code == 200, r2.text

        # Room calculation preview
        r_calc = client.post(
            f"/api/v1/trips/{trip_id}/room-allocation/calculate",
            headers=headers,
            json={"student_room_type": "Triple"},
        )
        assert r_calc.status_code == 200, r_calc.text

        # Step 3: Accommodation (USD 10,000)
        r3 = client.put(
            f"/api/v1/trips/{trip_id}/accommodations",
            headers=headers,
            json=[
                {
                    "hotel_name": "Dubai Grand Hotel",
                    "city": "Dubai",
                    "nights": 5,
                    "single_rooms_count": 0,
                    "double_rooms_count": 2,
                    "triple_rooms_count": 10,
                    "single_room_cost": 100.0,
                    "double_room_cost": 200.0,
                    "triple_room_cost": 160.0,
                    "total_room_cost": 10000.0,
                    "student_room_type": "Triple",
                    "meal_included": True,
                }
            ],
        )
        assert r3.status_code == 200, r3.text

        # Step 4: Travel (USD 15,000)
        r4 = client.put(
            f"/api/v1/trips/{trip_id}/travel-segments",
            headers=headers,
            json=[
                {
                    "transport_type": "Flight",
                    "vendor_name": "Emirates",
                    "total_cost": 15000.0,
                    "fare_details": [
                        {"type": "Economy", "fare": 428.57, "count": 35, "raw_fare": 41142.72, "currency_mode": "INR"}
                    ],
                }
            ],
        )
        assert r4.status_code == 200, r4.text

        # Step 5: Meals (USD 3,000)
        r5 = client.put(
            f"/api/v1/trips/{trip_id}/meals",
            headers=headers,
            json=[
                {
                    "meal_type": "Full Board",
                    "vendor_name": "Per Person Rate",
                    "total_cost": 3000.0,
                    "notes": json.dumps({"name": "Full Board", "meals_count": 10, "pricing_mode": "per_person", "rate": 8.57}),
                }
            ],
        )
        assert r5.status_code == 200, r5.text

        # Step 6: Activities (USD 2,000)
        r6 = client.put(
            f"/api/v1/trips/{trip_id}/activities",
            headers=headers,
            json=[
                {
                    "activity_name": "Desert Safari",
                    "location": "Per Person",
                    "total_cost": 2000.0,
                    "notes": json.dumps({"name": "Desert Safari", "pricing_mode": "per_person", "rate": 57.14}),
                }
            ],
        )
        assert r6.status_code == 200, r6.text

        # Step 7: Visas & Insurance (USD 1,000 + USD 500)
        r7a = client.put(
            f"/api/v1/trips/{trip_id}/visas",
            headers=headers,
            json=[{"country": "UAE", "per_person_cost": 28.57, "total_applicants": 35, "total_cost": 1000.0}],
        )
        assert r7a.status_code == 200, r7a.text

        r7b = client.put(
            f"/api/v1/trips/{trip_id}/insurances",
            headers=headers,
            json=[{"provider": "Tata AIG", "per_person_cost": 14.29, "total_insured": 35, "total_cost": 500.0}],
        )
        assert r7b.status_code == 200, r7b.text

        # Step 8: Overheads (INR 50,000)
        r8 = client.put(
            f"/api/v1/trips/{trip_id}/overheads",
            headers=headers,
            json=[{"category": "Manager", "description": "Tour Manager Allowance", "total_cost": 50000.0}],
        )
        assert r8.status_code == 200, r8.text

        # Step 9: Cost Summary (15% margin, 5% GST, 2% TCS)
        r9 = client.put(
            f"/api/v1/trips/{trip_id}/cost-summary",
            headers=headers,
            json={
                "margin_type": "percentage",
                "margin_percentage": 15.0,
                "margin_amount": 0.0,
                "gst_percentage": 5.0,
                "tcs_type": "percentage",
                "tcs_percentage": 2.0,
                "tcs_amount": 0.0,
                "payable_count": 30,
                "contingency_percentage": 0.0,
                "tds_percentage": 0.0,
            },
        )
        assert r9.status_code == 200, r9.text
        cs = r9.json()["cost_summary"]

        # Direct USD = 31,500 * 96 = 3,024,000 INR + Overheads 50,000 = 3,074,000 Net Cost
        assert float(cs["subtotal"]) == 3074000.00
        assert cs["payable_count"] == 30
        # Pure Net Cost / 30 = 102,466.67 (before margin & tax)
        assert abs(float(cs["cost_per_student_before_tax"]) - 102466.67) < 0.02
        # Margin 15% = 461,100 -> Quoted = 3,535,100 -> GST 5% = 176,755 -> Post GST = 3,711,855 -> TCS 2% = 74,237.10 -> Grand = 3,786,092.10
        assert abs(float(cs["grand_total"]) - 3786092.10) < 0.05

        # Excel Export
        r_xl = client.get(f"/api/v1/export/{trip_id}/excel", headers=headers)
        assert r_xl.status_code == 200
        wb = openpyxl.load_workbook(io.BytesIO(r_xl.content))
        assert wb.sheetnames == ["Cost Sheet"]

        # Audit Logs endpoint
        r_aud = client.get(f"/api/v1/audit/?trip_id={trip_id}", headers=headers)
        assert r_aud.status_code == 200
    finally:
        del_res = client.delete(f"/api/v1/trips/{trip_id}", headers=headers)
        assert del_res.status_code == 200


def test_domestic_dmc_commercial_and_approval_lock():
    """
    System test for Domestic + Commercial + DMC + Operator lock workflow:
    - Commercial payable count includes kids + faculty (excludes staff)
    - Domestic trip enforces 0% TCS
    - Submitting for review locks step edits for operators
    Cleans up test trip & temp operator in finally block.
    """
    admin_headers = get_admin_headers()
    uid = uuid.uuid4().hex[:6]
    op_email = f"sys_op_{uid}@vexplore.com"
    op_pass = "TestOp@1234"

    # Create temporary operator
    u_res = client.post(
        "/api/v1/users/",
        headers=admin_headers,
        json={"email": op_email, "full_name": "Temp Sys Op", "password": op_pass},
    )
    assert u_res.status_code in (200, 201), u_res.text
    op_id = u_res.json()["id"]
    op_tok = client.post("/api/v1/auth/login", json={"username": op_email, "password": op_pass}).json()["access_token"]
    op_headers = {"Authorization": f"Bearer {op_tok}"}

    trip_res = client.post(
        "/api/v1/trips/",
        headers=op_headers,
        json={
            "trip_name": f"__TEST_SYS_DOM_DMC_{uid}",
            "category_id": 1,  # Domestic
            "type_id": 2,      # Commercial Trip
            "is_dmc": True,
            "duration_nights": 2,
            "duration_days": 3,
            "currency": "INR",
            "exchange_rate": 1.0,
        },
    )
    assert trip_res.status_code == 201, trip_res.text
    trip_id = trip_res.json()["id"]

    try:
        # 0-participant Commercial Trip save on Step 2 and Step 3 must never raise 500
        r_p_zero = client.put(
            f"/api/v1/trips/{trip_id}/participants",
            headers=op_headers,
            json={"girls_count": 0, "boys_count": 0},
        )
        assert r_p_zero.status_code == 200, r_p_zero.text
        assert r_p_zero.json()["cost_summary"]["payable_count"] == 0

        r_a_zero = client.put(
            f"/api/v1/trips/{trip_id}/accommodations",
            headers=op_headers,
            json=[],
        )
        assert r_a_zero.status_code == 200, r_a_zero.text

        # 10 girls, 10 boys, 2 faculty, 2 staff, 1 FOC -> Commercial payable = 22
        r_p = client.put(
            f"/api/v1/trips/{trip_id}/participants",
            headers=op_headers,
            json={
                "girls_count": 10,
                "boys_count": 10,
                "female_faculty_count": 1,
                "male_faculty_count": 1,
                "female_staff_count": 1,
                "male_staff_count": 1,
                "foc_count": 1,
                "foc_room_type": "Single",
            },
        )
        assert r_p.status_code == 200

        # DMC Accommodation with Type 1 / Type 2 categories (unconstrained count)
        r_a = client.put(
            f"/api/v1/trips/{trip_id}/accommodations",
            headers=op_headers,
            json=[
                {
                    "hotel_name": "Jaipur Palace",
                    "nights": 2,
                    "cost_per_room_night": 5000.0,
                    "total_room_cost": 115000.0,
                    "student_room_type": "DMC Per Person",
                    "category_details": [
                        {"type": "Type 1", "fare": 5000.0, "count": 20, "raw_fare": 5000.0, "currency_mode": "INR"},
                        {"type": "Type 2", "fare": 5000.0, "count": 3, "raw_fare": 5000.0, "currency_mode": "INR"},
                    ],
                }
            ],
        )
        assert r_a.status_code == 200
        assert len(r_a.json()["accommodations"][0]["category_details"]) == 2

        # Even if TCS 5% requested, Domestic enforces 0% TCS
        r_cs = client.put(
            f"/api/v1/trips/{trip_id}/cost-summary",
            headers=op_headers,
            json={
                "margin_type": "percentage",
                "margin_percentage": 10.0,
                "gst_percentage": 5.0,
                "tcs_type": "percentage",
                "tcs_percentage": 5.0,
            },
        )
        assert r_cs.status_code == 200
        cs = r_cs.json()["cost_summary"]
        assert cs["payable_count"] == 22
        assert float(cs["tcs_amount"]) == 0.0

        # Request approval -> locks edits on ALL steps for operator until reviewed
        r_sub = client.post(
            f"/api/v1/trips/{trip_id}/approvals",
            headers=op_headers,
            json={"action": "Pending Approval", "comment": "Ready"},
        )
        assert r_sub.status_code == 200, r_sub.text

        r_locked = client.put(
            f"/api/v1/trips/{trip_id}/overheads",
            headers=op_headers,
            json=[{"category": "Test", "total_cost": 100.0}],
        )
        assert r_locked.status_code == 400

        # Super Admin requests changes -> unlocks for operator
        r_rev = client.post(
            f"/api/v1/trips/{trip_id}/approvals",
            headers=admin_headers,
            json={"action": "Changes Requested", "comment": "Fix"},
        )
        assert r_rev.status_code == 200, r_rev.text

        r_unlocked = client.put(
            f"/api/v1/trips/{trip_id}/overheads",
            headers=op_headers,
            json=[{"category": "Test", "total_cost": 100.0}],
        )
        assert r_unlocked.status_code == 200, r_unlocked.text

        # Super Admin approves
        r_app = client.post(
            f"/api/v1/trips/{trip_id}/approvals",
            headers=admin_headers,
            json={"action": "Approved", "comment": "LGTM"},
        )
        assert r_app.status_code == 200, r_app.text

        # Modifying Approved trip invalidates prior approval back to Draft
        r_post_mod = client.put(
            f"/api/v1/trips/{trip_id}/overheads",
            headers=op_headers,
            json=[{"category": "Test Post Mod", "total_cost": 200.0}],
        )
        assert r_post_mod.status_code == 200, r_post_mod.text
        assert r_post_mod.json()["status"] == "Draft"
    finally:
        client.delete(f"/api/v1/trips/{trip_id}", headers=admin_headers)
        client.delete(f"/api/v1/users/{op_id}", headers=admin_headers)
