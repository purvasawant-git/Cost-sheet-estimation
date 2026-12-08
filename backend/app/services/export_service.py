import io
import json
from datetime import datetime, date
from decimal import Decimal
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from app.models.trip import Trip

def export_trip_to_excel(trip: Trip) -> io.BytesIO:
    """
    Generates an executive-styled single-sheet Excel cost sheet (.xlsx)
    using openpyxl with strict adherence to layout, typography, formulas, and visual hierarchy.
    Enforces dynamic constraints for all 3 Trip Types (Institute, Commercial, FIT)
    and Tour Categories (Domestic vs International) directly in Excel formulas and Data Validation.
    """
    wb = Workbook()
    ws = wb.active
    ws.title = "Cost Sheet"

    # Single sheet, gridlines off, portrait, fit to 1 page wide, compact margins
    ws.views.sheetView[0].showGridLines = False
    ws.page_setup.orientation = ws.ORIENTATION_PORTRAIT
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins.left = 0.25
    ws.page_margins.right = 0.25
    ws.page_margins.top = 0.3
    ws.page_margins.bottom = 0.3
    ws.page_margins.header = 0.15
    ws.page_margins.footer = 0.15

    # Palette
    NAVY_HEX = "14213D"
    PALE_YELLOW_HEX = "FFF0C2"
    GREY_BAND_HEX = "EEF1F6"
    MUTED_GREY_HEX = "595959"
    BLUE_INPUT_HEX = "1D4ED8"
    BLACK_CALC_HEX = "000000"
    WHITE_HEX = "FFFFFF"
    BORDER_HAIR_HEX = "D9D9D9"

    # Fills
    navy_fill = PatternFill(start_color=NAVY_HEX, end_color=NAVY_HEX, fill_type="solid")
    cream_fill = PatternFill(start_color=PALE_YELLOW_HEX, end_color=PALE_YELLOW_HEX, fill_type="solid")
    grey_band_fill = PatternFill(start_color=GREY_BAND_HEX, end_color=GREY_BAND_HEX, fill_type="solid")

    # Fonts (Arial throughout — sized for crisp readability on A4)
    title_font = Font(name="Arial", size=15, bold=True, color=WHITE_HEX)
    legend_font = Font(name="Arial", size=9.5, italic=True, color=MUTED_GREY_HEX)
    sec_bar_font = Font(name="Arial", size=12, bold=True, color=NAVY_HEX)
    header_font = Font(name="Arial", size=10.5, bold=True, color=WHITE_HEX)
    band_font = Font(name="Arial", size=10.5, bold=True, color=NAVY_HEX)
    
    label_font = Font(name="Arial", size=10, color=MUTED_GREY_HEX)
    input_font = Font(name="Arial", size=10.5, bold=True, color=BLUE_INPUT_HEX)
    calc_font = Font(name="Arial", size=10.5, bold=True, color=BLACK_CALC_HEX)
    note_font = Font(name="Arial", size=9.5, italic=True, color=MUTED_GREY_HEX)
    regular_font = Font(name="Arial", size=10, color=BLACK_CALC_HEX)

    # Borders
    hairline_border = Border(bottom=Side(style='hair', color=BORDER_HAIR_HEX))

    # Number Formats
    FMT_AMOUNT = '#,##0.00;(#,##0.00);"-";@'
    FMT_INTEGER = '#,##0;-#,##0;"-";@'
    FMT_RATE = '0.00%'
    FMT_DATE = 'yyyy-mm-dd'

    # Track row index
    current_row = 1

    # -------------------------------------------------------------------------
    # TITLE BANNER: merged A:I, navy #14213D fill, white bold 14pt, centered.
    # -------------------------------------------------------------------------
    ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=9)
    title_cell = ws.cell(row=current_row, column=1)
    title_cell.value = f"V-EXPLORE TRAVEL COST SHEET — {trip.trip_name.upper()}"
    title_cell.fill = navy_fill
    title_cell.font = title_font
    title_cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[current_row].height = 36
    current_row += 1

    # -------------------------------------------------------------------------
    # LEGEND LINE UNDER TITLE
    # -------------------------------------------------------------------------
    ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=9)
    legend_cell = ws.cell(row=current_row, column=1)
    legend_cell.value = "Legend: Blue = editable input | Black = calculated."
    legend_cell.font = legend_font
    legend_cell.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[current_row].height = 18
    current_row += 1

    def write_section_bar(title: str):
        nonlocal current_row
        ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=9)
        bar_cell = ws.cell(row=current_row, column=1, value=title)
        bar_cell.fill = cream_fill
        bar_cell.font = sec_bar_font
        bar_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
        for c in range(1, 10):
            ws.cell(row=current_row, column=c).fill = cream_fill
            ws.cell(row=current_row, column=c).border = hairline_border
        ws.row_dimensions[current_row].height = 24
        current_row += 1

    # -------------------------------------------------------------------------
    # SECTION 1: TRIP DETAILS
    # -------------------------------------------------------------------------
    write_section_bar("1. TRIP DETAILS")

    info = trip.basic_info
    
    # Dates helper
    def parse_iso_date(d_str):
        if not d_str:
            return None
        try:
            return datetime.strptime(str(d_str)[:10], "%Y-%m-%d").date()
        except Exception:
            return None

    start_d = parse_iso_date(info.travel_start_date if info else None)
    end_d = parse_iso_date(info.travel_end_date if info else None)

    # 4 pairs per row (labels in A,C,E,G; values in B,D,F,H)
    # Row 4: Trip Name (B4), Client (D4), Category (F4), Trip Type (H4)
    # Row 5: Origin (B5), Destination (D5), Mode (F5), Status (H5)
    # Row 6: Start Date (B6), End Date (D6), Duration (F6), Created By (H6)
    # Row 7: Currency (B7), Exchange Rate (D7), Hotel (F7), Meal Plan (H7)
    # Row 8: Vehicle (B8), Version (D8), Created Date (F8), Spacer (H8)
    category_val = trip.category.name if trip.category else "Domestic"
    trip_type_val = trip.trip_type.name if trip.trip_type else "Institute Trip"

    # Standardize values for Excel dropdown match
    if "international" in category_val.lower():
        category_val = "International"
    else:
        category_val = "Domestic"

    if "fit" in trip_type_val.lower():
        trip_type_val = "FIT Trip"
    elif "commercial" in trip_type_val.lower():
        trip_type_val = "Commercial Trip"
    else:
        trip_type_val = "Institute Trip"

    grid_rows = [
        [
            ("Trip Name", trip.trip_name or "Untitled Trip", "input", None),
            ("Client / Institution", trip.client_name or "-", "input", None),
            ("Category", category_val, "input", None),
            ("Trip Type", trip_type_val, "input", None),
        ],
        [
            ("Origin City", info.origin_city if info and info.origin_city else "-", "input", None),
            ("Primary Destination", info.primary_destination if info and info.primary_destination else "-", "input", None),
            ("Planning Mode", trip.planning_mode.name if trip.planning_mode else "Self-Planned", "input", None),
            ("Status", trip.status or "Draft", "input", None),
        ],
        [
            ("Travel Start Date", start_d if start_d else (info.travel_start_date if info and info.travel_start_date else "-"), "input", FMT_DATE if start_d else None),
            ("Travel End Date", end_d if end_d else (info.travel_end_date if info and info.travel_end_date else "-"), "input", FMT_DATE if end_d else None),
            ("Duration (Days)", f"=D{current_row+2}-B{current_row+2}+1" if (start_d and end_d) else trip.duration_days, "calc", FMT_INTEGER),
            ("Created By", trip.created_by.full_name if trip.created_by else "Super Admin", "regular", None),
        ],
        [
            ("Currency", info.currency if info and info.currency else "INR", "input", None),
            ("Exchange Rate", float(info.exchange_rate if info and info.exchange_rate else 1.0), "input", FMT_AMOUNT),
            ("Hotel Category", info.hotel_category if info and info.hotel_category else "Standard", "input", None),
            ("Meal Plan", info.meal_plan if info and info.meal_plan else "Full Board", "input", None),
        ],
        [
            ("Vehicle Type", info.vehicle_type if info and info.vehicle_type else "-", "input", None),
            ("Version", trip.version or 1, "regular", FMT_INTEGER),
            ("DMC Trip", "Yes" if getattr(trip, 'is_dmc', False) else "No", "input", None),
            ("FOC Free Pax", f"{int(getattr(trip.participants, 'foc_count', 0) or 0)} Pax ({getattr(trip.participants, 'foc_room_type', 'Single') or 'Single'} Free)" if (trip.participants and getattr(trip.participants, 'foc_count', 0)) else "0 Pax", "input", None),
        ]
    ]

    # Save exact cell coordinates for dynamic formula binding
    category_cell_ref = "$F$4"
    trip_type_cell_ref = "$H$4"
    exchange_rate_cell_ref = "$D$7"
    trip_currency = (info.currency or "INR").upper() if info else "INR"
    is_foreign_currency = trip_currency != "INR"

    for r_idx, row_pairs in enumerate(grid_rows):
        ws.row_dimensions[current_row].height = 20
        col_idx = 1
        for pair_i, (label, val, v_type, fmt) in enumerate(row_pairs):
            if pair_i < 3:
                # Pairs 1-3: Label in A, C, E; Value in B, D, F
                c_lbl = ws.cell(row=current_row, column=col_idx, value=label)
                c_lbl.font = label_font
                c_lbl.alignment = Alignment(horizontal="left", vertical="center")
                c_lbl.border = hairline_border

                c_val = ws.cell(row=current_row, column=col_idx + 1, value=val)
                if v_type == "input":
                    c_val.font = input_font
                elif v_type == "calc":
                    c_val.font = calc_font
                else:
                    c_val.font = regular_font

                c_val.alignment = Alignment(horizontal="left" if not isinstance(val, (int, float)) or (isinstance(val, str) and not val.startswith("=")) else "right", vertical="center")
                if fmt:
                    c_val.number_format = fmt
                c_val.border = hairline_border

                col_idx += 2
            else:
                # Pair 4: Label in Col 7 (G), Value in Col 8..9 (H:I merged)
                c_lbl = ws.cell(row=current_row, column=7, value=label)
                c_lbl.font = label_font
                c_lbl.alignment = Alignment(horizontal="left", vertical="center")
                c_lbl.border = hairline_border

                ws.merge_cells(start_row=current_row, start_column=8, end_row=current_row, end_column=9)
                c_val = ws.cell(row=current_row, column=8, value=val)
                if v_type == "input":
                    c_val.font = input_font
                elif v_type == "calc":
                    c_val.font = calc_font
                else:
                    c_val.font = regular_font

                c_val.alignment = Alignment(horizontal="left" if not isinstance(val, (int, float)) or (isinstance(val, str) and not val.startswith("=")) else "right", vertical="center")
                if fmt:
                    c_val.number_format = fmt
                c_val.border = hairline_border
                ws.cell(row=current_row, column=9).border = hairline_border

        current_row += 1

    current_row += 1  # spacer

    # -------------------------------------------------------------------------
    # SECTION 2: PARTICIPANTS
    # -------------------------------------------------------------------------
    write_section_bar("2. PARTICIPANTS ROSTER")

    p = trip.participants
    part_headers = [
        "Girls (Students)", "Boys (Students)", "Total Students", 
        "Female Faculty", "Male Faculty", "Female Staff", "Male Staff", "Grand Total Pax", "Paying Pax"
    ]
    
    # Navy header row
    ws.row_dimensions[current_row].height = 22
    for c_idx, h_text in enumerate(part_headers, 1):
        cell = ws.cell(row=current_row, column=c_idx, value=h_text)
        cell.fill = navy_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = hairline_border
    current_row += 1

    # Value row beneath
    part_val_row = current_row
    ws.row_dimensions[current_row].height = 22

    girls_c = (p.girls_count or 0) if p else 0
    boys_c = (p.boys_count or 0) if p else 0
    f_fac = (p.female_faculty_count or 0) if p else 0
    m_fac = (p.male_faculty_count or 0) if p else 0
    f_staff = (getattr(p, 'female_staff_count', 0) or (p.tour_managers_count if p else 0) or 0)
    m_staff = (getattr(p, 'male_staff_count', 0) or (p.local_guides_count if p else 0) or 0)
    total_pax_count = int(girls_c + boys_c + f_fac + m_fac + f_staff + m_staff)

    # A: Girls (editable input)
    c_a = ws.cell(row=current_row, column=1, value=girls_c)
    c_a.font = input_font
    c_a.alignment = Alignment(horizontal="center", vertical="center")
    c_a.number_format = FMT_INTEGER
    c_a.border = hairline_border

    # B: Boys (editable input)
    c_b = ws.cell(row=current_row, column=2, value=boys_c)
    c_b.font = input_font
    c_b.alignment = Alignment(horizontal="center", vertical="center")
    c_b.number_format = FMT_INTEGER
    c_b.border = hairline_border

    # C: Total Students (CALCULATED = A + B)
    c_c = ws.cell(row=current_row, column=3, value=f"=A{part_val_row}+B{part_val_row}")
    c_c.font = calc_font
    c_c.fill = cream_fill
    c_c.alignment = Alignment(horizontal="center", vertical="center")
    c_c.number_format = FMT_INTEGER
    c_c.border = hairline_border

    # D: Female Faculty (editable input)
    c_d = ws.cell(row=current_row, column=4, value=f_fac)
    c_d.font = input_font
    c_d.alignment = Alignment(horizontal="center", vertical="center")
    c_d.number_format = FMT_INTEGER
    c_d.border = hairline_border

    # E: Male Faculty (editable input)
    c_e = ws.cell(row=current_row, column=5, value=m_fac)
    c_e.font = input_font
    c_e.alignment = Alignment(horizontal="center", vertical="center")
    c_e.number_format = FMT_INTEGER
    c_e.border = hairline_border

    # F: Female Staff (editable input)
    c_f = ws.cell(row=current_row, column=6, value=f_staff)
    c_f.font = input_font
    c_f.alignment = Alignment(horizontal="center", vertical="center")
    c_f.number_format = FMT_INTEGER
    c_f.border = hairline_border

    # G: Male Staff (editable input)
    c_g = ws.cell(row=current_row, column=7, value=m_staff)
    c_g.font = input_font
    c_g.alignment = Alignment(horizontal="center", vertical="center")
    c_g.number_format = FMT_INTEGER
    c_g.border = hairline_border

    # H: Grand Total Pax (CALCULATED = C + D + E + F + G)
    c_h = ws.cell(row=current_row, column=8, value=f"=C{part_val_row}+D{part_val_row}+E{part_val_row}+F{part_val_row}+G{part_val_row}")
    c_h.font = calc_font
    c_h.fill = cream_fill
    c_h.alignment = Alignment(horizontal="center", vertical="center")
    c_h.number_format = FMT_INTEGER
    c_h.border = hairline_border

    # I: Paying Pax (CALCULATED based on trip type)
    c_i = ws.cell(row=current_row, column=9, value=f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), C{part_val_row}, C{part_val_row}+D{part_val_row}+E{part_val_row})')
    c_i.font = calc_font
    c_i.fill = cream_fill
    c_i.alignment = Alignment(horizontal="center", vertical="center")
    c_i.number_format = FMT_INTEGER
    c_i.border = hairline_border

    # Cell references
    total_students_cell_ref = f"C{part_val_row}"
    female_fac_ref = f"D{part_val_row}"
    male_fac_ref = f"E{part_val_row}"
    paying_pax_ref = f"$I${part_val_row}"

    current_row += 1
    current_row += 1  # spacer

    # -------------------------------------------------------------------------
    # SECTION 3: COST ENTRIES
    # -------------------------------------------------------------------------
    write_section_bar("3. COST ENTRIES")

    # Shared navy header row: Description (A:E merged), Qty/Pax (F), Rate (G), Total Amount (H), Per Payable (I)
    ws.row_dimensions[current_row].height = 22
    ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=5)
    c_hdr_desc = ws.cell(row=current_row, column=1, value="Service / Entity Description")
    c_hdr_desc.fill = navy_fill
    c_hdr_desc.font = header_font
    c_hdr_desc.alignment = Alignment(horizontal="left", vertical="center", indent=1)
    for c in range(1, 6):
        ws.cell(row=current_row, column=c).fill = navy_fill
        ws.cell(row=current_row, column=c).border = hairline_border

    c_hdr_qty = ws.cell(row=current_row, column=6, value="Qty / Pax Count")
    c_hdr_qty.fill = navy_fill
    c_hdr_qty.font = header_font
    c_hdr_qty.alignment = Alignment(horizontal="center", vertical="center")
    c_hdr_qty.border = hairline_border

    c_hdr_rate = ws.cell(row=current_row, column=7, value="Rate (INR)")
    c_hdr_rate.fill = navy_fill
    c_hdr_rate.font = header_font
    c_hdr_rate.alignment = Alignment(horizontal="right", vertical="center")
    c_hdr_rate.border = hairline_border

    c_hdr_tot = ws.cell(row=current_row, column=8, value="Total Amount (INR)")
    c_hdr_tot.fill = navy_fill
    c_hdr_tot.font = header_font
    c_hdr_tot.alignment = Alignment(horizontal="right", vertical="center")
    c_hdr_tot.border = hairline_border

    c_hdr_pp = ws.cell(row=current_row, column=9, value=f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "Per Student (INR)", "Per Payable (INR)")')
    c_hdr_pp.fill = navy_fill
    c_hdr_pp.font = header_font
    c_hdr_pp.alignment = Alignment(horizontal="right", vertical="center")
    c_hdr_pp.border = hairline_border
    current_row += 1

    category_subtotal_refs = {}

    def write_cost_category(cat_name: str, cat_key: str, entries: list):
        nonlocal current_row
        band_row = current_row
        ws.row_dimensions[current_row].height = 22

        # Merge A:G for band label
        ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=7)
        band_label_cell = ws.cell(row=current_row, column=1, value=cat_name)
        band_label_cell.font = band_font
        band_label_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)

        for c in range(1, 8):
            ws.cell(row=current_row, column=c).fill = grey_band_fill
            ws.cell(row=current_row, column=c).border = hairline_border

        subtotal_cell = ws.cell(row=current_row, column=8)
        subtotal_cell.font = calc_font
        subtotal_cell.fill = grey_band_fill
        subtotal_cell.alignment = Alignment(horizontal="right", vertical="center")
        subtotal_cell.number_format = FMT_AMOUNT
        subtotal_cell.border = hairline_border
        category_subtotal_refs[cat_key] = f"H{band_row}"

        subtotal_pp_cell = ws.cell(row=current_row, column=9)
        subtotal_pp_cell.font = calc_font
        subtotal_pp_cell.fill = grey_band_fill
        subtotal_pp_cell.alignment = Alignment(horizontal="right", vertical="center")
        subtotal_pp_cell.number_format = FMT_AMOUNT
        subtotal_pp_cell.border = hairline_border
        subtotal_pp_cell.value = f"=IF({paying_pax_ref}>0, H{band_row}/{paying_pax_ref}, 0)"

        current_row += 1

        if not entries:
            ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=7)
            no_entry_cell = ws.cell(row=current_row, column=1, value="No entries recorded")
            no_entry_cell.font = note_font
            no_entry_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)
            for c in range(1, 8):
                ws.cell(row=current_row, column=c).border = hairline_border

            zero_cell = ws.cell(row=current_row, column=8, value=0.0)
            zero_cell.font = regular_font
            zero_cell.alignment = Alignment(horizontal="right", vertical="center")
            zero_cell.number_format = FMT_AMOUNT
            zero_cell.border = hairline_border

            zero_pp_cell = ws.cell(row=current_row, column=9, value=0.0)
            zero_pp_cell.font = regular_font
            zero_pp_cell.alignment = Alignment(horizontal="right", vertical="center")
            zero_pp_cell.number_format = FMT_AMOUNT
            zero_pp_cell.border = hairline_border

            subtotal_cell.value = f"=H{current_row}"
            current_row += 1
        else:
            entry_start = current_row
            for entry in entries:
                ws.row_dimensions[current_row].height = 20
                desc, qty, rate = entry
                
                # Merged A:E for Description
                ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=5)
                c_desc = ws.cell(row=current_row, column=1, value=desc)
                c_desc.font = regular_font
                c_desc.alignment = Alignment(horizontal="left", vertical="center", indent=1)
                for c in range(1, 6):
                    ws.cell(row=current_row, column=c).border = hairline_border

                c_qty = ws.cell(row=current_row, column=6, value=qty)
                c_qty.font = input_font
                c_qty.alignment = Alignment(horizontal="center", vertical="center")
                if isinstance(qty, (int, float)):
                    c_qty.number_format = FMT_INTEGER if isinstance(qty, int) else FMT_AMOUNT
                c_qty.border = hairline_border

                c_rate = ws.cell(row=current_row, column=7)
                if is_foreign_currency and cat_key != "overheads":
                    c_rate.value = f"=ROUND({rate}*{exchange_rate_cell_ref}, 2)"
                    c_rate.font = calc_font
                else:
                    c_rate.value = rate
                    c_rate.font = input_font
                c_rate.alignment = Alignment(horizontal="right", vertical="center")
                if isinstance(rate, (int, float)):
                    c_rate.number_format = FMT_AMOUNT
                c_rate.border = hairline_border

                c_tot = ws.cell(row=current_row, column=8, value=f"=F{current_row}*G{current_row}")
                c_tot.font = calc_font
                c_tot.alignment = Alignment(horizontal="right", vertical="center")
                c_tot.number_format = FMT_AMOUNT
                c_tot.border = hairline_border

                c_pp = ws.cell(row=current_row, column=9, value=f"=IF({paying_pax_ref}>0, H{current_row}/{paying_pax_ref}, 0)")
                c_pp.font = calc_font
                c_pp.alignment = Alignment(horizontal="right", vertical="center")
                c_pp.number_format = FMT_AMOUNT
                c_pp.border = hairline_border

                current_row += 1

            entry_end = current_row - 1
            subtotal_cell.value = f"=SUM(H{entry_start}:H{entry_end})"

    # 1. Travel Segments (Flight, Bus, Train)
    travel_data = []
    for seg in trip.travel_segments:
        fare_rows = []
        if seg.fare_details and isinstance(seg.fare_details, list):
            fare_rows = seg.fare_details
        elif seg.notes:
            try:
                parsed = json.loads(seg.notes)
                if isinstance(parsed, list):
                    fare_rows = parsed
            except Exception:
                fare_rows = []

        dep_arr = f"{seg.departure_city or '-'} → {seg.arrival_city or '-'}"

        if fare_rows:
            for r in fare_rows:
                fare = float(r.get("fare") or 0.0)
                count = int(r.get("count") or 0)
                r_type = r.get("type") or ""
                vendor_base = seg.vendor_name or (seg.booking_reference or seg.transport_type)

                # Dedicated Bus Fleet Estimation Row
                if (seg.transport_type.lower() == "bus" or "bus" in r_type.lower()) and "pax_per_bus" in r:
                    b_count = int(r.get("bus_count") or count or 1)
                    pax_cap = int(r.get("pax_per_bus") or 45)
                    c_per_bus = float(r.get("fare") or 0.0)
                    desc = f"{vendor_base} — {b_count} Coaches × {pax_cap} Seats ({r.get('total_pax', total_pax_count)} Pax) (Lump Sum)"
                    qty = b_count
                    rate = c_per_bus
                else:
                    item_name = vendor_base
                    type_str = f" — {r_type}" if (r_type and r_type.lower() not in item_name.lower()) else ""
                    dep_str = f" ({dep_arr})" if (dep_arr and dep_arr != "- → -") else ""
                    is_lump = (count == 1) or ("lump" in str(seg.vendor_name or "").lower()) or ("lump" in str(r_type).lower()) or ("lump" in str(seg.transport_type or "").lower())

                    if is_lump:
                        desc = f"{item_name}{type_str}{dep_str} (Lump Sum)"
                        qty = 1
                        rate = fare if fare > 0 else float(seg.total_cost or 0.0)
                    else:
                        desc = f"{item_name}{type_str}{dep_str} (Per Head)"
                        qty = count if count > 0 else (total_pax_count if total_pax_count > 0 else 1)
                        rate = fare

                travel_data.append((desc, qty, rate))
        else:
            tot = float(seg.total_cost or 0.0)
            is_lump = ("lump" in str(seg.vendor_name or "").lower()) or ("lump" in str(seg.notes or "").lower()) or ("lump" in str(seg.transport_type or "").lower())
            is_perpax = ("per person" in str(seg.vendor_name or "").lower()) or ("per pax" in str(seg.vendor_name or "").lower()) or ("per person" in str(seg.notes or "").lower()) or ("per pax" in str(seg.notes or "").lower())
            item_name = seg.vendor_name or (seg.booking_reference or seg.transport_type)
            dep_str = f" ({dep_arr})" if (dep_arr and dep_arr != "- → -") else ""

            if not is_lump and (is_perpax or total_pax_count > 1):
                desc = f"{item_name}{dep_str} (Per Head)"
                qty = total_pax_count if total_pax_count > 0 else 1
                rate = tot / qty if qty > 0 else tot
            else:
                desc = f"{item_name}{dep_str} (Lump Sum)"
                qty = 1
                rate = tot

            travel_data.append((desc, qty, rate))
    write_cost_category("TRAVEL COSTS", "travel", travel_data)

    # 2. Accommodations (Standard vs DMC Tour Feature + FOC)
    accom_data = []
    is_dmc_trip = bool(getattr(trip, 'is_dmc', False))
    foc_c = int(getattr(trip.participants, 'foc_count', 0) or 0) if trip.participants else 0
    foc_room_t = (getattr(trip.participants, 'foc_room_type', 'Single') or 'Single') if trip.participants else 'Single'

    for acc in trip.accommodations:
        hotel_name = acc.hotel_name or "Hotel"
        is_dmc_hotel = is_dmc_trip or (acc.student_room_type and "dmc" in acc.student_room_type.lower())
        if is_dmc_hotel:
            cat_rows = getattr(acc, "category_details", None)
            if isinstance(cat_rows, list) and len(cat_rows) > 0:
                for idx_c, r in enumerate(cat_rows):
                    r_type = r.get("type") or f"Type {idx_c + 1}"
                    r_fare = float(r.get("fare") or 0.0)
                    r_count = int(r.get("count") or 0)
                    foc_note = f" · {foc_c} FOC Free" if (foc_c > 0 and idx_c == 0) else ""
                    desc = f"{hotel_name} — {r_type}{foc_note} (Per Head)"
                    accom_data.append((desc, r_count, r_fare))
            else:
                # DMC Mode legacy fallback: strictly per person across paying pax (FOC waived)
                payable_pax = max(0, total_pax_count - foc_c) if total_pax_count > 0 else 1
                rate_per_pax = float(acc.cost_per_room_night or 0.0)
                if rate_per_pax == 0.0 and float(acc.total_room_cost or 0.0) > 0:
                    rate_per_pax = float(acc.total_room_cost or 0.0) / payable_pax if payable_pax > 0 else 0.0
                foc_note = f" · {foc_c} FOC Free" if foc_c > 0 else ""
                desc = f"{hotel_name}{foc_note} (Per Head)"
                qty = payable_pax
                rate = rate_per_pax
                accom_data.append((desc, qty, rate))
        else:
            plan = acc.student_room_type or "Double"
            nights = acc.nights or 1
            dates_str = f"{acc.check_in} to {acc.check_out}" if (acc.check_in and acc.check_in != "-" and acc.check_out and acc.check_out != "-") else ""
            city_str = f" · {acc.city}" if (acc.city and acc.city != "-") else ""
            date_info = f" ({dates_str})" if dates_str else ""
            foc_note = f" · {foc_c} FOC ({foc_room_t} Share)" if foc_c > 0 else ""
            desc = f"{hotel_name} — {plan} Plan{city_str} · {nights} Nights{date_info}{foc_note}"
            qty = nights
            rate = float(acc.total_room_cost or 0.0) / float(nights) if nights > 0 else float(acc.total_room_cost or 0.0)
            accom_data.append((desc, qty, rate))
    write_cost_category("ACCOMMODATION COSTS", "accommodation", accom_data)

    # 3. Meals (Lump sum = 1 meal rate × meals_count)
    meals_data = []
    for m in trip.meals:
        tot = float(m.total_cost or 0.0)
        m_vendor = m.vendor_name or "-"
        m_title = m.meal_type or "Meal Package"
        m_qty = 1
        m_rate = tot
        is_perpax = False
        meals_count = 1

        if m.notes:
            try:
                m_details = json.loads(m.notes)
                if isinstance(m_details, dict):
                    m_title = m_details.get("name") or m.meal_type or "Meal Package"
                    meals_count = int(m_details.get("meals_count") or 1)
                    if m_details.get("pricing_mode") == "per_person":
                        is_perpax = True
                        pax_c = int(m_details.get("pax_count") or total_pax_count or 1)
                        m_qty = pax_c
                        unit_r = float(m_details.get("rate") or 0.0)
                        m_rate = unit_r * meals_count if unit_r > 0 else (tot / pax_c if pax_c > 0 else tot)
                    else:
                        # Lump sum: rate is for ONE meal, quantity is meals_count
                        is_perpax = False
                        m_qty = meals_count
                        m_rate = float(m_details.get("rate") or 0.0)
                        if m_rate == 0.0 and tot > 0:
                            m_rate = tot / meals_count
            except Exception:
                pass
        
        vendor_str = f" — {m_vendor}" if (m_vendor and m_vendor not in ["-", m_title, "Lumpsum (Group Cost)", "Per Person Rate"]) else ""
        if is_perpax:
            desc = f"{m_title}{vendor_str} (Per Head)"
        else:
            desc = f"{m_title}{vendor_str} (Lump Sum)"
        meals_data.append((desc, m_qty, m_rate))
    write_cost_category("MEALS & CATERING", "meals", meals_data)

    # 4. Activities
    activities_data = []
    for act in trip.activities:
        tot = float(act.total_cost or 0.0)
        act_detail = "-"
        act_qty = 1
        act_rate = tot
        is_perpax = False
        if act.notes:
            try:
                act_details = json.loads(act.notes)
                if isinstance(act_details, dict):
                    act_detail = act_details.get("name") or act_details.get("description") or "-"
                    if act_details.get("pricing_mode") == "per_person":
                        is_perpax = True
                        pax_c = int(act_details.get("pax_count") or total_pax_count or 1)
                        act_qty = pax_c
                        act_rate = float(act_details.get("rate") or 0.0)
            except Exception:
                act_detail = str(act.notes)

        act_name = act.activity_name or "Activity"
        if act_detail.startswith("{") or act_detail in ["-", act_name]:
            act_detail = ""
        detail_str = f" — {act_detail}" if act_detail else ""
        loc_str = f" ({act.location})" if (act.location and act.location != "-") else ""
        
        if is_perpax:
            desc = f"{act_name}{detail_str}{loc_str} (Per Head)"
        else:
            desc = f"{act_name}{detail_str}{loc_str} (Lump Sum)"

        activities_data.append((desc, act_qty, act_rate))
    write_cost_category("ACTIVITIES & SIGHTSEEING", "activities", activities_data)

    # 5. Visa & Insurance
    visa_ins_data = []
    for v in trip.visas:
        applicants = v.total_applicants or 1
        rate = float(v.per_person_cost or 0.0)
        v_title = v.country or "Visa Application"
        desc = f"{v_title} (Per Head)"
        visa_ins_data.append((desc, applicants, rate))
    for ins in trip.insurances:
        insured = ins.total_insured or 1
        rate = float(ins.per_person_cost or 0.0)
        ins_title = ins.provider or "Travel Insurance"
        desc = f"{ins_title} (Per Head)"
        visa_ins_data.append((desc, insured, rate))
    write_cost_category("VISA & TRAVEL INSURANCE", "visa_insurance", visa_ins_data)

    # 6. Overheads
    overheads_data = []
    for o in trip.overheads:
        tot = float(o.total_cost or 0.0)
        desc_val = o.description or o.category or "Operational Overhead"
        cat = o.category or ""

        is_perpax = any(k in desc_val.lower() for k in ["per person", "per pax", "/pax", "per head"]) or any(k in cat.lower() for k in ["per person", "per pax", "/pax"])

        if is_perpax and total_pax_count > 0:
            desc = f"{desc_val} (Per Head)"
            qty = total_pax_count
            rate = tot / total_pax_count
        else:
            desc = f"{desc_val} (Lump Sum)"
            qty = 1
            rate = tot

        overheads_data.append((desc, qty, rate))
    write_cost_category("OPERATIONAL OVERHEADS", "overheads", overheads_data)

    current_row += 1  # spacer

    # -------------------------------------------------------------------------
    # SECTION 4: FINANCIAL CONSOLIDATION
    # -------------------------------------------------------------------------
    write_section_bar("4. FINANCIAL CONSOLIDATION & APPORTIONMENT")

    # Header Row: Line (A:C merged), Rate (D), Basis note (merged E:G), Total Amount INR (H), Amount Per Payable (I)
    ws.row_dimensions[current_row].height = 22
    ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=3)
    c_line = ws.cell(row=current_row, column=1, value="Financial Line Item")
    c_line.font = header_font
    c_line.fill = navy_fill
    c_line.alignment = Alignment(horizontal="left", vertical="center", indent=1)

    for c in range(1, 4):
        ws.cell(row=current_row, column=c).fill = navy_fill
        ws.cell(row=current_row, column=c).border = hairline_border

    c_rate = ws.cell(row=current_row, column=4, value="Rate / %")
    c_rate.font = header_font
    c_rate.fill = navy_fill
    c_rate.alignment = Alignment(horizontal="center", vertical="center")
    c_rate.border = hairline_border

    ws.merge_cells(start_row=current_row, start_column=5, end_row=current_row, end_column=7)
    c_basis = ws.cell(row=current_row, column=5, value="Basis Note & Formula Apportionment")
    c_basis.font = header_font
    c_basis.fill = navy_fill
    c_basis.alignment = Alignment(horizontal="left", vertical="center", indent=1)

    for c in range(5, 8):
        ws.cell(row=current_row, column=c).fill = navy_fill
        ws.cell(row=current_row, column=c).border = hairline_border

    c_amt = ws.cell(row=current_row, column=8, value="Total Amount (INR)")
    c_amt.font = header_font
    c_amt.fill = navy_fill
    c_amt.alignment = Alignment(horizontal="right", vertical="center")
    c_amt.border = hairline_border

    c_app = ws.cell(row=current_row, column=9, value=f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "Per Student (INR)", "Per Payable (INR)")')
    c_app.font = header_font
    c_app.fill = navy_fill
    c_app.alignment = Alignment(horizontal="right", vertical="center")
    c_app.border = hairline_border

    current_row += 1

    cs = trip.cost_summary

    # Rates from cost summary
    margin_pct = float(cs.margin_percentage if cs and cs.margin_percentage is not None else 10.0) / 100.0
    contingency_pct = float(cs.contingency_percentage if cs and cs.contingency_percentage is not None else 0.0) / 100.0
    gst_pct = float(cs.gst_percentage if cs and cs.gst_percentage is not None else 5.0) / 100.0
    tcs_base_pct = float(cs.tcs_percentage if cs and cs.tcs_percentage is not None and cs.tcs_percentage > 0 else 5.0) / 100.0
    tds_pct = float(cs.tds_percentage if cs and cs.tds_percentage is not None else 0.0) / 100.0

    # Helper to write consolidation row
    def write_cons_row(label: str, rate_val, amt_formula, basis_note: str, is_highlight: bool = False, rate_is_input: bool = True, is_paying_count: bool = False):
        nonlocal current_row
        r = current_row
        ws.row_dimensions[r].height = 21

        # A:C merged
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
        lbl_c = ws.cell(row=r, column=1, value=label)
        lbl_c.font = calc_font if is_highlight else regular_font
        lbl_c.alignment = Alignment(horizontal="left", vertical="center", indent=1)

        # D: Rate
        rate_c = ws.cell(row=r, column=4, value=rate_val)
        if rate_val is not None and rate_val != "-":
            rate_c.font = input_font if rate_is_input else calc_font
            rate_c.number_format = FMT_RATE
        else:
            rate_c.font = regular_font
        rate_c.alignment = Alignment(horizontal="center", vertical="center")

        # E:G merged for Basis Note & Formula Apportionment
        ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=7)
        note_c = ws.cell(row=r, column=5, value=basis_note)
        note_c.font = note_font
        note_c.alignment = Alignment(horizontal="left", vertical="center", indent=1)

        # H: Total Amount (INR)
        amt_c = ws.cell(row=r, column=8, value=amt_formula)
        amt_c.font = calc_font
        amt_c.number_format = FMT_INTEGER if is_paying_count else FMT_AMOUNT
        amt_c.alignment = Alignment(horizontal="center" if is_paying_count else "right", vertical="center")

        # I: Per Payable (INR)
        pp_c = ws.cell(row=r, column=9)
        if is_paying_count:
            pp_c.value = "-"
            pp_c.font = regular_font
            pp_c.alignment = Alignment(horizontal="center", vertical="center")
        else:
            pp_c.value = f"=IF({paying_pax_ref}>0, H{r}/{paying_pax_ref}, 0)"
            pp_c.font = calc_font
            pp_c.alignment = Alignment(horizontal="right", vertical="center")
            pp_c.number_format = FMT_AMOUNT

        for col in range(1, 10):
            cell = ws.cell(row=r, column=col)
            cell.border = hairline_border
            if is_highlight:
                cell.fill = cream_fill

        current_row += 1
        return r

    # 1. Total Direct Costs = sum of category subtotals
    direct_cats = [category_subtotal_refs[k] for k in ["travel", "accommodation", "meals", "activities", "visa_insurance"] if k in category_subtotal_refs]
    direct_sum_formula = f"={'+'.join(direct_cats)}" if direct_cats else "=0"
    r_direct = write_cons_row("Total Direct Costs", "-", direct_sum_formula, "Sum of Travel, Accommodation, Meals, Activities, Visa & Insurance")

    # 2. Operational Overheads
    r_overheads = write_cons_row("Operational Overheads", "-", f"={category_subtotal_refs.get('overheads', 'H0')}", "Operational, contingency & manager overheads")

    # 3. Subtotal (Net Cost) = direct costs + overheads (already in INR)
    r_subtotal = write_cons_row(
        "Subtotal (Net Cost)", 
        "-", 
        f"=H{r_direct}+H{r_overheads}", 
        "Direct Costs + Operational Overheads (in INR)", 
        is_highlight=False, 
        rate_is_input=False
    )

    # 4. Company Margin = rate * subtotal
    r_margin = write_cons_row("Company Margin", margin_pct, f"=D{current_row}*H{r_subtotal}", "Margin applied on net subtotal")

    # 5. Total Before Tax = subtotal + margin (CREAM FILL)
    r_total_before_tax = write_cons_row(
        "Total Before Tax (Quoted Cost)", 
        "-", 
        f"=H{r_subtotal}+H{r_margin}", 
        "Subtotal + Company Margin", 
        is_highlight=True
    )

    # 6. GST = rate * total before tax
    r_gst = write_cons_row("Goods & Services Tax (GST)", gst_pct, f"=D{current_row}*H{r_total_before_tax}", "GST applied on total quoted cost before tax")

    # 7. TCS (International Tour Constraint):
    # Rule: If Domestic Tour -> TCS is strictly 0. If International Tour -> TCS applies on (Total before tax + GST).
    tcs_rate_formula = f'=IF(ISNUMBER(SEARCH("Domestic", {category_cell_ref})), 0, {tcs_base_pct})'
    tcs_amount_formula = f'=IF(ISNUMBER(SEARCH("Domestic", {category_cell_ref})), 0, D{current_row}*(H{r_total_before_tax}+H{r_gst}))'
    tcs_note_formula = f'=IF(ISNUMBER(SEARCH("Domestic", {category_cell_ref})), "Domestic Tour: TCS strictly not applicable (0%)", "International Tour: TCS applicable on (Quoted Cost + GST)")'
    
    r_tcs = write_cons_row(
        "Tax Collected at Source (TCS)", 
        tcs_rate_formula, 
        tcs_amount_formula, 
        tcs_note_formula,
        rate_is_input=False
    )

    # 8. GRAND TOTAL = total before tax + GST + TCS (CREAM FILL)
    r_grand_total = write_cons_row(
        "GRAND TOTAL", 
        "-", 
        f"=H{r_total_before_tax}+H{r_gst}+H{r_tcs}", 
        "Total before tax + GST + TCS", 
        is_highlight=True
    )

    # 11. Paying Participants Count (All 3 Trip Types Constraints):
    # Rules:
    # 1) Institute Trip: Only students (Girls + Boys) are payable. Faculty & staff are absorbed.
    # 2) Commercial Trip / FIT Trip: Every adult or kid is payable EXCEPT staff. (Girls + Boys + Female Faculty + Male Faculty).
    # Dynamic constraint in Excel formula referencing Trip Type cell H4:
    paying_label_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "Total Paying Students (Institute Trip)", "Total Paying Pax (Commercial / FIT - Staff Excluded)")'
    paying_count_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), {total_students_cell_ref}, {total_students_cell_ref}+{female_fac_ref}+{male_fac_ref})'
    paying_note_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "Institute Trip: Only students are payable (faculty & staff costs absorbed)", "Commercial / FIT: Every member is payable except staff")'

    r_paying_pax = write_cons_row(
        paying_label_formula,
        "-",
        paying_count_formula,
        paying_note_formula,
        is_paying_count=True
    )

    # 12. Cost Per Person Before Tax = Pure Base Net Cost / Paying Count (CREAM HIGHLIGHT)
    cost_before_tax_label_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "COST PER STUDENT (BEFORE MARGIN & TAX)", "COST PER PAYING PAX (BEFORE MARGIN & TAX)")'
    cost_before_tax_note_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "Pure base net cost per paying student before margin & taxes (Net Cost ÷ Students)", "Pure base net cost per paying participant before margin & taxes (Net Cost ÷ Paying Pax)")'

    r_cost_per_pax_before_tax = write_cons_row(
        cost_before_tax_label_formula,
        "-",
        f"=H{r_subtotal}",
        cost_before_tax_note_formula,
        is_highlight=True
    )

    # 13. Final Price Per Person After Tax = Grand Total / Paying Count (CREAM HIGHLIGHT)
    cost_per_pax_label_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "FINAL PRICE PER STUDENT (AFTER TAX)", "FINAL PRICE PER PAYING PAX (AFTER TAX)")'
    cost_per_pax_note_formula = f'=IF(ISNUMBER(SEARCH("Institute", {trip_type_cell_ref})), "Final quoted price per paying student (incl. taxes)", "Final quoted price per paying participant (incl. taxes)")'

    r_cost_per_pax = write_cons_row(
        cost_per_pax_label_formula,
        "-",
        f"=H{r_grand_total}",
        cost_per_pax_note_formula,
        is_highlight=True
    )

    # 14. Net Profit / Margin Realized
    write_cons_row(
        "Net Profit / Margin Realized",
        "-",
        f"=H{r_margin}",
        "Company Margin Amount (= Paying Pax × Margin per Pax)"
    )

    current_row += 1  # spacer

    # -------------------------------------------------------------------------
    # SECTION 5: APPROVAL HISTORY & AUDIT TRAIL
    # -------------------------------------------------------------------------
    write_section_bar("5. APPROVAL HISTORY & AUDIT TRAIL")

    # Navy Header: Date & Time (A:B), Approver (C:D), Action (E), Comment (F:I)
    ws.row_dimensions[current_row].height = 22
    ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=2)
    c_ah1 = ws.cell(row=current_row, column=1, value="Date & Time")
    c_ah1.font = header_font
    c_ah1.fill = navy_fill
    c_ah1.alignment = Alignment(horizontal="center", vertical="center")

    for c in range(1, 3):
        ws.cell(row=current_row, column=c).fill = navy_fill
        ws.cell(row=current_row, column=c).border = hairline_border

    ws.merge_cells(start_row=current_row, start_column=3, end_row=current_row, end_column=4)
    c_ah2 = ws.cell(row=current_row, column=3, value="Approver Name")
    c_ah2.font = header_font
    c_ah2.fill = navy_fill
    c_ah2.alignment = Alignment(horizontal="center", vertical="center")

    for c in range(3, 5):
        ws.cell(row=current_row, column=c).fill = navy_fill
        ws.cell(row=current_row, column=c).border = hairline_border

    c_ah3 = ws.cell(row=current_row, column=5, value="Action")
    c_ah3.font = header_font
    c_ah3.fill = navy_fill
    c_ah3.alignment = Alignment(horizontal="center", vertical="center")
    c_ah3.border = hairline_border

    ws.merge_cells(start_row=current_row, start_column=6, end_row=current_row, end_column=9)
    c_ah4 = ws.cell(row=current_row, column=6, value="Comment / Remarks")
    c_ah4.font = header_font
    c_ah4.fill = navy_fill
    c_ah4.alignment = Alignment(horizontal="left", vertical="center", indent=1)

    for c in range(6, 10):
        ws.cell(row=current_row, column=c).fill = navy_fill
        ws.cell(row=current_row, column=c).border = hairline_border

    current_row += 1

    approvals = trip.approvals
    if not approvals:
        ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=9)
        no_app_c = ws.cell(row=current_row, column=1, value="No approval actions recorded yet")
        no_app_c.font = note_font
        no_app_c.alignment = Alignment(horizontal="center", vertical="center")
        for c in range(1, 10):
            ws.cell(row=current_row, column=c).border = hairline_border
        current_row += 1
    else:
        for app in approvals:
            ws.row_dimensions[current_row].height = 20
            
            ws.merge_cells(start_row=current_row, start_column=1, end_row=current_row, end_column=2)
            d_cell = ws.cell(row=current_row, column=1, value=app.created_at.strftime("%Y-%m-%d %H:%M:%S") if app.created_at else "-")
            d_cell.font = regular_font
            d_cell.alignment = Alignment(horizontal="center", vertical="center")

            ws.merge_cells(start_row=current_row, start_column=3, end_row=current_row, end_column=4)
            name_cell = ws.cell(row=current_row, column=3, value=app.approver.full_name if app.approver else "Super Admin")
            name_cell.font = regular_font
            name_cell.alignment = Alignment(horizontal="center", vertical="center")

            act_cell = ws.cell(row=current_row, column=5, value=app.action or "Approved")
            act_cell.font = calc_font
            act_cell.alignment = Alignment(horizontal="center", vertical="center")

            ws.merge_cells(start_row=current_row, start_column=6, end_row=current_row, end_column=9)
            comm_cell = ws.cell(row=current_row, column=6, value=app.comment or "-")
            comm_cell.font = regular_font
            comm_cell.alignment = Alignment(horizontal="left", vertical="center", indent=1)

            for c in range(1, 10):
                ws.cell(row=current_row, column=c).border = hairline_border

            current_row += 1

    # -------------------------------------------------------------------------
    # EXCEL DATA VALIDATIONS (Strict User Constraints)
    # -------------------------------------------------------------------------
    # 1. Category Constraint: Strictly Domestic or International
    dv_category = DataValidation(
        type="list", 
        formula1='"Domestic,International"', 
        allow_blank=False,
        errorStyle="stop",
        showErrorMessage=True,
        errorTitle="Invalid Tour Category",
        error="Only 'Domestic' or 'International' is permitted."
    )
    ws.add_data_validation(dv_category)
    dv_category.add("F4")

    # 2. Trip Type Constraint: Strictly Institute Trip, Commercial Trip, or FIT Trip
    dv_type = DataValidation(
        type="list", 
        formula1='"Institute Trip,Commercial Trip,FIT Trip"', 
        allow_blank=False,
        errorStyle="stop",
        showErrorMessage=True,
        errorTitle="Invalid Trip Type",
        error="Only 'Institute Trip', 'Commercial Trip', or 'FIT Trip' is permitted."
    )
    ws.add_data_validation(dv_type)
    dv_type.add("H4")

    # 3. Status Constraint: Draft, Pending Approval, Changes Requested, Approved
    dv_status = DataValidation(
        type="list", 
        formula1='"Draft,Pending Approval,Changes Requested,Approved"', 
        allow_blank=False,
        errorStyle="stop",
        showErrorMessage=True,
        errorTitle="Invalid Workflow Status",
        error="Only standard workflow statuses are permitted."
    )
    ws.add_data_validation(dv_status)
    dv_status.add("H5")

    # -------------------------------------------------------------------------
    # COLUMN WIDTHS (compact proportions so A4 fit-to-width keeps text large)
    # -------------------------------------------------------------------------
    col_widths = {
        "A": 13,  # Item / Labels / Date
        "B": 16,  # Vendor / Detail / Value
        "C": 13,  # City / Location / Total Students
        "D": 12,  # From / Faculty / Rate %
        "E": 14,  # To / Faculty / Notes
        "F": 10,  # Qty / Plan / Staff / Notes
        "G": 11,  # Rate / Staff / Notes
        "H": 13,  # Total / Grand Total Pax / Amount (INR)
        "I": 13,  # Per Payable / Paying Pax / Per Student (INR)
    }
    for col_letter, width in col_widths.items():
        ws.column_dimensions[col_letter].width = width

    # Ensure Sheet 1 ("Cost Sheet") is the active sheet on open
    wb.active = 0

    # Save to memory stream
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    return output
