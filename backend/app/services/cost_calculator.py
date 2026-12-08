from decimal import Decimal, ROUND_HALF_UP
from app.services.tax_calculator import round_curr, calculate_taxes
from app.models.trip import Trip

from decimal import Decimal, ROUND_HALF_UP
from app.services.tax_calculator import round_curr, calculate_taxes
from app.models.trip import Trip

def calculate_trip_costs(trip: Trip) -> dict:
    """
    Calculates authoritative financial summary for the entire trip according to the commercial rules:
    Rule 1: Direct Costs (Travel + Accommodation + Meals + Activities + Visa + Insurance)
    Rule 2: Dual Buckets:
            - Bucket A: Selected Foreign Currency (if trip.currency != 'INR')
            - Bucket B: Direct INR (Overheads, plus native INR items)
            - Net Cost = Bucket A * Exchange Rate + Bucket B
    Rule 3: Margin can be percentage or fixed amount:
            - If percentage: Margin Amount = Net Cost * (margin_pct / 100)
            - If amount: Margin % = (Margin Amount / Net Cost) * 100
    Rule 4: Quoted Cost = Net Cost + Margin Amount
    Rule 5: GST = Quoted Cost * (gst_pct / 100)
    Rule 6: TCS:
            - If Domestic Tour: TCS is strictly 0.
            - If International Tour: TCS can be % or amount, applied on (Quoted Cost + GST).
    Rule 7: Grand Total = Quoted Cost + GST + TCS (- TDS if any)
    Rule 8: Payable Count:
            - For Institute trip: total paying students = girls_count + boys_count
            - For Commercial/FIT: total paying pax
    Rule 9: Final Quoted Price Per Student/Pax = Grand Total / Payable Count
    Rule 10: Net Profit = Margin Amount (equals Payable Count * Margin Per Pax)
    """
    currency = trip.basic_info.currency if trip.basic_info else "INR"
    exchange_rate = Decimal(str(trip.basic_info.exchange_rate if (trip.basic_info and trip.basic_info.exchange_rate) else "1.0"))
    if exchange_rate <= Decimal("0"):
        exchange_rate = Decimal("1.0")

    is_domestic = False
    if trip.category and "domestic" in trip.category.name.lower():
        is_domestic = True
    elif trip.category_id == 1:
        is_domestic = True

    # Direct line items
    travel_cost = sum(Decimal(str(seg.total_cost or 0)) for seg in trip.travel_segments)
    accom_cost = sum(Decimal(str(acc.total_room_cost or 0)) for acc in trip.accommodations)
    meals_cost = sum(Decimal(str(m.total_cost or 0)) for m in trip.meals)
    activities_cost = sum(Decimal(str(act.total_cost or 0)) for act in trip.activities)
    visa_cost = sum(Decimal(str(v.total_cost or 0)) for v in trip.visas)
    insurance_cost = sum(Decimal(str(i.total_cost or 0)) for i in trip.insurances)
    
    direct_costs_sum = travel_cost + accom_cost + meals_cost + activities_cost + visa_cost + insurance_cost
    overheads_cost = sum(Decimal(str(o.total_cost or 0)) for o in trip.overheads)

    if currency != "INR":
        bucket_fc = direct_costs_sum
        bucket_fc_inr = round_curr(bucket_fc * exchange_rate)
        bucket_inr = overheads_cost
        net_cost = bucket_fc_inr + bucket_inr
    else:
        bucket_fc = Decimal("0.00")
        bucket_fc_inr = Decimal("0.00")
        bucket_inr = direct_costs_sum + overheads_cost
        net_cost = bucket_inr

    # Margin Engine
    existing_summary = trip.cost_summary
    margin_type = existing_summary.margin_type if (existing_summary and existing_summary.margin_type) else "percentage"
    
    if margin_type == "amount":
        margin_amt = round_curr(Decimal(str(existing_summary.margin_amount if existing_summary and existing_summary.margin_amount is not None else 0.0)))
        margin_pct = round_curr((margin_amt / net_cost * Decimal("100.0"))) if net_cost > 0 else Decimal("0.00")
    else:
        margin_pct = Decimal(str(existing_summary.margin_percentage if existing_summary and existing_summary.margin_percentage is not None else 10.0))
        margin_amt = round_curr(net_cost * (margin_pct / Decimal("100.0")))

    # Contingency (strictly 0 as removed by user)
    contingency_pct = Decimal("0.00")
    contingency_amt = Decimal("0.00")

    quoted_cost = net_cost + margin_amt

    # GST
    gst_pct = Decimal(str(existing_summary.gst_percentage if existing_summary and existing_summary.gst_percentage is not None else 5.0))
    
    # TCS
    tcs_type = existing_summary.tcs_type if (existing_summary and existing_summary.tcs_type) else "percentage"
    tcs_pct = Decimal(str(existing_summary.tcs_percentage if existing_summary and existing_summary.tcs_percentage is not None else 0.0))
    tcs_amt_fixed = Decimal(str(existing_summary.tcs_amount if existing_summary and existing_summary.tcs_amount is not None else 0.0))
    
    tds_pct = Decimal("0.00")

    taxes = calculate_taxes(
        total_before_tax=quoted_cost,
        gst_percentage=gst_pct,
        tcs_percentage=tcs_pct,
        tcs_amount_fixed=tcs_amt_fixed,
        tcs_type=tcs_type,
        is_domestic=is_domestic,
        tds_percentage=tds_pct
    )

    grand_total = taxes["grand_total"]

    # Payable count (paying pax):
    # - For Institute Trip: only students (girls + boys) are payable. Faculty and staff costs are absorbed.
    # - For Commercial Trip or FIT Trip: every member (adult or kid) is payable EXCEPT staff.
    payable_count = 0
    if trip.participants:
        type_name = ""
        if getattr(trip, "trip_type", None) and getattr(trip.trip_type, "name", None):
            type_name = trip.trip_type.name.lower()
        elif getattr(trip, "type", None) and getattr(trip.type, "name", None):
            type_name = trip.type.name.lower()
        
        type_id = getattr(trip, "type_id", None)
        is_commercial_or_fit = "commercial" in type_name or "fit" in type_name or type_id in [2, 3]

        if is_commercial_or_fit:
            kids_count = (trip.participants.girls_count or 0) + (trip.participants.boys_count or 0)
            adults_count = (trip.participants.female_faculty_count or 0) + (trip.participants.male_faculty_count or 0)
            payable_count = kids_count + adults_count
            if payable_count == 0:
                legacy_total = getattr(trip.participants, "total_pax", 0) or 0
                if legacy_total > 0:
                    staff_count = (trip.participants.female_staff_count or 0) + (trip.participants.male_staff_count or 0)
                    payable_count = max(0, legacy_total - staff_count)
        else:
            payable_count = (trip.participants.girls_count or 0) + (trip.participants.boys_count or 0)

    cost_per_payable_pax_before_tax = Decimal("0.00")
    cost_per_payable_pax_after_tax = Decimal("0.00")
    if payable_count > 0:
        cost_per_payable_pax_before_tax = round_curr(net_cost / Decimal(payable_count))
        cost_per_payable_pax_after_tax = round_curr(grand_total / Decimal(payable_count))

    cost_per_payable_pax = cost_per_payable_pax_after_tax
    net_profit = margin_amt

    return {
        "total_direct_costs": round_curr(direct_costs_sum),
        "overheads_cost": round_curr(overheads_cost),
        "subtotal": round_curr(net_cost),
        "bucket_foreign_amount": round_curr(bucket_fc),
        "bucket_inr_amount": round_curr(bucket_inr),
        "margin_type": margin_type,
        "margin_percentage": margin_pct,
        "margin_amount": margin_amt,
        "quoted_cost": round_curr(quoted_cost),
        "contingency_percentage": contingency_pct,
        "contingency_amount": contingency_amt,
        "total_before_tax": round_curr(quoted_cost),
        "gst_percentage": gst_pct,
        "gst_amount": taxes["gst_amount"],
        "tcs_type": tcs_type if not is_domestic else "percentage",
        "tcs_percentage": taxes.get("tcs_percentage", tcs_pct),
        "tcs_amount": taxes["tcs_amount"],
        "tds_percentage": tds_pct,
        "tds_amount": taxes["tds_amount"],
        "grand_total": grand_total,
        "total_students": payable_count,
        "payable_count": payable_count,
        "cost_per_student": cost_per_payable_pax_after_tax,
        "cost_per_payable_pax": cost_per_payable_pax_after_tax,
        "cost_per_student_before_tax": cost_per_payable_pax_before_tax,
        "cost_per_payable_pax_before_tax": cost_per_payable_pax_before_tax,
        "cost_per_student_after_tax": cost_per_payable_pax_after_tax,
        "cost_per_payable_pax_after_tax": cost_per_payable_pax_after_tax,
        "price_per_person_before_tax": cost_per_payable_pax_before_tax,
        "price_per_person_after_tax": cost_per_payable_pax_after_tax,
        "net_profit": net_profit
    }
