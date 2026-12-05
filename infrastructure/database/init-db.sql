-- Nagarik360 (Police Edition) Database Initialization
-- PostgreSQL 17 + pgvector Extension

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Offices Table (3-Step Supervising Taluk Hierarchy)
CREATE TABLE IF NOT EXISTS offices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(64) UNIQUE NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    name_ne VARCHAR(255) NOT NULL,
    office_type VARCHAR(64) NOT NULL DEFAULT 'district',
    hierarchy_level INTEGER NOT NULL DEFAULT 2,
    parent_office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    district_name VARCHAR(128),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Departments Table (Dynamic Police Branches & Hierarchy)
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(32) UNIQUE NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    name_ne VARCHAR(255) NOT NULL,
    description_en TEXT,
    description_ne TEXT,
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    parent_department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    hierarchy_level INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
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
    role VARCHAR(64) NOT NULL DEFAULT 'department_officer',
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    permissions JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT TRUE,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    token_version INTEGER NOT NULL DEFAULT 1,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Circular FK for Department Head
DO $$ BEGIN
    ALTER TABLE departments ADD CONSTRAINT fk_department_head FOREIGN KEY (head_officer_id) REFERENCES users(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- 14-Column Official Digital Visitor Register + Extended Outcome/Follow-up Governance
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
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    created_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    registered_date_ad DATE,
    outcome_category VARCHAR(64) NOT NULL DEFAULT 'completed',
    ineligible_reason TEXT,
    gate_action VARCHAR(64) NOT NULL DEFAULT 'none',
    workflow_type VARCHAR(64) NOT NULL DEFAULT 'general_service',
    expected_days INTEGER,
    expected_completion_date_ad DATE,
    actual_completion_date_ad DATE,
    completed_at TIMESTAMPTZ,
    delay_days INTEGER NOT NULL DEFAULT 0,
    parent_visit_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL,
    root_visit_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL,
    visit_sequence INTEGER NOT NULL DEFAULT 1,
    is_repeat_visit BOOLEAN NOT NULL DEFAULT FALSE,
    embedding vector(384),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_visitor_register_sn ON visitor_register(sn);
CREATE INDEX IF NOT EXISTS idx_visitor_register_mobile ON visitor_register(mobile_number);
CREATE INDEX IF NOT EXISTS idx_visitor_register_status ON visitor_register(work_status);

-- Follow-up Stage History
CREATE TABLE IF NOT EXISTS visitor_followup_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    visitor_register_id UUID NOT NULL REFERENCES visitor_register(id) ON DELETE CASCADE,
    stage_name VARCHAR(128) NOT NULL,
    notes TEXT NOT NULL,
    outcome_status VARCHAR(64) NOT NULL,
    next_follow_up_date_bs VARCHAR(32),
    delay_days_snapshot INTEGER NOT NULL DEFAULT 0,
    logged_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    logged_by_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Authority-Approved Correction Requests
CREATE TABLE IF NOT EXISTS correction_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    visitor_register_id UUID NOT NULL REFERENCES visitor_register(id) ON DELETE CASCADE,
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    requested_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    requested_by_name VARCHAR(255) NOT NULL,
    requested_by_role VARCHAR(64) NOT NULL,
    old_values JSONB NOT NULL DEFAULT '{}'::jsonb,
    proposed_changes JSONB NOT NULL DEFAULT '{}'::jsonb,
    reason TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    approved_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_by_name VARCHAR(255),
    approved_by_designation VARCHAR(255),
    approval_remarks TEXT,
    approved_at TIMESTAMPTZ,
    applied_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    applied_by_name VARCHAR(255),
    applied_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Requests / Complaints Case Tracking Table
CREATE TABLE IF NOT EXISTS requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id VARCHAR(64) UNIQUE NOT NULL,
    visitor_register_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL,
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    citizen_name VARCHAR(255) NOT NULL,
    citizen_phone VARCHAR(32) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(64) NOT NULL,
    priority VARCHAR(32) NOT NULL DEFAULT 'normal',
    status VARCHAR(64) NOT NULL DEFAULT 'registered',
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
    old_status VARCHAR(64),
    new_status VARCHAR(64) NOT NULL,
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

-- Grievances (Gist + Written/Verbal Complaint Management)
CREATE TABLE IF NOT EXISTS grievances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    grievance_code VARCHAR(64) UNIQUE NOT NULL,
    visitor_register_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL,
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    concerned_department VARCHAR(255),
    citizen_name VARCHAR(255) NOT NULL,
    citizen_phone VARCHAR(32) NOT NULL,
    submission_mode VARCHAR(32) NOT NULL DEFAULT 'verbal',
    gist_category VARCHAR(128) NOT NULL,
    gist_summary VARCHAR(500) NOT NULL,
    full_narrative TEXT,
    status VARCHAR(64) NOT NULL DEFAULT 'open',
    office_justification TEXT,
    resolution_notes TEXT,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    recorded_by_name VARCHAR(255),
    reviewed_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by_name VARCHAR(255),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Document / File Attachments
CREATE TABLE IF NOT EXISTS attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(128) NOT NULL,
    visitor_register_id UUID REFERENCES visitor_register(id) ON DELETE CASCADE,
    grievance_id UUID REFERENCES grievances(id) ON DELETE CASCADE,
    request_id UUID REFERENCES requests(id) ON DELETE CASCADE,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    content_type VARCHAR(128) NOT NULL,
    file_size INTEGER NOT NULL,
    document_category VARCHAR(64) NOT NULL DEFAULT 'other',
    notes TEXT,
    uploaded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    uploaded_by_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Citizen Feedback & Satisfaction Log
CREATE TABLE IF NOT EXISTS citizen_feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feedback_code VARCHAR(64) UNIQUE NOT NULL,
    visitor_register_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL,
    office_id UUID REFERENCES offices(id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    concerned_department VARCHAR(255),
    citizen_name VARCHAR(255) NOT NULL,
    citizen_phone VARCHAR(32),
    rating INTEGER NOT NULL DEFAULT 4,
    satisfaction_level VARCHAR(32) NOT NULL DEFAULT 'satisfied',
    service_speed VARCHAR(32) NOT NULL DEFAULT 'normal',
    staff_behavior VARCHAR(32) NOT NULL DEFAULT 'polite',
    feedback_category VARCHAR(128) NOT NULL DEFAULT 'सेवा गुणस्तर',
    comments TEXT NOT NULL,
    ai_sentiment VARCHAR(32) NOT NULL DEFAULT 'positive',
    ai_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
    validity_status VARCHAR(32) NOT NULL DEFAULT 'pending_review',
    validity_reason TEXT,
    validated_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    validated_by_name VARCHAR(255),
    validated_at TIMESTAMPTZ,
    work_status VARCHAR(32) NOT NULL DEFAULT 'not_started',
    work_progress_pct INTEGER NOT NULL DEFAULT 0,
    action_taken TEXT,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    recorded_by_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Append-Only Cryptographic Audit Log
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    username VARCHAR(128),
    user_role VARCHAR(64),
    actor_id UUID,
    actor_name VARCHAR(255) DEFAULT 'Police Operator',
    actor_role VARCHAR(64) DEFAULT 'super_admin',
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(128) NOT NULL,
    details JSONB,
    ip_address VARCHAR(64),
    workstation_name VARCHAR(128),
    user_agent VARCHAR,
    prev_hash VARCHAR(64),
    entry_hash VARCHAR(64),
    chain_seq INTEGER,
    hmac_sig VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
