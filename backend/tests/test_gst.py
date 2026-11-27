import pytest
from backend.gst_export import validate_gstin, validate_hsn, generate_gstr1_json

def test_gstin_validation():
    assert validate_gstin("32AABCR1234F1Z5") is True
    assert validate_gstin("INVALIDGSTIN") is False
    assert validate_gstin("") is False

def test_hsn_validation():
    assert validate_hsn("0910") is True
    assert validate_hsn("123") is True
    assert validate_hsn("ABC") is False

def test_gstr1_builder():
    sales = [{
        "id": "S101",
        "customer_name": "Ramesh Kollam",
        "customer_gstin": "32AABCR1234F1Z5",
        "commodity": "Turmeric",
        "total_amount": 5800.0
    }]
    gstr1 = generate_gstr1_json(sales)
    assert gstr1["total_invoice_count"] == 1
    assert gstr1["total_taxable_value"] == 5800.0
    assert gstr1["status"] == "Export Ready, Not Filed"
