from decimal import Decimal, ROUND_HALF_UP

def calculate_reverse_bominflow(raw_cost: float, labour_cost: float, transport_cost: float, raw_qty: float, wastage_qty: float, grade_breakdown: dict):
    """
    Decimal-safe Reverse BOM calculation.
    raw_cost + labour + transport = total landed cost.
    sellable_qty = raw_qty - wastage_qty.
    avg_landed_cost_per_kg = total_landed_cost / sellable_qty.
    grade_breakdown: dict of grade_name -> qty (e.g. {"Grade A": 60, "Grade B": 35})
    Allocates costs proportionally by quantity (or value).
    """
    c_raw = Decimal(str(raw_cost))
    c_labour = Decimal(str(labour_cost))
    c_transport = Decimal(str(transport_cost))
    q_raw = Decimal(str(raw_qty))
    q_waste = Decimal(str(wastage_qty))

    total_cost = c_raw + c_labour + c_transport
    sellable_qty = q_raw - q_waste

    if sellable_qty <= 0:
        raise ValueError("Sellable quantity must be greater than zero.")

    avg_landed_cost = (total_cost / sellable_qty).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    total_graded_qty = sum(Decimal(str(q)) for q in grade_breakdown.values())
    if abs(total_graded_qty - sellable_qty) > Decimal("0.001"):
        raise ValueError(f"Graded quantities sum ({total_graded_qty}) must equal sellable quantity ({sellable_qty}).")

    allocated_outputs = {}
    for grade, qty_val in grade_breakdown.items():
        q_grade = Decimal(str(qty_val))
        # Proportionate allocation of total cost
        grade_cost = (total_cost * (q_grade / sellable_qty)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        allocated_outputs[grade] = {
            "qty": float(q_grade),
            "allocated_cost": float(grade_cost),
            "unit_landed_cost": float((grade_cost / q_grade).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)) if q_grade > 0 else 0.0
        }

    return {
        "total_landed_cost": float(total_cost),
        "sellable_qty": float(sellable_qty),
        "avg_landed_cost": float(avg_landed_cost),
        "grades": allocated_outputs
    }

def simulate_profit(grade: str, qty: float, offer_price: float, avg_landed_cost: float):
    """
    Simulates profit/loss for a live offer compared to landed cost.
    """
    q = Decimal(str(qty))
    p_offer = Decimal(str(offer_price))
    c_landed = Decimal(str(avg_landed_cost))

    total_revenue = q * p_offer
    total_cost = q * c_landed
    profit = total_revenue - total_cost
    profit_per_kg = p_offer - c_landed

    is_loss = profit < 0
    margin_pct = (profit / total_revenue * Decimal("100")) if total_revenue > 0 else Decimal("0")

    return {
        "grade": grade,
        "qty": float(q),
        "offer_price": float(p_offer),
        "avg_landed_cost": float(c_landed),
        "total_revenue": float(total_revenue.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        "total_profit": float(profit.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        "profit_per_kg": float(profit_per_kg.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        "margin_pct": float(margin_pct.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)),
        "is_loss": bool(is_loss)
    }
