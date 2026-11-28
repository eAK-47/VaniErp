import sqlite3
import os
from pathlib import Path

def get_db_path():
    path_str = os.getenv("DATABASE_PATH", "./vanierp.db")
    path = Path(path_str)
    path.parent.mkdir(parents=True, exist_ok=True)
    return str(path)

def get_db_connection():
    db_path = get_db_path()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS batches (
            id TEXT PRIMARY KEY,
            commodity TEXT NOT NULL,
            raw_qty REAL NOT NULL,
            raw_cost REAL NOT NULL,
            labour_cost REAL NOT NULL,
            transport_cost REAL NOT NULL,
            wastage_qty REAL NOT NULL,
            sellable_qty REAL NOT NULL,
            avg_landed_cost REAL NOT NULL,
            supplier_name TEXT,
            wastage_spike_flag INTEGER DEFAULT 0,
            status TEXT DEFAULT 'COMMITTED',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS batch_outputs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            batch_id TEXT NOT NULL,
            grade TEXT NOT NULL,
            qty REAL NOT NULL,
            allocated_cost REAL NOT NULL,
            FOREIGN KEY(batch_id) REFERENCES batches(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            location TEXT NOT NULL,
            phone TEXT,
            outstanding_due REAL DEFAULT 0.0,
            credit_limit REAL DEFAULT 50000.0,
            repayment_velocity_days REAL DEFAULT 10.0,
            risk_tier TEXT DEFAULT 'SAFE',
            gstin TEXT
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS suppliers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT,
            rating TEXT,
            avg_benchmark_wastage_pct REAL DEFAULT 4.0
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS sales (
            id TEXT PRIMARY KEY,
            customer_id INTEGER NOT NULL,
            batch_id TEXT NOT NULL,
            grade TEXT NOT NULL,
            qty REAL NOT NULL,
            unit_price REAL NOT NULL,
            total_amount REAL NOT NULL,
            cash_received REAL NOT NULL,
            credit_amount REAL NOT NULL,
            status TEXT DEFAULT 'COMMITTED',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(customer_id) REFERENCES customers(id),
            FOREIGN KEY(batch_id) REFERENCES batches(id)
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            batch_id TEXT,
            category TEXT NOT NULL,
            amount REAL NOT NULL,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            transaction_id TEXT,
            original_transcript TEXT NOT NULL,
            intent TEXT NOT NULL,
            slots TEXT NOT NULL,
            confirmation_status TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()

    cursor.execute("SELECT COUNT(*) FROM suppliers")
    if cursor.fetchone()[0] == 0:
        seed_data(conn)

    conn.close()

def seed_data(conn):
    cursor = conn.cursor()

    cursor.execute("INSERT INTO suppliers (name, phone, rating, avg_benchmark_wastage_pct) VALUES (?, ?, ?, ?)", 
                   ("Hassan Spices", "+919847012345", "Top Grade-A Recovery", 4.2))
    cursor.execute("INSERT INTO suppliers (name, phone, rating, avg_benchmark_wastage_pct) VALUES (?, ?, ?, ?)", 
                   ("Malabar Agro Traders", "+919447198765", "Reliable Bulk", 5.0))

    cursor.execute("INSERT INTO customers (name, location, phone, outstanding_due, credit_limit, repayment_velocity_days, risk_tier, gstin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", 
                   ("Ramesh Kollam", "Kollam", "+919876543210", 18000.0, 20000.0, 22.5, "HIGH_RISK", "32AABCR1234F1Z5"))
    cursor.execute("INSERT INTO customers (name, location, phone, outstanding_due, credit_limit, repayment_velocity_days, risk_tier, gstin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", 
                   ("Ramesh Kayamkulam", "Kayamkulam", "+919847333444", 0.0, 25000.0, 8.0, "SAFE", "32AABCR5678F1Z9"))
    cursor.execute("INSERT INTO customers (name, location, phone, outstanding_due, credit_limit, repayment_velocity_days, risk_tier, gstin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", 
                   ("Suresh Traders Chennai", "Chennai", "+919747111222", 12000.0, 50000.0, 15.0, "WARNING", "33AABCS9012H1Z8"))

    cursor.execute("""
        INSERT INTO batches (id, commodity, raw_qty, raw_cost, labour_cost, transport_cost, wastage_qty, sellable_qty, avg_landed_cost, supplier_name, wastage_spike_flag)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, ("B103", "Turmeric (Manjal)", 130.0, 50000.0, 1500.0, 500.0, 10.0, 120.0, 547.37, "Hassan Spices", 0))

    cursor.execute("INSERT INTO batch_outputs (batch_id, grade, qty, allocated_cost) VALUES (?, ?, ?, ?)", ("B103", "Grade A", 60.0, 32842.21))
    cursor.execute("INSERT INTO batch_outputs (batch_id, grade, qty, allocated_cost) VALUES (?, ?, ?, ?)", ("B103", "Grade B", 60.0, 19157.79))

    cursor.execute("""
        INSERT INTO sales (id, customer_id, batch_id, grade, qty, unit_price, total_amount, cash_received, credit_amount, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, ("S101", 1, "B103", "Grade B", 10.0, 580.0, 5800.0, 0.0, 5800.0, "COMMITTED"))

    # Seed initial audit logs so audit trail is never empty on boot
    cursor.execute("""
        INSERT INTO audit_log (transaction_id, original_transcript, intent, slots, confirmation_status)
        VALUES (?, ?, ?, ?, ?)
    """, ("B103", "Innu 130 kilo manjal 50,000 roopakku vaangi", "INTAKE_BATCH", '{"raw_qty": 130, "raw_cost": 50000}', "COMMITTED"))
    cursor.execute("""
        INSERT INTO audit_log (transaction_id, original_transcript, intent, slots, confirmation_status)
        VALUES (?, ?, ?, ?, ?)
    """, ("S101", "Ramesh Kollam-inu 10 kilo Grade B koduthu", "SALE", '{"customer": "Ramesh Kollam", "qty": 10}', "COMMITTED"))

    conn.commit()

if __name__ == "__main__":
    init_db()
    print("Database initialized successfully.")
