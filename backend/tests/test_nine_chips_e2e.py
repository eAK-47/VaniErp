import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend.db import init_db

client = TestClient(app)

@pytest.fixture(autouse=True)
def setup_db():
    init_db()

def test_chip_1_intake_batch():
    # ⚡ 100kg Manjal 50k
    transcript = "Innu 100 kilo manjal 50,000 roopakku vaangi; 60 kilo Grade A, 35 kilo Grade B aakki, 5 kilo waste; labour 2,000."
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "INTAKE_BATCH"

    # Commit batch
    slots = data["slots"]
    commit_res = client.post("/api/batches", json={
        "commodity": slots.get("commodity", "Turmeric"),
        "raw_qty": slots["raw_qty"],
        "raw_cost": slots["raw_cost"],
        "labour_cost": slots["labour"],
        "transport_cost": 500.0,
        "wastage_qty": slots["wastage"],
        "grade_a": slots["grade_a"],
        "grade_b": slots["grade_b"]
    })
    assert commit_res.status_code == 200
    c_data = commit_res.json()
    assert c_data["calculation"]["avg_landed_cost"] == 552.63

def test_chip_2_sales_high_risk_block():
    # ⚡ Ramesh 5 Box Sale (Ramesh Kollam is HIGH_RISK)
    transcript = "Ramesh-inu 5 box Grade B credit-il koduthu"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "SALE"

    # Attempt commit without override should trigger HIGH_RISK Credit Block
    sale_res = client.post("/api/sales", json={
        "customer_id": 1, # Ramesh Kollam
        "batch_id": "B103",
        "grade": "Grade B",
        "qty": 50.0,
        "unit_price": 580.0,
        "cash_received": 0.0
    })
    assert sale_res.status_code == 400
    assert "High Risk Credit Block" in sale_res.json()["detail"]

def test_chip_3_simulate_deal():
    # ⚡ Simulate ₹510 Deal (Read-only)
    transcript = "20 kilo Grade B ₹510-nu koduthaal profit ethra?"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "WHAT_IF"

    slots = data["slots"]
    sim_res = client.post("/api/simulate", json={
        "grade": slots["grade"],
        "qty": slots["qty"],
        "offer_price": slots["offer_price"],
        "avg_landed_cost": 547.37
    })
    assert sim_res.status_code == 200
    s_data = sim_res.json()
    assert s_data["is_loss"] is True
    assert s_data["profit_per_kg"] == -37.37

def test_chip_4_whatsapp_reminder():
    # ⚡ Ramesh Reminder
    transcript = "Ramesh Kollam-inu payment reminder ayakku"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "WHATSAPP_REMINDER"

def test_chip_5_waste_spike_sentinel():
    # ⚡ Waste Spike Test (>7% wastage)
    transcript = "Malabar Agro-il ninnu 100 kilo manjal 48,000 roopakku vaangi; 55 kilo Grade A, 35 kilo Grade B aakki, 10 kilo waste; labour 2,000."
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "INTAKE_BATCH"

    slots = data["slots"]
    commit_res = client.post("/api/batches", json={
        "commodity": "Turmeric",
        "raw_qty": slots["raw_qty"],
        "raw_cost": slots["raw_cost"],
        "labour_cost": slots["labour"],
        "transport_cost": 500.0,
        "wastage_qty": slots["wastage"],
        "grade_a": slots["grade_a"],
        "grade_b": slots["grade_b"],
        "supplier_name": "Malabar Agro Traders"
    })
    assert commit_res.status_code == 200
    assert commit_res.json()["calculation"]["is_wastage_spike"] is True

def test_chip_6_safe_sale():
    # ⚡ Kayamkulam Safe Sale (Ramesh Kayamkulam is SAFE)
    transcript = "Ramesh Kayamkulam-inu 10 kilo Grade B ₹600-nu cash-il koduthu"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "SALE"

    sale_res = client.post("/api/sales", json={
        "customer_id": 2, # Ramesh Kayamkulam
        "batch_id": "B103",
        "grade": "Grade B",
        "qty": 10.0,
        "unit_price": 600.0,
        "cash_received": 6000.0
    })
    assert sale_res.status_code == 200
    assert sale_res.json()["status"] == "success"

def test_chip_7_supplier_yield():
    # ⚡ Supplier Yield
    transcript = "Which supplier gives the best Grade-A recovery?"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    assert res.json()["intent"] == "SUPPLIER_YIELD"

def test_chip_8_minor_expense():
    # ⚡ Minor Expense
    transcript = "Latest batch-inu loading and transport charge ₹1,500 cash-il koduthu"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    assert res.json()["intent"] == "EXPENSE"

def test_chip_9_price_simulation():
    # ⚡ Price Simulation
    transcript = "Grade A ₹20 koottiyal, Grade B ₹10 kurachaal total profit ethra?"
    res = client.post("/api/parse-voice", json={"transcript": transcript})
    assert res.status_code == 200
    data = res.json()
    assert data["intent"] == "WHAT_IF"
    assert data["slots"]["grade_a_shift"] == 20.0
