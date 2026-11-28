from fastapi import FastAPI, HTTPException, Request, Body
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import os
import json
import time

from backend.db import init_db, get_db_connection, seed_data
from backend.costing_engine import calculate_reverse_bominflow, simulate_profit, evaluate_credit_risk, simulate_price_shift
from backend.parser import parse_voice_transcript
from backend.gst_export import generate_gstr1_json, validate_gstin, inspect_gstr1_anomalies

app = FastAPI(title="VaniERP", description="Malayalam Voice-First AI Business Co-Pilot for Indian Commodity Traders")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()

@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "VaniERP backend active (with Sentinel, Risk Matrix & Anomaly Inspector)"}

@app.post("/api/demo/reset")
def demo_reset():
    """
    Resets SQLite database to clean initial seed state for demo recordings and evaluator testing.
    """
    db_path = os.getenv("DATABASE_PATH", "./vanierp.db")
    if os.path.exists(db_path):
        try:
            os.remove(db_path)
        except Exception:
            pass
    init_db()
    return {"status": "success", "message": "Demo data reset successfully. 2 GST anomalies & initial batch/customers seeded."}

@app.post("/api/parse-voice")
def parse_voice(payload: dict = Body(...)):
    transcript = payload.get("transcript", "")
    if not transcript:
        raise HTTPException(status_code=400, detail="Transcript is required.")
    
    parsed = parse_voice_transcript(transcript)
    return parsed

@app.get("/api/batches")
def get_batches():
    conn = get_db_connection()
    batches = [dict(row) for row in conn.execute("SELECT * FROM batches ORDER BY created_at DESC").fetchall()]
    for b in batches:
        outputs = [dict(row) for row in conn.execute("SELECT * FROM batch_outputs WHERE batch_id = ?", (b["id"],)).fetchall()]
        b["outputs"] = outputs
    conn.close()
    return {"batches": batches}

@app.post("/api/batches")
def create_batch(payload: dict = Body(...)):
    try:
        raw_cost = float(payload["raw_cost"])
        labour = float(payload.get("labour_cost", 2000.0))
        transport = float(payload.get("transport_cost", 0.0))
        raw_qty = float(payload["raw_qty"])
        wastage = float(payload["wastage_qty"])
        grade_a = float(payload["grade_a"])
        grade_b = float(payload["grade_b"])
        commodity = payload.get("commodity", "Turmeric")
        supplier = payload.get("supplier_name", "Hassan Spices")

        grades = {"Grade A": grade_a, "Grade B": grade_b}
        calc = calculate_reverse_bominflow(raw_cost, labour, transport, raw_qty, wastage, grades)

        conn = get_db_connection()
        cursor = conn.cursor()
        
        b_id = f"B{int(time.time() * 1000) % 100000}"

        cursor.execute("""
            INSERT INTO batches (id, commodity, raw_qty, raw_cost, labour_cost, transport_cost, wastage_qty, sellable_qty, avg_landed_cost, supplier_name, wastage_spike_flag, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (b_id, commodity, raw_qty, raw_cost, labour, transport, wastage, calc["sellable_qty"], calc["avg_landed_cost"], supplier, 1 if calc["is_wastage_spike"] else 0, "COMMITTED"))

        for grade, g_data in calc["grades"].items():
            cursor.execute("""
                INSERT INTO batch_outputs (batch_id, grade, qty, allocated_cost)
                VALUES (?, ?, ?, ?)
            """, (b_id, grade, g_data["qty"], g_data["allocated_cost"]))

        # Insert audit log
        cursor.execute("""
            INSERT INTO audit_log (transaction_id, original_transcript, intent, slots, confirmation_status)
            VALUES (?, ?, ?, ?, ?)
        """, (b_id, f"Intake {raw_qty}kg {commodity} from {supplier}", "INTAKE_BATCH", json.dumps(payload), "COMMITTED"))

        conn.commit()
        conn.close()

        return {"status": "success", "batch_id": b_id, "calculation": calc}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/expenses")
def create_expense(payload: dict = Body(...)):
    try:
        amount = float(payload["amount"])
        category = payload.get("category", "Loading and Transport")
        conn = get_db_connection()
        cursor = conn.cursor()

        latest_batch = cursor.execute("SELECT * FROM batches ORDER BY created_at DESC LIMIT 1").fetchone()
        batch_id = latest_batch["id"] if latest_batch else "B103"

        cursor.execute("INSERT INTO expenses (batch_id, category, amount, notes) VALUES (?, ?, ?, ?)",
                       (batch_id, category, amount, "Minor cash overhead allocated"))

        if latest_batch:
            new_total_cost = (latest_batch["avg_landed_cost"] * latest_batch["sellable_qty"]) + amount
            new_avg_cost = round(new_total_cost / latest_batch["sellable_qty"], 2)
            cursor.execute("UPDATE batches SET avg_landed_cost = ? WHERE id = ?", (new_avg_cost, batch_id))

        cursor.execute("""
            INSERT INTO audit_log (transaction_id, original_transcript, intent, slots, confirmation_status)
            VALUES (?, ?, ?, ?, ?)
        """, (batch_id, f"Expense ₹{amount} for {category}", "EXPENSE", json.dumps(payload), "COMMITTED"))

        conn.commit()
        conn.close()
        return {"status": "success", "batch_id": batch_id, "amount": amount}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/customers")
def get_customers():
    conn = get_db_connection()
    customers = [dict(row) for row in conn.execute("SELECT * FROM customers").fetchall()]
    conn.close()
    return {"customers": customers}

@app.get("/api/sales")
def get_sales():
    conn = get_db_connection()
    sales = [dict(row) for row in conn.execute("""
        SELECT s.*, c.name as customer_name, c.location as customer_location 
        FROM sales s JOIN customers c ON s.customer_id = c.id 
        ORDER BY s.created_at DESC
    """).fetchall()]
    conn.close()
    return {"sales": sales}

@app.post("/api/sales")
def create_sale(payload: dict = Body(...)):
    try:
        customer_id = int(payload["customer_id"])
        batch_id = payload.get("batch_id", "B103")
        grade = payload.get("grade", "Grade B")
        qty = float(payload["qty"])
        unit_price = float(payload["unit_price"])
        cash_received = float(payload.get("cash_received", 0.0))
        
        total_amount = qty * unit_price
        credit_amount = max(0.0, total_amount - cash_received)

        conn = get_db_connection()
        cursor = conn.cursor()

        cust_row = cursor.execute("SELECT * FROM customers WHERE id = ?", (customer_id,)).fetchone()
        if cust_row:
            risk_eval = evaluate_credit_risk(cust_row["name"], cust_row["outstanding_due"], cust_row["credit_limit"], cust_row["repayment_velocity_days"], credit_amount)
            if risk_eval["risk_tier"] == "HIGH_RISK" and credit_amount > 0 and not payload.get("force_override", False):
                conn.close()
                raise HTTPException(status_code=400, detail=f"High Risk Credit Block: {cust_row['name']} has exceeded credit risk threshold ({risk_eval['utilization_pct']}% utilization). Cash payment required or risk override.")

        sale_id = f"S{int(time.time() * 1000) % 100000}"

        cursor.execute("""
            INSERT INTO sales (id, customer_id, batch_id, grade, qty, unit_price, total_amount, cash_received, credit_amount, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (sale_id, customer_id, batch_id, grade, qty, unit_price, total_amount, cash_received, credit_amount, "COMMITTED"))

        if credit_amount > 0:
            cursor.execute("UPDATE customers SET outstanding_due = outstanding_due + ? WHERE id = ?", (credit_amount, customer_id))

        cursor.execute("""
            INSERT INTO audit_log (transaction_id, original_transcript, intent, slots, confirmation_status)
            VALUES (?, ?, ?, ?, ?)
        """, (sale_id, f"Sale {qty}kg {grade} to {cust_row['name'] if cust_row else 'Customer'}", "SALE", json.dumps(payload), "COMMITTED"))

        conn.commit()
        conn.close()

        return {"status": "success", "sale_id": sale_id, "total_amount": total_amount, "credit_amount": credit_amount}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/api/simulate")
def simulate(payload: dict = Body(...)):
    try:
        query_type = payload.get("query_type", "single")
        if query_type == "price_shift":
            res = simulate_price_shift(
                grade_a_qty=float(payload.get("grade_a_qty", 60.0)),
                grade_b_qty=float(payload.get("grade_b_qty", 35.0)),
                grade_a_base=float(payload.get("grade_a_base", 640.0)),
                grade_b_base=float(payload.get("grade_b_base", 580.0)),
                grade_a_shift=float(payload.get("grade_a_shift", 20.0)),
                grade_b_shift=float(payload.get("grade_b_shift", -10.0)),
                landed_cost_a=float(payload.get("landed_cost_a", 547.37)),
                landed_cost_b=float(payload.get("landed_cost_b", 547.37))
            )
            return res

        grade = payload.get("grade", "Grade B")
        qty = float(payload.get("qty", 20.0))
        offer_price = float(payload.get("offer_price", 510.0))
        avg_landed_cost = float(payload.get("avg_landed_cost", 547.37))

        res = simulate_profit(grade, qty, offer_price, avg_landed_cost)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/api/wastage-analytics")
def wastage_analytics():
    conn = get_db_connection()
    batches = [dict(row) for row in conn.execute("SELECT * FROM batches").fetchall()]
    suppliers = [dict(row) for row in conn.execute("SELECT * FROM suppliers").fetchall()]
    conn.close()

    total_raw = sum(b["raw_qty"] for b in batches) if batches else 100.0
    total_waste = sum(b["wastage_qty"] for b in batches) if batches else 5.0
    overall_waste_pct = round((total_waste / total_raw) * 100, 2) if total_raw > 0 else 0.0
    estimated_cost_impact = round(total_waste * 547.37, 2)
    active_sentinel_alerts = sum(1 for b in batches if b["wastage_spike_flag"] == 1)

    return {
        "total_wastage_kg": total_waste,
        "overall_wastage_pct": overall_waste_pct,
        "estimated_shrinkage_cost": estimated_cost_impact,
        "active_sentinel_alerts": active_sentinel_alerts,
        "suppliers": suppliers
    }

@app.get("/api/gst-export")
def gst_export():
    conn = get_db_connection()
    sales = [dict(row) for row in conn.execute("""
        SELECT s.*, c.name as customer_name, c.gstin as customer_gstin 
        FROM sales s JOIN customers c ON s.customer_id = c.id
    """).fetchall()]
    conn.close()

    gstr1 = generate_gstr1_json(sales)
    return gstr1

@app.get("/api/audit-log")
def get_audit_log():
    conn = get_db_connection()
    logs = [dict(row) for row in conn.execute("SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 50").fetchall()]
    conn.close()
    return {"audit_log": logs}

# --- STATIC SPA SERVING ---
BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = Path("/app/static") if Path("/app/static").exists() else BASE_DIR / "frontend" / "dist"

if STATIC_DIR.exists():
    @app.get("/assets/{file_path:path}")
    def serve_assets(file_path: str):
        target = STATIC_DIR / "assets" / file_path
        if target.is_file():
            return FileResponse(target)
        raise HTTPException(status_code=404, detail="Asset not found")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        target = STATIC_DIR / full_path
        if target.is_file():
            return FileResponse(target)
        return FileResponse(STATIC_DIR / "index.html")
