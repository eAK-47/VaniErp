from decimal import Decimal, ROUND_HALF_UP

def calculate_reverse_bominflow(raw_cost: float, labour_cost: float, transport_cost: float, raw_qty: float, wastage_qty: float, grade_breakdown: dict, supplier_benchmark_pct: float = 4.5):
    """
    Decimal-safe Reverse BOM calculation with Autonomous Wastage Sentinel.
    Flags wastage spike if wastage_pct > 7.0% or exceeds supplier benchmark by > 2.0%.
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

    wastage_pct = float((q_waste / q_raw) * Decimal("100"))
    is_wastage_spike = wastage_pct > 7.0 or wastage_pct > (supplier_benchmark_pct + 2.0)

    avg_landed_cost = (total_cost / sellable_qty).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    total_graded_qty = sum(Decimal(str(q)) for q in grade_breakdown.values())
    if abs(total_graded_qty - sellable_qty) > Decimal("0.001"):
        raise ValueError(f"Graded quantities sum ({total_graded_qty}) must equal sellable quantity ({sellable_qty}).")

    allocated_outputs = {}
    for grade, qty_val in grade_breakdown.items():
        q_grade = Decimal(str(qty_val))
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
        "wastage_pct": round(wastage_pct, 2),
        "is_wastage_spike": bool(is_wastage_spike),
        "grades": allocated_outputs
    }

def simulate_profit(grade: str, qty: float, offer_price: float, avg_landed_cost: float):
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

def simulate_price_shift(grade_a_qty: float, grade_b_qty: float, grade_a_base: float, grade_b_base: float, grade_a_shift: float, grade_b_shift: float, landed_cost_a: float, landed_cost_b: float):
    """
    Simulates multi-grade price shift (e.g. Grade A +20, Grade B -10).
    """
    q_a = Decimal(str(grade_a_qty))
    q_b = Decimal(str(grade_b_qty))
    
    p_a_base = Decimal(str(grade_a_base))
    p_b_base = Decimal(str(grade_b_base))
    
    p_a_sim = p_a_base + Decimal(str(grade_a_shift))
    p_b_sim = p_b_base + Decimal(str(grade_b_shift))

    c_a = Decimal(str(landed_cost_a))
    c_b = Decimal(str(landed_cost_b))

    rev_base = (q_a * p_a_base) + (q_b * p_b_base)
    cost_base = (q_a * c_a) + (q_b * c_b)
    profit_base = rev_base - cost_base

    rev_sim = (q_a * p_a_sim) + (q_b * p_b_sim)
    profit_sim = rev_sim - cost_base

    net_delta = profit_sim - profit_base

    return {
        "baseline_revenue": float(rev_base.quantize(Decimal("0.01"))),
        "baseline_profit": float(profit_base.quantize(Decimal("0.01"))),
        "simulated_revenue": float(rev_sim.quantize(Decimal("0.01"))),
        "simulated_profit": float(profit_sim.quantize(Decimal("0.01"))),
        "net_profit_delta": float(net_delta.quantize(Decimal("0.01"))),
        "grade_a_new_price": float(p_a_sim),
        "grade_b_new_price": float(p_b_sim)
    }

def evaluate_credit_risk(customer_name: str, outstanding_due: float, credit_limit: float, repayment_velocity_days: float, proposed_credit_amount: float):
    total_projected_due = outstanding_due + proposed_credit_amount
    utilization_pct = (total_projected_due / credit_limit) * 100 if credit_limit > 0 else 100

    if utilization_pct > 90 or repayment_velocity_days > 20 or total_projected_due > credit_limit:
        tier = "HIGH_RISK"
        action = "BLOCK_OR_REQUIRE_CASH"
    elif utilization_pct > 60 or repayment_velocity_days > 14:
        tier = "WARNING"
        action = "REQUIRE_OWNER_APPROVAL"
    else:
        tier = "SAFE"
        action = "APPROVE"

    return {
        "customer_name": customer_name,
        "risk_tier": tier,
        "utilization_pct": round(utilization_pct, 1),
        "action": action
    }
