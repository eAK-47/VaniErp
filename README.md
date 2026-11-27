# VaniERP — Malayalam Voice-First AI Business Co-Pilot for Indian Commodity Traders

## Track: Livelihoods & Small Business (Build for Bharat Round 2)

VaniERP is an offline-first, voice-first AI business co-pilot built for Indian commodity traders, agro-wholesalers, and processors. It replaces cumbersome paper notebooks and Tally with rapid Malayalam/Manglish voice dictation (powered by Wispr Flow / Web Speech API) and deterministic financial math.

---

## 🚀 Non-Negotiable Round 2 Constraints Met
1. **Single-Command Docker Boot:** `docker compose up --build` starts the entire app on port `3000` (`http://localhost:3000`) serving the React UI directly.
2. **Zero-Key Boot & No `.env` Required:** Boots and runs its core voice flow with zero API keys. Displays a `"Local Manglish Parser active"` banner when LLM keys are absent.
3. **Render/Cloud Ready:** FastAPI bound to `0.0.0.0:3000`, supporting cloud deployments.
4. **Original Modular Code:** Decimal-safe Reverse BOM costing, dual-mode parser, GSTR-1 export, SQLite persistence, and pytest suite.

---

## 🛠️ Quickstart (One Command)

```bash
# Clone and boot
docker compose up --build
```

Open your browser at **`http://localhost:3000`**.

---

## 📦 Project Structure
```text
vanierp/
├── backend/
│   ├── main.py              # FastAPI API routes + static SPA serving on :3000
│   ├── db.py                # SQLite schema, atomic transactions, seed data
│   ├── costing_engine.py    # Decimal-safe Reverse BOM, grade allocation, profit simulator
│   ├── parser.py            # Dual-mode LLM parser + zero-key deterministic Manglish fallback
│   ├── gst_export.py        # HSN/GSTIN validation + GSTR-1 JSON export builder
│   └── tests/               # pytest unit tests
├── frontend/                # React + Vite + Tailwind mobile-first UI
├── Dockerfile               # Stage 1: Node build -> Stage 2: Python FastAPI serving dist/
├── docker-compose.yml       # Single service, ports: 3000:3000, no env_file
├── .env.example             # Placeholder keys only
└── README.md
```
