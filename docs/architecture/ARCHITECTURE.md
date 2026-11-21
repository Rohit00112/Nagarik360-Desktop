# Nagarik360 (Police Edition) – Architecture Guide

## 1. System Overview

Nagarik360 is a secure desktop application built for police department citizen assistance desks (*नागरिक सहायता कक्ष*). It replaces traditional handwritten paper visitor registers with an official 14-column digital ledger, complete with case tracking, delay monitoring, and AI semantic intelligence.

```
+-------------------------------------------------------------+
|               Nagarik360 Desktop Client                     |
|  +-------------------------------------------------------+  |
|  | React 18 + TypeScript + Vite + Tailwind UI            |  |
|  | - Window Header (BS Calendar, Role Switcher)          |  |
|  | - 14-Column Official Digital Register Ledger          |  |
|  | - Real-Time AI Semantic Case Intelligence Panel       |  |
|  | - Pending Delays & Follow-up Tracker                  |  |
|  | - Case Complaints & Milestone Pipeline                |  |
|  | - Department Roster & Cryptographic Audit Viewer      |  |
|  +-------------------------------------------------------+  |
|                             |                               |
|                  Tauri 2 (Rust Shell)                       |
|   Window Controls, Native OS Integration, Local IPC         |
+-------------------------------------------------------------+
                              |
                     Authenticated REST
                              |
+-------------------------------------------------------------+
|               Police Central Backend (FastAPI)              |
|  +-------------------------------------------------------+  |
|  | API Routers:                                          |  |
|  | - /auth (Argon2id, JWT Token issuance)                |  |
|  | - /visitors (14-Col Ledger CRUD, S.N. generator)      |  |
|  | - /ai (384-dim semantic similarity search, Q&A)       |  |
|  | - /requests (Case tracking, status history)           |  |
|  | - /departments & /officers (Police Section Rosters)   |  |
|  | - /audit (Immutable Cryptographic Audit Logging)      |  |
|  +-------------------------------------------------------+  |
+-------------------------------------------------------------+
                              |
                    SQLAlchemy ORM + pgvector
                              |
+-------------------------------------------------------------+
|              PostgreSQL 17 + pgvector Database              |
|  - visitor_register (14 columns matching handwritten ledger)|
|  - requests, request_status_history, request_updates        |
|  - departments, users, audit_logs                           |
+-------------------------------------------------------------+
```

## 2. Technology Stack

- **Desktop Framework**: Tauri 2 (Rust shell)
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Backend API**: Python 3, FastAPI, SQLAlchemy ORM, Pydantic v2
- **Database**: PostgreSQL 17 with `pgvector` extension
- **AI Semantic Engine**: 384-dimensional multilingual embeddings, cosine similarity ranking
- **Authentication**: Argon2id password hashing, JWT shift session tokens

## 3. Strict 14-Column Ledger Mapping

The digital register directly mirrors the 14 columns of the physical police register:
1. `१. क्र.सं.` (Auto-incrementing S.N.)
2. `२. आएको मिति, समय` (Arrival Date BS, Arrival Time)
3. `३. गएको समय` (Departure Checkout Time)
4. `४. सेवाग्राहीको नाम/थर` (Citizen Full Name)
5. `५. ठेगाना` (Citizen Address)
6. `६. मोबाइल नं.` (Mobile Number)
7. `७. सवारी साधन` (Vehicle Used)
8. `८. काम (उद्देश्य/व्यहोरा)` (Work Purpose / Citizen Statement)
9. `९. सम्बन्धित शाखा / अधिकारी` (Concerned Section / Assigned Officer)
10. `१०. काम भए/नभएको` (Work Status: काम भएको / काम नभएको / प्रक्रियामा)
11. `११. काम नहुनको कारण` (Delay / Non-completion Reason)
12. `१२. पुनः आउने मिति` (Next Visit Date BS)
13. `१३. FOLLOW UP प्रगति / समाधान` (Follow-up Progress & Resolution)
14. `१४. कै.` (Remarks / Remarks)
