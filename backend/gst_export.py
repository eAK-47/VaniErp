import re

def validate_gstin(gstin: gstin_str := "") -> bool:
    """
    Validates Indian GSTIN format: 2 digits state code, 10 chars PAN, 1 entity code, 1 Z, 1 checksum.
    Example: 32AABCR1234F1Z5
    """
    if not gstin:
        return False
    pattern = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"
    return bool(re.match(pattern, gstin))

def validate_hsn(hsn: str) -> bool:
    """
    Validates HSN code (2 to 8 digits).
    """
    if not hsn:
        return False
    return bool(re.match(r"^[0-9]{2,8}$", hsn))

def generate_gstr1_json(sales_records: list):
    """
    Generates GSTR-1 JSON export structure for B2B/B2C commodity sales.
    """
    b2c_invoices = []
    total_taxable_value = 0.0

    for idx, sale in enumerate(sales_records, start=1):
        taxable_val = sale.get("total_amount", 0.0)
        total_taxable_value += taxable_val

        b2c_invoices.append({
            "invoice_id": sale.get("id", f"INV-{idx:03d}"),
            "customer_name": sale.get("customer_name", "Cash Customer"),
            "customer_gstin": sale.get("customer_gstin", ""),
            "hsn_code": "0910" if "Turmeric" in sale.get("commodity", "Spices") else "0900",
            "taxable_value": taxable_val,
            "gst_rate": 5.0,
            "cess_amount": 0.0,
            "place_of_supply": "32-Kerala"
        })

    return {
        "gstin_filer": "32AABCD1234E1Z8",
        "return_period": "112026",
        "status": "Export Ready, Not Filed",
        "total_invoice_count": len(b2c_invoices),
        "total_taxable_value": round(total_taxable_value, 2),
        "b2c_invoices": b2c_invoices
    }
