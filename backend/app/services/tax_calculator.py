from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Optional

def round_curr(val: Any) -> Decimal:
    if not isinstance(val, Decimal):
        val = Decimal(str(val))
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def calculate_taxes(
    total_before_tax: Decimal,
    gst_percentage: Decimal = Decimal("5.0"),
    tcs_percentage: Decimal = Decimal("0.0"),
    tcs_amount_fixed: Optional[Decimal] = None,
    tcs_type: str = "percentage",
    is_domestic: bool = False,
    tds_percentage: Decimal = Decimal("0.0")
) -> dict:
    """
    Computes GST, TCS, and TDS:
    - GST is calculated on total_before_tax (Quoted Cost).
    - If Domestic: TCS is strictly 0.0.
    - If International: TCS is applied on (total_before_tax + GST) in percentage or fixed amount.
    - TDS is an advance tax deduction from the invoice amount, while GST and TCS add to it.
    """
    if not isinstance(total_before_tax, Decimal):
        total_before_tax = Decimal(str(total_before_tax))
    if not isinstance(gst_percentage, Decimal):
        gst_percentage = Decimal(str(gst_percentage))
    if not isinstance(tcs_percentage, Decimal):
        tcs_percentage = Decimal(str(tcs_percentage))
    if not isinstance(tds_percentage, Decimal):
        tds_percentage = Decimal(str(tds_percentage))

    gst_amount = round_curr(total_before_tax * (gst_percentage / Decimal("100.0")))
    taxable_for_tcs = total_before_tax + gst_amount

    if is_domestic:
        tcs_amount = Decimal("0.00")
        tcs_percentage = Decimal("0.00")
    elif tcs_type == "amount" and tcs_amount_fixed is not None:
        tcs_amount = round_curr(tcs_amount_fixed)
        tcs_percentage = round_curr((tcs_amount / taxable_for_tcs * Decimal("100.0"))) if taxable_for_tcs > 0 else Decimal("0.00")
    else:
        tcs_amount = round_curr(taxable_for_tcs * (tcs_percentage / Decimal("100.0")))

    tds_amount = round_curr(total_before_tax * (tds_percentage / Decimal("100.0")))
    grand_total = total_before_tax + gst_amount + tcs_amount - tds_amount

    return {
        "gst_amount": gst_amount,
        "tcs_amount": tcs_amount,
        "tds_amount": tds_amount,
        "grand_total": round_curr(grand_total)
    }
