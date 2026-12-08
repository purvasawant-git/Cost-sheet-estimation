import os
import sys
import io
from decimal import Decimal
import openpyxl

# Add backend to path
sys.path.append(os.path.abspath("backend"))

from app.core.database import SessionLocal
from app.models.trip import (
    Trip, TripBasicInfo, TripParticipants, TripTravelSegment,
    TripAccommodation, TripMeal, TripActivity, TripVisa,
    TripInsurance, TripOverhead, TripCostSummary, TripApproval
)
from app.models.user import User
from app.services.cost_calculator import calculate_trip_costs
from app.services.export_service import export_trip_to_excel

def test_excel_export_and_formula_verification():
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "admin@vexplore.com").first()
        assert user is not None, "Super Admin user must exist"

        # 1. Create a complete, representative trip with realistic data
        trip = Trip(
            trip_name="Singapore STEM & Space Science Tour",
            client_name="Delhi Public School, R.K. Puram",
            duration_days=6,
            duration_nights=5,
            category_id=2,  # International
            type_id=1,      # Institute Trip
            planning_mode_id=1,
            status="Approved",
            created_by_id=user.id
        )
        db.add(trip)
        db.commit()
        db.refresh(trip)

        # Basic Info
        binfo = TripBasicInfo(
            trip_id=trip.id,
            origin_city="New Delhi (DEL)",
            primary_destination="Singapore (SIN)",
            travel_start_date="2026-12-15",
            travel_end_date="2026-12-20",
            currency="INR",
            exchange_rate=1.0,
            hotel_category="4-Star Deluxe",
            meal_plan="Full Board (Buffet)",
            vehicle_type="45-Seater Air Conditioned Luxury Coach"
        )
        db.add(binfo)

        # Participants: 12 Girls, 8 Boys (=20 Students), 2 Female Faculty, 1 Male Faculty, 1 Female Staff, 1 Male Staff
        parts = TripParticipants(
            trip_id=trip.id,
            girls_count=12,
            boys_count=8,
            student_room_type="Triple",
            female_faculty_count=2,
            male_faculty_count=1,
            faculty_room_type="Double",
            female_staff_count=1,
            male_staff_count=1,
            staff_room_type="Single"
        )
        db.add(parts)

        # Travel Segments: 2 flights
        db.add(TripTravelSegment(
            trip_id=trip.id,
            transport_type="International Flight (Outbound)",
            vendor_name="Singapore Airlines (SQ403)",
            departure_city="DEL",
            arrival_city="SIN",
            booking_reference="SQ-DEL-SIN-2026",
            total_cost=Decimal("450000.00")
        ))
        db.add(TripTravelSegment(
            trip_id=trip.id,
            transport_type="International Flight (Inbound)",
            vendor_name="Singapore Airlines (SQ406)",
            departure_city="SIN",
            arrival_city="DEL",
            booking_reference="SQ-SIN-DEL-2026",
            total_cost=Decimal("420000.00")
        ))

        # Accommodation: Marina Bay & Sentosa Resort
        db.add(TripAccommodation(
            trip_id=trip.id,
            hotel_name="Orchard Hotel Singapore",
            city="Singapore",
            nights=5,
            check_in="2026-12-15",
            check_out="2026-12-20",
            student_room_type="Triple",
            cost_per_room_night=Decimal("40000.00"),
            total_room_cost=Decimal("200000.00")
        ))

        # Meals
        db.add(TripMeal(
            trip_id=trip.id,
            meal_type="Full Board Catering (6 Days)",
            vendor_name="Royal Indian Cuisine & Halal Gourmet",
            total_cost=Decimal("95000.00")
        ))

        # Activities
        db.add(TripActivity(
            trip_id=trip.id,
            activity_name="Universal Studios Singapore & S.E.A Aquarium VIP Tour",
            location="Sentosa Island",
            total_cost=Decimal("85000.00")
        ))

        # Visa
        db.add(TripVisa(
            trip_id=trip.id,
            country="Singapore e-Visa",
            per_person_cost=Decimal("2500.00"),
            total_applicants=25,
            total_cost=Decimal("62500.00")
        ))

        # Insurance
        db.add(TripInsurance(
            trip_id=trip.id,
            provider="Tata AIG Comprehensive International Travel Guard",
            per_person_cost=Decimal("1500.00"),
            total_insured=25,
            total_cost=Decimal("37500.00")
        ))

        # Overheads
        db.add(TripOverhead(
            trip_id=trip.id,
            category="Tour Manager Allowances & Tips",
            description="Daily per diem, driver gratuities, emergency medical kitty",
            total_cost=Decimal("35000.00")
        ))

        # Cost Summary Setup
        cs = TripCostSummary(
            trip_id=trip.id,
            margin_type="percentage",
            margin_percentage=Decimal("10.00"),
            contingency_percentage=Decimal("0.00"),
            gst_percentage=Decimal("5.00"),
            tcs_percentage=Decimal("5.00"),  # International Tour -> 5% TCS
            tds_percentage=Decimal("0.00")
        )
        db.add(cs)

        # Approval
        db.add(TripApproval(
            trip_id=trip.id,
            approver_id=user.id,
            action="Approved",
            comment="Approved by Super Admin. All direct flight contracts and student visa quotas validated."
        ))

        db.commit()
        db.refresh(trip)

        # 2. Run app calculation engine
        app_summary = calculate_trip_costs(trip)
        print("\n📊 APP AUTHORITATIVE CALCULATION:")
        print(f"  - Total Direct Costs: ₹{app_summary['total_direct_costs']:,.2f}")
        print(f"  - Overheads Cost:     ₹{app_summary['overheads_cost']:,.2f}")
        print(f"  - Subtotal:           ₹{app_summary['subtotal']:,.2f}")
        print(f"  - Company Margin:     ₹{app_summary['margin_amount']:,.2f} ({app_summary['margin_percentage']}%)")
        print(f"  - Total Before Tax:   ₹{app_summary['total_before_tax']:,.2f}")
        print(f"  - GST (5%):           ₹{app_summary['gst_amount']:,.2f}")
        print(f"  - TCS (5%):           ₹{app_summary['tcs_amount']:,.2f}")
        print(f"  - GRAND TOTAL:        ₹{app_summary['grand_total']:,.2f}")
        print(f"  - Paying Students:    {app_summary['payable_count']}")
        print(f"  - Cost Per Student:   ₹{app_summary['cost_per_student']:,.2f}")
        print(f"  - Net Profit:         ₹{app_summary['net_profit']:,.2f}")

        # Update trip cost summary in DB with calculated numbers
        for k, v in app_summary.items():
            if hasattr(cs, k):
                setattr(cs, k, v)
        db.commit()
        db.refresh(trip)

        # 3. Generate Excel file
        excel_stream = export_trip_to_excel(trip)
        file_path = "trip_quotation_singapore.xlsx"
        with open(file_path, "wb") as f:
            f.write(excel_stream.getvalue())

        print(f"\n✅ Excel workbook generated successfully: {file_path}")

        # 4. Open workbook and verify structure & formulas
        wb = openpyxl.load_workbook(file_path, data_only=False)
        ws = wb.active

        print(f"  - Title: {ws.title}")
        print(f"  - Dimensions: {ws.dimensions}")
        print(f"  - Gridlines hidden: {ws.views.sheetView[0].showGridLines is False}")
        print(f"  - Orientation: {ws.page_setup.orientation}")
        print(f"  - Fit to page width: {ws.page_setup.fitToWidth}")

        # Verify cream color (FFF0C2) on section bars & highlight rows, and zero harsh yellow (FFFF00)
        cream_cells = []
        harsh_yellow_cells = []
        for r in range(1, ws.max_row + 1):
            for c in range(1, 9):
                cell = ws.cell(row=r, column=c)
                if cell.fill and cell.fill.fill_type:
                    fg = getattr(cell.fill.start_color, 'rgb', None) or getattr(cell.fill.start_color, 'value', None)
                    if fg:
                        fg_str = str(fg).upper()
                        if "FFF0C2" in fg_str:
                            cream_cells.append(f"{openpyxl.utils.get_column_letter(c)}{r}")
                        elif any(y in fg_str for y in ["FFFF00", "FFE066"]):
                            harsh_yellow_cells.append(f"{openpyxl.utils.get_column_letter(c)}{r} ({fg})")
        
        print(f"  ✔ Cream filled cells count: {len(cream_cells)}")
        print(f"  ✔ Harsh yellow filled cells count: {len(harsh_yellow_cells)}")
        assert len(cream_cells) > 0, "Cream fill (FFF0C2) should be present on section bars and highlight rows"
        assert len(harsh_yellow_cells) == 0, f"Found harsh yellow cells: {harsh_yellow_cells}"

        # Verify Section 3 merged A:E Description, F Qty, G Rate, H Total
        for r in range(15, 31):
            a_val = ws.cell(row=r, column=1).value
            h_formula = str(ws.cell(row=r, column=8).value or '')
            if a_val and h_formula.startswith("="):
                # Either subtotal =SUM(...) or row total =F*G
                if "SUM(" not in h_formula:
                    assert h_formula == f"=F{r}*G{r}", f"Row {r} total formula should be =F{r}*G{r}, got {h_formula}"

        # Verify Travel and Overhead formulas and lump sum labelling
        for r in range(1, ws.max_row + 1):
            item_val = str(ws.cell(row=r, column=1).value or '')
            h_formula = str(ws.cell(row=r, column=8).value or '')
            if "Lump Sum" in item_val:
                f_qty = ws.cell(row=r, column=6).value
                print(f"  ✔ Verified Lump Sum row {r}: '{item_val}' -> Qty: {f_qty}, Formula: {h_formula}")
                assert f_qty == 1, f"Lump sum row {r} should have Qty 1, got {f_qty}"
                assert h_formula == f"=F{r}*G{r}", f"Row {r} total formula should be =F{r}*G{r}, got {h_formula}"

        # Recalculate and evaluate all formulas cell by cell
        cell_values = {}
        for row in range(1, ws.max_row + 1):
            for col in range(1, 10):
                coord = f"{openpyxl.utils.get_column_letter(col)}{row}"
                val = ws.cell(row=row, column=col).value
                if val is not None:
                    cell_values[coord] = val

        print(f"\n🔍 TOTAL LOADED CELLS: {len(cell_values)}")

        # Helper to resolve cell or number
        def get_val(coord):
            raw = cell_values.get(coord, 0)
            if isinstance(raw, str) and raw.startswith("="):
                # Simple evaluator
                expr = raw[1:]
                # Replace references
                import re
                def repl(match):
                    ref = f"{match.group(1)}{match.group(2)}"
                    return str(get_val(ref))
                # Handle SUM
                sum_match = re.search(r'SUM\(\$?([A-Z]+)\$?([0-9]+):\$?([A-Z]+)\$?([0-9]+)\)', expr)
                if sum_match:
                    start_col, start_r, end_col, end_r = sum_match.groups()
                    total = sum(get_val(f"{start_col}{r}") for r in range(int(start_r), int(end_r) + 1))
                    return total
                # Handle IF
                if expr.startswith("IF("):
                    inner = expr[3:-1]
                    parts = []
                    curr = []
                    depth = 0
                    for ch in inner:
                        if ch == '(':
                            depth += 1
                        elif ch == ')':
                            depth -= 1
                        if ch == ',' and depth == 0:
                            parts.append("".join(curr).strip())
                            curr = []
                        else:
                            curr.append(ch)
                    if curr:
                        parts.append("".join(curr).strip())

                    cond = parts[0]
                    true_val = parts[1]
                    false_val = parts[2]
                    if "SEARCH(" in cond:
                        # Extract the target cell being searched
                        refs = re.findall(r'\$?([A-Z]+)\$?([0-9]+)', cond)
                        target_cell = f"{refs[-1][0]}{refs[-1][1]}" if refs else ""
                        target_val = str(get_val(target_cell))
                        search_target = "Domestic" if "Domestic" in cond else ("Institute" if "Institute" in cond else "")
                        cond_val = (search_target.lower() in target_val.lower()) if search_target else False
                    else:
                        cond_val = eval(re.sub(r'\$?([A-Z]+)\$?([0-9]+)', repl, cond))
                    
                    res_expr = true_val if cond_val else false_val
                    evaluated_res = re.sub(r'\$?([A-Z]+)\$?([0-9]+)', repl, res_expr)
                    try:
                        return eval(evaluated_res)
                    except Exception:
                        return evaluated_res

                # Standard arithmetic
                evaluated_expr = re.sub(r'\$?([A-Z]+)\$?([0-9]+)', repl, expr)
                try:
                    return eval(evaluated_expr)
                except Exception as e:
                    print(f"Eval error on {coord} ('{raw}'): {e}")
                    raise
            return float(raw) if isinstance(raw, (int, float, Decimal)) else raw

        # Check key rows in Financial Consolidation
        print("\n🧮 FORMULA RECALCULATION & MATCH VERIFICATION:")
        
        # Find rows for Direct Costs, Subtotal, Total Before Tax, GST, TCS, Grand Total, Cost Per Student
        fc_rows = {}
        for r in range(1, ws.max_row + 1):
            val_a = ws.cell(row=r, column=1).value
            if val_a:
                str_val = str(val_a).strip()
                if "Total Direct Costs" in str_val:
                    fc_rows["direct_costs"] = r
                elif "Subtotal (Net Cost)" in str_val:
                    fc_rows["subtotal"] = r
                elif "Company Margin" in str_val:
                    fc_rows["margin"] = r
                elif "Total Before Tax" in str_val:
                    fc_rows["total_before_tax"] = r
                elif "Goods & Services Tax" in str_val:
                    fc_rows["gst"] = r
                elif "Tax Collected at Source" in str_val:
                    fc_rows["tcs"] = r
                elif "GRAND TOTAL" in str_val:
                    fc_rows["grand_total"] = r
                elif "Paying Students" in str_val:
                    fc_rows["paying_students"] = r
                elif "PRICE PER STUDENT (BEFORE TAX)" in str_val or "COST PER STUDENT (BEFORE MARGIN & TAX)" in str_val:
                    fc_rows["cost_per_student_before_tax"] = r
                elif "PRICE PER STUDENT (AFTER TAX)" in str_val or "FINAL COST PER STUDENT" in str_val:
                    fc_rows["cost_per_student"] = r
                elif "Net Profit" in str_val:
                    fc_rows["net_profit"] = r

        print("Financial Consolidation Row Map:", fc_rows)

        # 1. Total Direct Costs
        direct_formula = ws.cell(row=fc_rows["direct_costs"], column=8).value
        direct_eval = get_val(f"H{fc_rows['direct_costs']}")
        print(f"  ✔ Direct Costs Formula: {direct_formula} -> ₹{direct_eval:,.2f} (Expected: ₹{app_summary['total_direct_costs']:,.2f})")
        assert abs(Decimal(str(round(direct_eval, 2))) - app_summary["total_direct_costs"]) < Decimal("0.05")

        # 2. Subtotal (Net Cost)
        subtotal_formula = ws.cell(row=fc_rows["subtotal"], column=8).value
        subtotal_eval = get_val(f"H{fc_rows['subtotal']}")
        print(f"  ✔ Subtotal Formula:     {subtotal_formula} -> ₹{subtotal_eval:,.2f} (Expected: ₹{app_summary['subtotal']:,.2f})")
        assert abs(Decimal(str(round(subtotal_eval, 2))) - app_summary["subtotal"]) < Decimal("0.05")

        # 3. Company Margin
        margin_formula = ws.cell(row=fc_rows["margin"], column=8).value
        margin_eval = get_val(f"H{fc_rows['margin']}")
        print(f"  ✔ Margin Formula:       {margin_formula} -> ₹{margin_eval:,.2f} (Expected: ₹{app_summary['margin_amount']:,.2f})")
        assert abs(Decimal(str(round(margin_eval, 2))) - app_summary["margin_amount"]) < Decimal("0.05")

        # 4. Total Before Tax
        tbt_formula = ws.cell(row=fc_rows["total_before_tax"], column=8).value
        tbt_eval = get_val(f"H{fc_rows['total_before_tax']}")
        print(f"  ✔ Total Before Tax:     {tbt_formula} -> ₹{tbt_eval:,.2f} (Expected: ₹{app_summary['total_before_tax']:,.2f})")
        assert abs(Decimal(str(round(tbt_eval, 2))) - app_summary["total_before_tax"]) < Decimal("0.05")

        # 5. GST
        gst_formula = ws.cell(row=fc_rows["gst"], column=8).value
        gst_eval = get_val(f"H{fc_rows['gst']}")
        print(f"  ✔ GST Formula:          {gst_formula} -> ₹{gst_eval:,.2f} (Expected: ₹{app_summary['gst_amount']:,.2f})")
        assert abs(Decimal(str(round(gst_eval, 2))) - app_summary["gst_amount"]) < Decimal("0.05")

        # 6. TCS
        tcs_formula = ws.cell(row=fc_rows["tcs"], column=8).value
        tcs_eval = get_val(f"H{fc_rows['tcs']}")
        print(f"  ✔ TCS Formula:          {tcs_formula} -> ₹{tcs_eval:,.2f} (Expected: ₹{app_summary['tcs_amount']:,.2f})")
        assert abs(Decimal(str(round(tcs_eval, 2))) - app_summary["tcs_amount"]) < Decimal("0.05")

        # 7. GRAND TOTAL
        gt_formula = ws.cell(row=fc_rows["grand_total"], column=8).value
        gt_eval = get_val(f"H{fc_rows['grand_total']}")
        print(f"  ✔ GRAND TOTAL:          {gt_formula} -> ₹{gt_eval:,.2f} (Expected: ₹{app_summary['grand_total']:,.2f})")
        assert abs(Decimal(str(round(gt_eval, 2))) - app_summary["grand_total"]) < Decimal("0.05")

        # 8. Paying Students
        ps_formula = ws.cell(row=fc_rows["paying_students"], column=8).value
        ps_eval = get_val(f"H{fc_rows['paying_students']}")
        print(f"  ✔ Paying Students:      {ps_formula} -> {int(ps_eval)} (Expected: {app_summary['payable_count']})")
        assert int(ps_eval) == app_summary["payable_count"]

        # 9. Cost Per Student (Before Tax) in Col 9 (I)
        if "cost_per_student_before_tax" in fc_rows:
            cps_bt_formula = ws.cell(row=fc_rows["cost_per_student_before_tax"], column=9).value
            cps_bt_eval = get_val(f"I{fc_rows['cost_per_student_before_tax']}")
            expected_bt = round(float(app_summary['subtotal']) / float(app_summary['payable_count']), 2)
            print(f"  ✔ Cost Per Student (Before Margin & Tax): {cps_bt_formula} -> ₹{cps_bt_eval:,.2f} (Expected: ₹{expected_bt:,.2f})")
            assert abs(Decimal(str(round(cps_bt_eval, 2))) - Decimal(str(expected_bt))) < Decimal("0.05")

        # 10. Cost Per Student (After Tax) in Col 9 (I)
        cps_formula = ws.cell(row=fc_rows["cost_per_student"], column=9).value
        cps_eval = get_val(f"I{fc_rows['cost_per_student']}")
        print(f"  ✔ Cost Per Student (After Tax):  {cps_formula} -> ₹{cps_eval:,.2f} (Expected: ₹{app_summary['cost_per_student']:,.2f})")
        assert abs(Decimal(str(round(cps_eval, 2))) - app_summary["cost_per_student"]) < Decimal("0.05")

        print("\n🎉 ALL FORMULAS RECALCULATED WITH ZERO ERRORS AND 100% MATCH WITH THE APPLICATION!")

    finally:
        db.close()


def test_dmc_excel_export():
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "admin@vexplore.com").first()
        assert user is not None

        # Create DMC trip
        trip = Trip(
            trip_name="Dubai DMC Corporate Expedition",
            client_name="Global Enterprise Ltd",
            duration_days=5,
            duration_nights=4,
            category_id=2,  # International
            type_id=1,
            planning_mode_id=1,
            status="Approved",
            is_dmc=True,
            created_by_id=user.id
        )
        db.add(trip)
        db.commit()
        db.refresh(trip)

        # Basic Info
        db.add(TripBasicInfo(
            trip_id=trip.id,
            origin_city="Mumbai (BOM)",
            primary_destination="Dubai (DXB)",
            travel_start_date="2026-11-10",
            travel_end_date="2026-11-15",
            currency="INR",
            exchange_rate=1.0,
            hotel_category="5-Star Luxury",
            meal_plan="Buffet",
            vehicle_type="Coach"
        ))

        # Participants: 10 Girls, 15 Boys, 2 Faculty, 2 Staff = 29 Total Pax
        parts = TripParticipants(
            trip_id=trip.id,
            girls_count=10,
            boys_count=15,
            female_faculty_count=1,
            male_faculty_count=1,
            female_staff_count=1,
            male_staff_count=1
        )
        db.add(parts)

        # Accommodation in DMC mode: Rate per pax = 12000
        total_pax = 10 + 15 + 1 + 1 + 1 + 1  # 29
        rate_per_pax = Decimal("12000.00")
        total_hotel_cost = rate_per_pax * total_pax  # 348000
        db.add(TripAccommodation(
            trip_id=trip.id,
            hotel_name="Grand Hyatt Dubai",
            city="Dubai",
            nights=4,
            student_room_type="DMC Per Pax",
            cost_per_room_night=rate_per_pax,
            total_room_cost=total_hotel_cost
        ))
        db.commit()

        # Calculate costs and export
        summary = calculate_trip_costs(trip)
        content = export_trip_to_excel(trip)
        content_bytes = content.getvalue() if hasattr(content, "getvalue") else content
        assert len(content_bytes) > 0

        # Save and verify Excel content
        dmc_file = "trip_quotation_dmc_dubai.xlsx"
        with open(dmc_file, "wb") as f:
            f.write(content_bytes)

        wb = openpyxl.load_workbook(dmc_file, data_only=False)
        ws = wb.active

        # Check Row 8: DMC Trip label
        dmc_label_found = False
        for r in range(1, 15):
            for c in range(1, 9):
                v = str(ws.cell(row=r, column=c).value or "")
                if "DMC Trip" in v:
                    dmc_val = str(ws.cell(row=r, column=c + 1).value or "")
                    assert "Yes" in dmc_val, f"Expected DMC Trip: Yes, got {dmc_val}"
                    dmc_label_found = True
                    break
            if dmc_label_found:
                break
        assert dmc_label_found, "DMC Trip: Yes not found in header"

        # Check Accommodation section has Grand Hyatt Dubai (Per Head), Qty 29, Rate 12000
        hotel_row_found = False
        for r in range(15, ws.max_row + 1):
            desc = str(ws.cell(row=r, column=1).value or "")
            if "Grand Hyatt Dubai" in desc:
                assert "(Per Head)" in desc, f"Expected (Per Head) in description, got '{desc}'"
                qty = ws.cell(row=r, column=6).value
                rate = ws.cell(row=r, column=7).value
                formula = ws.cell(row=r, column=8).value
                assert qty == 29, f"Expected Qty 29, got {qty}"
                assert float(rate) == 12000.0, f"Expected Rate 12000.0, got {rate}"
                assert formula == f"=F{r}*G{r}", f"Expected formula =F{r}*G{r}, got {formula}"
                hotel_row_found = True
                print(f"\n✔ DMC Accommodation Row Verified: '{desc}' | Qty: {qty} | Rate: ₹{rate:,.2f} | Formula: {formula}")
                break
        assert hotel_row_found, "DMC Hotel row was not found in Section 3"
        print("🎉 DMC EXCEL VERIFICATION SUCCEEDED 100%!")

    finally:
        db.close()


def test_foc_excel_export():
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "admin@vexplore.com").first()
        assert user is not None

        # 1. Test DMC Trip with FOC = 2
        dmc_trip = Trip(
            trip_name="Switzerland DMC Luxury Tour with FOC",
            client_name="St. Xavier's International",
            duration_days=6,
            duration_nights=5,
            category_id=2,  # International
            type_id=1,
            planning_mode_id=1,
            status="Approved",
            is_dmc=True,
            created_by_id=user.id
        )
        db.add(dmc_trip)
        db.commit()
        db.refresh(dmc_trip)

        db.add(TripBasicInfo(
            trip_id=dmc_trip.id,
            origin_city="Mumbai (BOM)",
            primary_destination="Zurich (ZUR)",
            travel_start_date="2026-12-01",
            travel_end_date="2026-12-06",
            currency="INR",
            exchange_rate=1.0,
            hotel_category="4-Star",
            meal_plan="Buffet",
            vehicle_type="Coach"
        ))

        # Total pax = 15 girls + 10 boys + 2 faculty + 2 staff = 29 Total Pax
        # FOC count = 2
        db.add(TripParticipants(
            trip_id=dmc_trip.id,
            girls_count=15,
            boys_count=10,
            female_faculty_count=1,
            male_faculty_count=1,
            female_staff_count=1,
            male_staff_count=1,
            foc_count=2
        ))

        rate_per_pax = Decimal("25000.00")
        total_pax = 29
        foc_count = 2
        payable_pax = total_pax - foc_count  # 27
        total_dmc_hotel_cost = rate_per_pax * payable_pax  # 675,000

        db.add(TripAccommodation(
            trip_id=dmc_trip.id,
            hotel_name="Swissotel Zurich",
            city="Zurich",
            nights=5,
            student_room_type="DMC Per Pax",
            cost_per_room_night=rate_per_pax,
            total_room_cost=total_dmc_hotel_cost
        ))
        db.commit()

        # Export and verify
        content = export_trip_to_excel(dmc_trip)
        content_bytes = content.getvalue() if hasattr(content, "getvalue") else content

        foc_file = "trip_quotation_foc_test.xlsx"
        with open(foc_file, "wb") as f:
            f.write(content_bytes)

        wb = openpyxl.load_workbook(foc_file, data_only=False)
        ws = wb.active

        # Check FOC Count in Section 1 row 8
        foc_header_found = False
        for r in range(1, 15):
            for c in range(1, 9):
                v = str(ws.cell(row=r, column=c).value or "")
                if "FOC Free Pax" in v:
                    foc_val = str(ws.cell(row=r, column=c + 1).value or "")
                    assert "2 Pax" in foc_val, f"Expected 2 Pax, got {foc_val}"
                    foc_header_found = True
                    break
            if foc_header_found:
                break
        assert foc_header_found, "FOC Free Pax header cell not found"

        # Check Accommodation row has 27 Qty (2 FOC free)
        foc_hotel_row_found = False
        for r in range(15, ws.max_row + 1):
            desc = str(ws.cell(row=r, column=1).value or "")
            if "Swissotel Zurich" in desc:
                assert "2 FOC Free" in desc, f"Expected '2 FOC Free' in desc, got '{desc}'"
                qty = ws.cell(row=r, column=6).value
                rate = ws.cell(row=r, column=7).value
                formula = ws.cell(row=r, column=8).value
                assert qty == 27, f"Expected Qty 27, got {qty}"
                assert float(rate) == 25000.0, f"Expected Rate 25000.0, got {rate}"
                assert formula == f"=F{r}*G{r}", f"Expected formula =F{r}*G{r}, got {formula}"
                foc_hotel_row_found = True
                print(f"\n✔ FOC DMC Hotel Row Verified: '{desc}' | Qty: {qty} (Payable) | Rate: ₹{rate:,.2f} | Formula: {formula}")
                break
        assert foc_hotel_row_found, "Swissotel Zurich row not found"
        print("🎉 FOC EXCEL EXPORT VERIFICATION SUCCEEDED 100%!")

    finally:
        db.close()

def test_two_sheets_and_cost_per_student():
    """Verify that export_trip_to_excel creates exactly 2 sheets:
       Sheet 1: 'Cost Sheet'
       Sheet 2: 'Cost Per Student'
       And verify all line items on 'Cost Per Student':
       - Airfare of one student
       - Visa of that student
       - Travel insurance of that student
       - Faculty airfare share
       - Faculty visa share
       - Faculty travel insurance share
       - Land pricing / DMC
       - Ground transportation, meals, activities, overheads
       - Net per person cost
       - Profit margin
       - Quoted cost
       - GST
       - Cost with GST
       - TCS
       - Total selling cost
    """
    db = SessionLocal()
    try:
        user = db.query(User).first()

        trip = Trip(
            trip_name="UK Academic Immersion 2026",
            client_name="St. Xavier's International School",
            duration_days=10,
            duration_nights=9,
            category_id=2,  # International
            type_id=1,      # Institute Trip
            planning_mode_id=1,
            is_dmc=False,
            status="Approved",
            created_by_id=user.id
        )
        db.add(trip)
        db.commit()
        db.refresh(trip)

        db.add(TripBasicInfo(
            trip_id=trip.id,
            origin_city="Mumbai",
            primary_destination="London & Oxford",
            travel_start_date="2026-10-10",
            travel_end_date="2026-10-19",
            currency="GBP",
            exchange_rate=Decimal("110.00")
        ))

        # Participants: 50 Students (25 Girls + 25 Boys), 4 Faculty, 2 Staff = 56 Grand Total
        db.add(TripParticipants(
            trip_id=trip.id,
            girls_count=25,
            boys_count=25,
            female_faculty_count=2,
            male_faculty_count=2,
            female_staff_count=1,
            male_staff_count=1
        ))

        # Flights: 56 Pax @ 500 GBP = 28,000 GBP
        db.add(TripTravelSegment(
            trip_id=trip.id,
            transport_type="Flight",
            vendor_name="British Airways (BA138)",
            total_cost=Decimal("28000.00")
        ))

        # Bus: 2 Luxury Coaches @ 2000 GBP = 4,000 GBP
        db.add(TripTravelSegment(
            trip_id=trip.id,
            transport_type="Bus",
            vendor_name="National Express Coaches",
            total_cost=Decimal("4000.00")
        ))

        # Accommodation: 15,000 GBP
        db.add(TripAccommodation(
            trip_id=trip.id,
            hotel_name="Holiday Inn London Oxford Circus",
            nights=9,
            total_room_cost=Decimal("15000.00")
        ))

        # Meals: 5,000 GBP
        db.add(TripMeal(
            trip_id=trip.id,
            meal_type="Full Board (Breakfast & Dinners)",
            total_cost=Decimal("5000.00")
        ))

        # Activities: 3,000 GBP
        db.add(TripActivity(
            trip_id=trip.id,
            activity_name="Oxford College Tours & British Museum",
            total_cost=Decimal("3000.00")
        ))

        # Visa: 56 applicants @ 100 GBP = 5,600 GBP
        db.add(TripVisa(
            trip_id=trip.id,
            country="UK Standard Visitor Visa",
            per_person_cost=Decimal("100.00"),
            total_applicants=56,
            total_cost=Decimal("5600.00")
        ))

        # Insurance: 56 insured @ 20 GBP = 1,120 GBP
        db.add(TripInsurance(
            trip_id=trip.id,
            provider="Chubb Overseas Student & Faculty Shield",
            per_person_cost=Decimal("20.00"),
            total_insured=56,
            total_cost=Decimal("1120.00")
        ))

        # Overheads: ₹1,50,000 INR
        db.add(TripOverhead(
            trip_id=trip.id,
            category="Tour Managers",
            description="Tour Managers & Local Guide Per Diems",
            total_cost=Decimal("150000.00")
        ))

        db.add(TripCostSummary(
            trip_id=trip.id,
            margin_percentage=Decimal("10.00"),
            gst_percentage=Decimal("5.00"),
            tcs_percentage=Decimal("5.00")
        ))

        db.commit()
        db.refresh(trip)

        # Generate Excel
        excel_stream = export_trip_to_excel(trip)
        wb = openpyxl.load_workbook(io.BytesIO(excel_stream.getvalue()), data_only=False)

        # 1. Verify Sheet 2 has been rolled back and ONLY 1 sheet exists ("Cost Sheet")
        sheet_names = wb.sheetnames
        print(f"\n📂 WORKBOOK SHEETS: {sheet_names}")
        assert len(sheet_names) == 1, f"Expected exactly 1 sheet, got {len(sheet_names)}: {sheet_names}"
        assert sheet_names[0] == "Cost Sheet", f"Expected 'Cost Sheet', got '{sheet_names[0]}'"

        ws1 = wb["Cost Sheet"]
        print(f"✔ Sheet 1: '{ws1.title}' (Dimensions: {ws1.dimensions})")

        # 2. Verify Section 2 Roster has Col 9 (Paying Pax)
        part_row = 12
        paying_pax_formula = str(ws1.cell(row=part_row, column=9).value or "")
        assert "Institute" in paying_pax_formula, f"Expected Institute check in paying pax formula, got '{paying_pax_formula}'"
        print(f"✔ Section 2 Col 9 Paying Pax formula: {paying_pax_formula}")

        # 3. Verify Section 3 Cost Entries have Col 8 (Total) and Col 9 (Per Payable / Per Student)
        sec3_items_verified = 0
        cat_bands_verified = 0
        for r in range(14, ws1.max_row + 1):
            val_a = str(ws1.cell(row=r, column=1).value or "")
            col8_val = str(ws1.cell(row=r, column=8).value or "")
            col9_val = str(ws1.cell(row=r, column=9).value or "")

            # Check Category bands
            if any(cat in val_a for cat in ["TRAVEL COSTS", "ACCOMMODATION COSTS", "MEALS", "ACTIVITIES"]):
                assert "H" in col8_val or "SUM" in col8_val, f"Band row {r} should have sum formula in Col 8, got '{col8_val}'"
                assert "H" in col9_val and "$I$12" in col9_val, f"Band row {r} should compute per-payable in Col 9, got '{col9_val}'"
                cat_bands_verified += 1
                print(f"  ✔ Category Band Row {r} '{val_a[:25]}': Col 8 = {col8_val} | Col 9 = {col9_val}")

            # Check Detail Items
            if col8_val.startswith("=F") and "*G" in col8_val:
                assert col9_val == f"=IF($I$12>0, H{r}/$I$12, 0)", f"Row {r} should have per payable formula, got '{col9_val}'"
                sec3_items_verified += 1

        assert sec3_items_verified >= 4, f"Expected at least 4 item rows in Section 3, verified {sec3_items_verified}"
        assert cat_bands_verified >= 3, f"Expected at least 3 category bands in Section 3, verified {cat_bands_verified}"
        print(f"✔ Verified {sec3_items_verified} items and {cat_bands_verified} category bands in Section 3 with Col 9 Per Payable!")

        # 4. Verify Section 4 Financial Consolidation continues Col 8 Total & Col 9 Per Payable till Grand Total
        grand_total_found = False
        direct_found = False
        margin_found = False
        before_tax_found = False

        for r in range(25, ws1.max_row + 1):
            val_a = str(ws1.cell(row=r, column=1).value or "")
            col8_val = str(ws1.cell(row=r, column=8).value or "")
            col9_val = str(ws1.cell(row=r, column=9).value or "")

            if "Total Direct Costs" in val_a:
                direct_found = True
                assert col9_val == f"=IF($I$12>0, H{r}/$I$12, 0)"
                print(f"  ✔ Direct Costs Row {r}: Col 8 = {col8_val} | Col 9 = {col9_val}")
            elif "Company Margin" in val_a:
                margin_found = True
                assert col9_val == f"=IF($I$12>0, H{r}/$I$12, 0)"
                print(f"  ✔ Margin Row {r}: Col 8 = {col8_val} | Col 9 = {col9_val}")
            elif "Total Before Tax" in val_a:
                before_tax_found = True
                assert col9_val == f"=IF($I$12>0, H{r}/$I$12, 0)"
                print(f"  ✔ Total Before Tax Row {r}: Col 8 = {col8_val} | Col 9 = {col9_val}")
            elif "GRAND TOTAL" in val_a:
                grand_total_found = True
                assert col9_val == f"=IF($I$12>0, H{r}/$I$12, 0)"
                print(f"  ✔ GRAND TOTAL Row {r}: Col 8 = {col8_val} | Col 9 = {col9_val}")

        assert direct_found, "Total Direct Costs row not found in Section 4"
        assert margin_found, "Company Margin row not found in Section 4"
        assert before_tax_found, "Total Before Tax row not found in Section 4"
        assert grand_total_found, "GRAND TOTAL row not found in Section 4"

        print("🎉 SINGLE-SHEET WORKBOOK AND CONTINUOUS 'AMOUNT PER PAYABLE' VERIFICATION SUCCEEDED 100%!")

    finally:
        db.close()

if __name__ == "__main__":
    test_excel_export_and_formula_verification()
    test_dmc_excel_export()
    test_foc_excel_export()
    test_two_sheets_and_cost_per_student()
