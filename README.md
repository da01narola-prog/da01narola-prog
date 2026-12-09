# Diamond Talent Intelligence — AI Recruitment System

An enterprise-grade AI recruitment platform built for the **Diamond & Jewellery Industry**, featuring automated **Official WhatsApp Business Cloud API** resume intake, multi-format document parsing (`PyMuPDF`, `python-docx`, OCR), explainable AI/deterministic candidate screening, configurable taxonomy, side-by-side candidate comparison, Job Description matching, and Excel reporting.

---

## Architecture & Local Development Tradeoff

- **Backend**: Python + Django 5 + Django REST Framework + SimpleJWT + OpenPyXL + PyMuPDF + python-docx + pytesseract + OpenAI SDK.
- **Database**: Configured for **PostgreSQL** in Docker/Production (`DATABASE_ENGINE=postgresql`), and **SQLite** by default (`DATABASE_ENGINE=sqlite`) for zero-configuration local Windows execution.
- **Frontend**:
  1. Complete **React 18 + TypeScript + Tailwind CSS + Recharts** application in [`frontend/`](frontend/).
  2. **Zero-Node Built-in Enterprise Web UI** served automatically by Django (`backend/templates/index.html`, `backend/static/`) when `frontend/dist/` is not compiled — so the full dashboard runs immediately on Windows even if Node.js is not installed. Once `npm run build` is executed in `frontend/`, Django automatically serves the compiled Vite React bundle.
- **AI Screening & WhatsApp**:
  - Uses **OpenAI API** (model configurable in Settings / `.env`) when `OPENAI_API_KEY` is provided, and falls back seamlessly to a context-aware deterministic Diamond & Jewellery screening engine when running offline or without an API key.
  - Uses **Official WhatsApp Business Cloud API** webhooks (`/api/whatsapp/webhook/`), plus a built-in **Mock Mode Simulator** (`/api/whatsapp/simulate/`) so you can test WhatsApp intake end-to-end without Meta credentials.

---

## Windows Quick Start (PowerShell)

1. Open PowerShell in `c:\Users\HP\Downloads\HR RESUME`:
   ```powershell
   .\setup.ps1
   .\start.ps1
   ```
2. Open your browser to: **http://127.0.0.1:8000**
3. Sign in with any of the seeded RBAC demo accounts:
   - **Admin**: `admin` / `Admin@12345`
   - **HR Manager**: `hr_manager` / `Manager@12345`
   - **Recruiter**: `recruiter` / `Recruiter@12345`
   - **Viewer (Read-only)**: `viewer` / `Viewer@12345`

---

## React + TypeScript Frontend Development (Optional if Node.js 18+ is installed)

```powershell
cd frontend
npm install
npm run dev       # Vite dev server on http://localhost:5173 (proxies /api to :8000)
npm run build     # Builds into frontend/dist/ which Django serves automatically
```

---

## Docker & PostgreSQL Production Deployment

```powershell
Copy-Item .env.example .env
docker compose up --build
```
- Backend API: `http://localhost:8000`
- React Frontend (Nginx): `http://localhost:5173`
- PostgreSQL 16: internal service `db:5432`

---

## Credentials Needed for Live External Integrations

Everything runs out of the box in **Local / Mock Mode**. To enable live external services, set these keys in `.env`:

1. **OpenAI API** (for LLM-based resume extraction):
   - `OPENAI_API_KEY`
   - `OPENAI_MODEL` (default: `gpt-4o-mini`)
2. **Official WhatsApp Business Cloud API (Meta)**:
   - `WHATSAPP_MOCK_MODE=False`
   - `WHATSAPP_ACCESS_TOKEN`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_BUSINESS_ACCOUNT_ID`
   - `WHATSAPP_VERIFY_TOKEN` (must match the Verify Token entered in Meta Developer Console)
   - `WHATSAPP_APP_SECRET` (for `X-Hub-Signature-256` webhook HMAC verification)
   - Webhook Callback URL: `https://<your-public-domain>/api/whatsapp/webhook/`
3. **Tesseract OCR (Optional for scanned image/PDF resumes)**:
   - Install Tesseract OCR on Windows and verify `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `.env`.
4. **PostgreSQL (Optional for local dev, automatic in Docker)**:
   - `DATABASE_ENGINE=postgresql`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`.

---

## Running Automated Tests

```powershell
.\.venv\Scripts\python.exe backend\manage.py test apps --verbosity=2
```
