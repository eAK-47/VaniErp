import pytest
from backend.parser import parse_with_deterministic_rules

def test_deterministic_parser_intake():
    text = "Innu 100 kilo manjal 50000 roopakku vaangi; 60 kilo Grade A, 35 kilo Grade B, 5 kilo waste; labour 2000"
    res = parse_with_deterministic_rules(text)
    assert res["intent"] == "INTAKE_BATCH"
    assert res["slots"]["raw_qty"] == 100.0
    assert res["slots"]["raw_cost"] == 50000.0

def test_deterministic_parser_sale():
    text = "Ramesh-inu 5 box Grade B koduthu"
    res = parse_with_deterministic_rules(text)
    assert res["intent"] == "SALE"
    assert res["slots"]["grade"] == "Grade B"

def test_deterministic_parser_simulation():
    text = "20 kilo Grade B ₹510-nu koduthaal profit ethra?"
    res = parse_with_deterministic_rules(text)
    assert res["intent"] == "WHAT_IF"
    assert res["slots"]["offer_price"] == 510.0
