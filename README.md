# Nagarik360 – Police Edition (Desktop Application)
### Secure Citizen Service, Visitor Management & AI-Powered Administrative Intelligence Platform

Nagarik360 is a native desktop application designed for the Nagarik Sahayak Department (*नागरिक सहायता कक्ष*) of a Police Department. It replaces the physical handwritten visitor register with a secure, centralized digital ledger that records visitors, manages citizen complaints, routes requests to police sections, tracks investigation milestones, and provides AI-powered precedent recommendations.

---

## 🌟 Key Capabilities

1. **Strict 14-Column Digital Ledger**: Directly digitizes the physical police visitor register with all 14 official columns:
   - `१. क्र.सं.` (S.N.)
   - `२. आएको मिति, समय` (Arrival Date BS, Arrival Time)
   - `३. गएको समय` (Departure Time / Checkout)
   - `४. सेवाग्राहीको नाम/थर` (Citizen Full Name)
   - `५. ठेगाना` (Citizen Address)
   - `६. मोबाइल नं.` (Contact Number)
   - `७. सवारी साधन` (Vehicle Used)
   - `८. काम (उद्देश्य/व्यहोरा)` (Work Purpose / Complaint Details)
   - `९. सम्बन्धित शाखा / अधिकारी` (Concerned Section / Officer)
   - `१०. काम भए/नभएको` (Work Status: काम भएको / काम नभएको / प्रक्रियामा)
   - `११. काम नहुनको कारण` (Reason for Delay / Pending)
   - `१२. पुनः आउने मिति` (Next Follow-up Date BS)
   - `१३. FOLLOW UP प्रगति / समाधान` (Follow-up Progress & Resolution)
   - `१४. कै.` (Official Remarks)

2. **Real-Time AI Precedent Intelligence**:
   - As an officer types the citizen's work description, the local AI engine queries 384-dimensional semantic vectors against historical ledger rows.
   - Recommends the appropriate police branch and officer with confidence scores.
   - Provides one-click auto-fill and surfaces similar historical precedents.
   - Natural language factual police analytics with zero hallucination.

3. **Pending Delays & Follow-up Tracking**:
   - Dedicated workflow tracking cases marked `काम नभएको` or `प्रक्रियामा` (e.g. S.N. 12 Sumitra Adhikari – missing Sarjamin Muchulka).
   - Allows officers to log follow-up progress, schedule next visits, and resolve cases.

4. **Accurate Bikram Sambat (BS) Calendar**:
   - Multi-year calendar calculation (BS 2078–2085) preventing month-end overflow and date calculation drift.

5. **Role-Based Access Control (RBAC)**:
   - Super Admin (प्रमुख प्रशासकीय अधिकृत)
   - Reception Staff (नागरिक सहायता कक्ष)
   - Department Head (शाखा प्रमुख)
   - Department Officer (अनुसन्धान अधिकृत)
   - Auditor (निरीक्षण तथा लेखापरीक्षक)

6. **Cryptographic Append-Only Audit Trail**:
   - Every register creation, status update, departure checkout, and login is immutably logged with workstation identity and actor credentials.

---

## 🏗️ Architecture & Technology Stack

- **Desktop Shell**: Tauri 2 (Rust native shell)
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Backend API**: Python 3.14, FastAPI, SQLAlchemy ORM, Pydantic v2
- **Database**: PostgreSQL 17 with `pgvector`
- **Security**: Argon2id password hashing, JWT shift session tokens

---

## 🚀 Quick Start Guide

### 1. Start the Database and Backend
```bash
# Start PostgreSQL with pgvector
docker-compose up -d db

# Activate Python Virtual Environment
source .venv/bin/activate

# Start FastAPI Backend Server (runs on port 8000)
cd services/api
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Run the Desktop Client (Development Mode)
```bash
cd apps/desktop

# Install Dependencies
npm install

# Run Desktop App in Tauri 2
npm run tauri dev
```

### 3. Build Desktop Application for Production
```bash
cd apps/desktop

# Build React Frontend
npm run build

# Build Native Desktop Application Bundle (Windows .exe / macOS .dmg)
npm run tauri build
```

---

## 🧪 Testing

Run backend automated unit and integration tests:
```bash
source .venv/bin/activate
export PYTHONPATH=services/api
pytest services/api/tests/test_api.py -v
```

---

## 🔒 Default Police Access Accounts

| Role | Username | Password | Full Name | Designation |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | `admin` | `Admin@123` | सन्तोष न्यौपाने | प्रमुख प्रशासकीय अधिकृत |
| **Reception Staff** | `reception` | `Reception@123` | सुनिता श्रेष्ठ | सहायक निरीक्षक / नागरिक सहायता |
| **Department Head** | `lekhadhikari` | `Officer@123` | राजेन्द्र शर्मा | लेखा अधिकृत |
| **Investigating Officer** | `dsp_ram` | `Officer@123` | राम प्रसाद पराजुली | प्रहरी नायव उपरीक्षक (प्र.ना.उ.) |
