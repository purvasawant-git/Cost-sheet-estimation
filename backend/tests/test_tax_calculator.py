from decimal import Decimal
from app.services.tax_calculator import calculate_taxes, round_curr

def test_tax_calculator_independent_gst_tcs_tds():
    base = Decimal("100000.00")
    # GST 5% = 5000
    # Taxable for TCS = 105000. TCS 5% = 5250
    # TDS 2% on base 100000 = 2000 (deduction)
    # Grand Total = 100000 + 5000 + 5250 - 2000 = 108250.00
    res = calculate_taxes(
        total_before_tax=base,
        gst_percentage=Decimal("5.0"),
        tcs_percentage=Decimal("5.0"),
        tds_percentage=Decimal("2.0")
    )
    assert res["gst_amount"] == Decimal("5000.00")
    assert res["tcs_amount"] == Decimal("5250.00")
    assert res["tds_amount"] == Decimal("2000.00")
    assert res["grand_total"] == Decimal("108250.00")

def test_tax_calculator_zero_taxes():
    base = Decimal("50000.00")
    res = calculate_taxes(
        total_before_tax=base,
        gst_percentage=Decimal("0.0"),
        tcs_percentage=Decimal("0.0"),
        tds_percentage=Decimal("0.0")
    )
    assert res["gst_amount"] == Decimal("0.00")
    assert res["tcs_amount"] == Decimal("0.00")
    assert res["tds_amount"] == Decimal("0.00")
    assert res["grand_total"] == Decimal("50000.00")
