import os
from urllib.parse import parse_qs, urlsplit
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import ensure_private_dir, set_private_file_mode, settings


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs (Neon, Supabase, RDS, Heroku-style postgres://) and SQLite URLs."""
    cleaned = (url or "").strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg2://" + cleaned[len("postgres://"):]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg2://" + cleaned[len("postgresql://"):]
    return cleaned


def is_sqlite_url(url: str) -> bool:
    return (url or "").strip().lower().startswith("sqlite")


def build_engine(db_url: str, *, connect_timeout: int = 10, pool_size: int = 10) -> Engine:
    """Create a SQLAlchemy engine tuned for local SQLite (WAL + 0600 perms) or TLS PostgreSQL."""
    normalized = normalize_database_url(db_url)

    if is_sqlite_url(normalized):
        file_path = None
        if normalized.startswith("sqlite:///") and normalized != "sqlite:///:memory:":
            file_path = normalized[len("sqlite:///"):]
            parent = os.path.dirname(os.path.abspath(file_path))
            if parent:
                ensure_private_dir(parent)

        eng = create_engine(
            normalized,
            connect_args={"check_same_thread": False, "timeout": 30},
            pool_pre_ping=True,
        )

        @event.listens_for(eng, "connect")
        def _set_sqlite_pragmas(dbapi_conn, _connection_record):
            cursor = dbapi_conn.cursor()
            try:
                cursor.execute("PRAGMA journal_mode=WAL;")
                cursor.execute("PRAGMA synchronous=NORMAL;")
                cursor.execute("PRAGMA foreign_keys=ON;")
                cursor.execute("PRAGMA busy_timeout=30000;")
            finally:
                cursor.close()
            if file_path:
                set_private_file_mode(file_path)

        return eng

    parsed = urlsplit(normalized)
    host = (parsed.hostname or "").lower()
    qs = parse_qs(parsed.query)
    connect_args: dict = {"connect_timeout": connect_timeout}
    # Default remote PostgreSQL connections to TLS when sslmode is not explicitly specified
    if "sslmode" not in qs and host not in ("localhost", "127.0.0.1", "::1", "db", ""):
        connect_args["sslmode"] = "require" if settings.ENVIRONMENT == "production" else "prefer"

    return create_engine(
        normalized,
        pool_size=pool_size,
        max_overflow=max(5, pool_size),
        pool_pre_ping=True,
        connect_args=connect_args,
    )


engine = build_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
