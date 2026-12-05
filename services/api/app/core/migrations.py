from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def ensure_schema_migrations(engine: Engine) -> None:
    """Idempotently add governance, security, attachment, feedback, fiscal-year, and sync columns across SQLite and PostgreSQL."""
    dialect = engine.dialect.name
    if dialect == "sqlite":
        _ensure_sqlite_migrations(engine)
        return
    if dialect == "postgresql":
        _ensure_postgresql_migrations(engine)


def _ensure_sqlite_migrations(engine: Engine) -> None:
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    sqlite_columns = {
        "departments": [
            ("office_id", "CHAR(36)"),
            ("parent_department_id", "CHAR(36)"),
            ("hierarchy_level", "INTEGER NOT NULL DEFAULT 1"),
            ("display_order", "INTEGER NOT NULL DEFAULT 0"),
        ],
        "users": [
            ("office_id", "CHAR(36)"),
            ("permissions", "JSON DEFAULT '{}'"),
            ("must_change_password", "BOOLEAN NOT NULL DEFAULT 0"),
            ("token_version", "INTEGER NOT NULL DEFAULT 1"),
            ("failed_login_attempts", "INTEGER NOT NULL DEFAULT 0"),
            ("locked_until", "DATETIME"),
        ],
        "visitor_register": [
            ("fiscal_year_bs", "VARCHAR(16)"),
            ("registration_code", "VARCHAR(64)"),
            ("office_id", "CHAR(36)"),
            ("department_id", "CHAR(36)"),
            ("created_by_id", "CHAR(36)"),
            ("registered_date_ad", "DATE"),
            ("outcome_category", "VARCHAR(64) NOT NULL DEFAULT 'completed'"),
            ("ineligible_reason", "TEXT"),
            ("gate_action", "VARCHAR(64) NOT NULL DEFAULT 'none'"),
            ("workflow_type", "VARCHAR(64) NOT NULL DEFAULT 'general_service'"),
            ("expected_days", "INTEGER"),
            ("expected_completion_date_ad", "DATE"),
            ("actual_completion_date_ad", "DATE"),
            ("completed_at", "DATETIME"),
            ("delay_days", "INTEGER NOT NULL DEFAULT 0"),
            ("parent_visit_id", "CHAR(36)"),
            ("root_visit_id", "CHAR(36)"),
            ("visit_sequence", "INTEGER NOT NULL DEFAULT 1"),
            ("is_repeat_visit", "BOOLEAN NOT NULL DEFAULT 0"),
        ],
        "requests": [
            ("office_id", "CHAR(36)"),
        ],
        "audit_logs": [
            ("actor_id", "CHAR(36)"),
            ("actor_name", "VARCHAR(255) DEFAULT 'Police Operator'"),
            ("actor_role", "VARCHAR(64) DEFAULT 'super_admin'"),
            ("user_agent", "VARCHAR"),
            ("prev_hash", "VARCHAR(64)"),
            ("entry_hash", "VARCHAR(64)"),
            ("chain_seq", "INTEGER"),
            ("hmac_sig", "VARCHAR(64)"),
        ],
        "citizen_feedback": [
            ("validity_status", "VARCHAR(32) NOT NULL DEFAULT 'pending_review'"),
            ("validity_reason", "TEXT"),
            ("validated_by_id", "CHAR(36)"),
            ("validated_by_name", "VARCHAR(255)"),
            ("validated_at", "DATETIME"),
            ("work_status", "VARCHAR(32) NOT NULL DEFAULT 'not_started'"),
            ("work_progress_pct", "INTEGER NOT NULL DEFAULT 0"),
        ],
        "station_configs": [
            ("receipt_format", "VARCHAR(32) NOT NULL DEFAULT 'a5_official'"),
        ],
    }

    with engine.begin() as conn:
        for table_name, cols in sqlite_columns.items():
            if table_name not in existing_tables:
                continue
            existing_cols = {c["name"] for c in inspector.get_columns(table_name)}
            for col_name, col_def in cols:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def};"))


def _ensure_postgresql_migrations(engine: Engine) -> None:
    statements = [
        # Departments enhancements
        "ALTER TABLE departments ADD COLUMN IF NOT EXISTS office_id UUID REFERENCES offices(id) ON DELETE SET NULL;",
        "ALTER TABLE departments ADD COLUMN IF NOT EXISTS parent_department_id UUID REFERENCES departments(id) ON DELETE SET NULL;",
        "ALTER TABLE departments ADD COLUMN IF NOT EXISTS hierarchy_level INTEGER NOT NULL DEFAULT 1;",
        "ALTER TABLE departments ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0;",

        # Users enhancements
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS office_id UUID REFERENCES offices(id) ON DELETE SET NULL;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}'::jsonb;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;",

        # Visitor register enhancements
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS fiscal_year_bs VARCHAR(16);",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS registration_code VARCHAR(64);",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS office_id UUID REFERENCES offices(id) ON DELETE SET NULL;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES departments(id) ON DELETE SET NULL;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS created_by_id UUID REFERENCES users(id) ON DELETE SET NULL;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS registered_date_ad DATE;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS outcome_category VARCHAR(64) NOT NULL DEFAULT 'completed';",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS ineligible_reason TEXT;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS gate_action VARCHAR(64) NOT NULL DEFAULT 'none';",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS workflow_type VARCHAR(64) NOT NULL DEFAULT 'general_service';",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS expected_days INTEGER;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS expected_completion_date_ad DATE;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS actual_completion_date_ad DATE;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS delay_days INTEGER NOT NULL DEFAULT 0;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS parent_visit_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS root_visit_id UUID REFERENCES visitor_register(id) ON DELETE SET NULL;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS visit_sequence INTEGER NOT NULL DEFAULT 1;",
        "ALTER TABLE visitor_register ADD COLUMN IF NOT EXISTS is_repeat_visit BOOLEAN NOT NULL DEFAULT FALSE;",

        # Requests enhancements
        "ALTER TABLE requests ADD COLUMN IF NOT EXISTS office_id UUID REFERENCES offices(id) ON DELETE SET NULL;",

        # Audit log columns
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_id UUID;",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_name VARCHAR(255) DEFAULT 'Police Operator';",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS actor_role VARCHAR(64) DEFAULT 'super_admin';",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS user_agent VARCHAR;",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS prev_hash VARCHAR(64);",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entry_hash VARCHAR(64);",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS chain_seq INTEGER;",
        "ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS hmac_sig VARCHAR(64);",
        "ALTER TABLE audit_logs ALTER COLUMN entity_id TYPE VARCHAR(128);",
        "ALTER TABLE audit_logs ALTER COLUMN username DROP NOT NULL;",
        "ALTER TABLE audit_logs ALTER COLUMN user_role DROP NOT NULL;",

        # Citizen Feedback enhancements
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS validity_status VARCHAR(32) NOT NULL DEFAULT 'pending_review';",
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS validity_reason TEXT;",
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS validated_by_id UUID REFERENCES users(id) ON DELETE SET NULL;",
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS validated_by_name VARCHAR(255);",
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS validated_at TIMESTAMPTZ;",
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS work_status VARCHAR(32) NOT NULL DEFAULT 'not_started';",
        "ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS work_progress_pct INTEGER NOT NULL DEFAULT 0;",

        # Station Config enhancements
        "ALTER TABLE station_configs ADD COLUMN IF NOT EXISTS receipt_format VARCHAR(32) NOT NULL DEFAULT 'a5_official';",
    ]

    with engine.begin() as conn:
        for stmt in statements:
            conn.execute(text(stmt))
