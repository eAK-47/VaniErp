from fastapi import FastAPI, HTTPException, Request, Body
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import os
import json

from backend.db import init_db, get_db_connection
from backend.costing_engine import calculate_reverse_bominflow, simulate_profit, evaluate_credit_risk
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
        
        cursor.execute("SELECT COUNT(*) FROM batches")
        b_id = f"B10{cursor.fetchone()[0] + 1}"

        cursor.execute("""
            INSERT INTO batches (id, commodity, raw_qty, raw_cost, labour_cost, transport_cost, wastage_qty, sellable_qty, avg_landed_cost, supplier_name, wastage_spike_flag, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (b_id, commodity, raw_qty, raw_cost, labour, transport, wastage, calc["sellable_qty"], calc["avg_landed_cost"], supplier, 1 if calc["is_wastage_spike"] else 0, "COMMITTED"))

        for grade, g_data in calc["grades"].items():
            cursor.execute("""
                INSERT INTO batch_outputs (batch_id, grade, qty, allocated_cost)
                VALUES (?, ?, ?, ?)
            """, (b_id, grade, g_data["qty"], g_data["allocated_cost"]))

        conn.commit()
        conn.close()

        return {"status": "success", "batch_id": b_id, "calculation": calc}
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
            if risk_eval["risk_tier"] == "HIGH_RISK" and credit_amount > 0:
                conn.close()
                raise HTTPException(status_code=400, detail=f"High Risk Credit Block: {cust_row['name']} has exceeded credit risk threshold ({risk_eval['utilization_pct']}% utilization). Cash payment required.")

        cursor.execute("SELECT COUNT(*) FROM sales")
        sale_id = f"S10{cursor.fetchone()[0] + 1}"

        cursor.execute("""
            INSERT INTO sales (id, customer_id, batch_id, grade, qty, unit_price, total_amount, cash_received, credit_amount, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (sale_id, customer_id, batch_id, grade, qty, unit_price, total_amount, cash_received, credit_amount, "COMMITTED"))

        if credit_amount > 0:
            cursor.execute("UPDATE customers SET outstanding_due = outstanding_due + ? WHERE id = ?", (credit_amount, customer_id))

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
        grade = payload.get("grade", "Grade B")
        qty = float(payload.get("qty", 20.0))
        offer_price = float(payload.get("offer_price", 510.0))
        avg_landed_cost = float(payload.get("avg_landed_cost", 547.37))

        res = simulate_profit(grade, qty, offer_price, avg_landed_cost)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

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

@app.post("/api/payments")
def record_payment(payload: dict = Body(...)):
    try:
        customer_id = int(payload["customer_id"])
        amount = float(payload["amount"])
        mode = payload.get("mode", "Cash")
        notes = payload.get("notes", "Payment In against Udhaar")

        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO payments (customer_id, amount, mode, notes)
            VALUES (?, ?, ?, ?)
        """, (customer_id, amount, mode, notes))

        cursor.execute("""
            UPDATE customers SET outstanding_due = MAX(0.0, outstanding_due - ?) WHERE id = ?
        """, (amount, customer_id))

        cursor.execute("""
            INSERT INTO audit_log (transaction_id, original_transcript, intent, slots, confirmation_status)
            VALUES (?, ?, ?, ?, ?)
        """, (f"PAY-{customer_id}", f"Recorded {mode} payment of ₹{amount}", "PAYMENT_IN", json.dumps(payload), "COMMITTED"))

        conn.commit()
        conn.close()
        return {"status": "success", "message": f"Recorded ₹{amount} payment successfully."}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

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
