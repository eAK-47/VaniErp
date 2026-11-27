import pytest
from backend.costing_engine import calculate_reverse_bominflow, simulate_profit

def test_reverse_bom_calculation():
    raw_cost = 50000.0
    labour_cost = 1500.0
    transport_cost = 500.0
    raw_qty = 100.0
    wastage_qty = 5.0
    grades = {"Grade A": 60.0, "Grade B": 35.0}

    result = calculate_reverse_bominflow(raw_cost, labour_cost, transport_cost, raw_qty, wastage_qty, grades)

    assert result["total_landed_cost"] == 52000.0
    assert result["sellable_qty"] == 95.0
    assert result["avg_landed_cost"] == 547.37
    assert result["grades"]["Grade A"]["qty"] == 60.0
    assert result["grades"]["Grade B"]["qty"] == 35.0

def test_simulate_profit_loss():
    # Below break-even (landed cost 547.37, offer 510)
    res_loss = simulate_profit("Grade B", 20.0, 510.0, 547.37)
    assert res_loss["is_loss"] is True
    assert res_loss["profit_per_kg"] == -37.37

    # Above break-even (offer 580)
    res_profit = simulate_profit("Grade B", 10.0, 580.0, 547.37)
    assert res_profit["is_loss"] is False
    assert res_profit["profit_per_kg"] == 32.63
