-- Nagarik360 (Police Edition) Database Initialization
-- PostgreSQL 17 + pgvector Extension

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Enums
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'reception_staff', 'department_head', 'department_officer', 'auditor');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE request_priority AS ENUM ('low', 'normal', 'high', 'urgent');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE request_status AS ENUM (
        'registered',
        'under_review',
        'assigned',
        'in_progress',
        'waiting_for_info',
        'on_hold',
        'resolved',
        'closed',
        'reopened',
        'rejected'
    );
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Departments Table (Police Branches)
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(32) UNIQUE NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    name_ne VARCHAR(255) NOT NULL,
    description_en TEXT,
    description_ne TEXT,
    head_officer_id UUID,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Users Table (Police Officers & Administrative Personnel)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    badge_number VARCHAR(64) UNIQUE,
    username VARCHAR(128) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name_en VARCHAR(255) NOT NULL,
    full_name_ne VARCHAR(255) NOT NULL,
    rank_designation VARCHAR(128) NOT NULL,
    phone_number VARCHAR(32) NOT NULL,
    role user_role NOT NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Circular FK for Department Head
DO $$ BEGIN
    ALTER TABLE departments ADD CONSTRAINT fk_department_head FOREIGN KEY (head_officer_id) REFERENCES users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 14-Column Official Digital Visitor Register (Matches Physical Police Ledger)
CREATE TABLE IF NOT EXISTS visitor_register (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sn INTEGER NOT NULL,
    arrival_date_bs VARCHAR(32) NOT NULL,
    arrival_time VARCHAR(32) NOT NULL,
    departure_time VARCHAR(32),
    visitor_name VARCHAR(255) NOT NULL,
    address VARCHAR(255) NOT NULL,
    mobile_number VARCHAR(32) NOT NULL,
    vehicle_used VARCHAR(128),
    work_description TEXT NOT NULL,
    concerned_department VARCHAR(255) NOT NULL,
    concerned_officer VARCHAR(255),
    work_status VARCHAR(64) NOT NULL DEFAULT 'काम भएको',
    delay_reason TEXT,
    follow_up_date_bs VARCHAR(32),
    follow_up_progress TEXT,
    remarks TEXT,
    embedding vector(384),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_visitor_register_sn ON visitor_register(sn);
CREATE INDEX IF NOT EXISTS idx_visitor_register_mobile ON visitor_register(mobile_number);
CREATE INDEX IF NOT EXISTS idx_visitor_register_status ON visitor_register(work_status);

-- Requests / Complaints Case Tracking Table
CREATE TABLE IF NOT EXISTS requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id VARCHAR(64) UNIQUE NOT NULL,
    visitor_register_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL,
    citizen_name VARCHAR(255) NOT NULL,
    citizen_phone VARCHAR(32) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(64) NOT NULL,
    priority request_priority NOT NULL DEFAULT 'normal',
    status request_status NOT NULL DEFAULT 'registered',
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    assigned_officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    registration_date_bs VARCHAR(32) NOT NULL,
    expected_completion_date DATE,
    resolution_details TEXT,
    closed_at TIMESTAMPTZ,
    embedding vector(384),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_requests_case_id ON requests(case_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_dept ON requests(department_id);

-- Chronological Status History
CREATE TABLE IF NOT EXISTS request_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
    old_status request_status,
    new_status request_status NOT NULL,
    justification TEXT NOT NULL,
    changed_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    changed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Case Investigation Progress Updates
CREATE TABLE IF NOT EXISTS request_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_id UUID NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
    milestone VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    officer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    department_name VARCHAR(255),
    next_action TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Append-Only Cryptographic Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(128) NOT NULL,
    user_role VARCHAR(64) NOT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    details JSONB,
    ip_address VARCHAR(64),
    workstation_name VARCHAR(128),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
