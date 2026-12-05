import base64
import gzip
import hashlib
import json
import logging
import os
import threading
import time
import uuid
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple, Type
from urllib.parse import parse_qs, urlsplit, urlunsplit

from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import inspect as sa_inspect, or_, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import ensure_private_dir, set_private_file_mode, settings
from app.core.database import Base, build_engine, engine as local_engine, is_sqlite_url, normalize_database_url
from app.core.migrations import ensure_schema_migrations
from app.core.security import safe_gunzip
from app.models import (
    Attachment,
    AttachmentBlob,
    AuditLog,
    CitizenFeedback,
    CorrectionRequest,
    Department,
    Grievance,
    Office,
    Request as CaseRequest,
    RequestStatusHistory,
    RequestUpdate,
    StationConfigModel,
    SyncWatermark,
    User,
    VisitorFollowUpLog,
    VisitorRegister,
)

logger = logging.getLogger("nagarik360.sync")

_sync_lock = threading.Lock()
_sync_in_progress = False

MAX_LOCAL_BACKUPS = 20


@dataclass(frozen=True)
class SyncTableSpec:
    name: str
    model: Type[Any]
    unique_keys: Tuple[str, ...] = ()
    timestamp_col: Optional[str] = "updated_at"
    # FK column -> referenced table name
    fk_map: Tuple[Tuple[str, str], ...] = ()
    # FK columns deferred to Pass 2 to avoid circular/self-FK insertion errors
    deferred_fks: Tuple[str, ...] = ()
    order_col: Optional[str] = None


SYNC_TABLES: List[SyncTableSpec] = [
    SyncTableSpec(
        name="offices",
        model=Office,
        unique_keys=("code",),
        timestamp_col="updated_at",
        fk_map=(("parent_office_id", "offices"),),
        deferred_fks=("parent_office_id",),
        order_col="hierarchy_level",
    ),
    SyncTableSpec(
        name="departments",
        model=Department,
        unique_keys=("code",),
        timestamp_col="updated_at",
        fk_map=(
            ("office_id", "offices"),
            ("parent_department_id", "departments"),
            ("head_officer_id", "users"),
        ),
        deferred_fks=("parent_department_id", "head_officer_id"),
        order_col="hierarchy_level",
    ),
    SyncTableSpec(
        name="users",
        model=User,
        unique_keys=("username", "email", "badge_number"),
        timestamp_col="updated_at",
        fk_map=(
            ("office_id", "offices"),
            ("department_id", "departments"),
        ),
    ),
    SyncTableSpec(
        name="visitor_register",
        model=VisitorRegister,
        unique_keys=(),
        timestamp_col="updated_at",
        fk_map=(
            ("office_id", "offices"),
            ("department_id", "departments"),
            ("created_by_id", "users"),
            ("parent_visit_id", "visitor_register"),
            ("root_visit_id", "visitor_register"),
        ),
        deferred_fks=("parent_visit_id", "root_visit_id"),
        order_col="visit_sequence",
    ),
    SyncTableSpec(
        name="visitor_followup_logs",
        model=VisitorFollowUpLog,
        unique_keys=(),
        timestamp_col=None,
        fk_map=(
            ("visitor_register_id", "visitor_register"),
            ("logged_by_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="correction_requests",
        model=CorrectionRequest,
        unique_keys=(),
        timestamp_col="updated_at",
        fk_map=(
            ("visitor_register_id", "visitor_register"),
            ("office_id", "offices"),
            ("requested_by_id", "users"),
            ("approved_by_id", "users"),
            ("applied_by_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="requests",
        model=CaseRequest,
        unique_keys=("case_id",),
        timestamp_col="updated_at",
        fk_map=(
            ("visitor_register_id", "visitor_register"),
            ("office_id", "offices"),
            ("department_id", "departments"),
            ("assigned_officer_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="request_status_history",
        model=RequestStatusHistory,
        unique_keys=(),
        timestamp_col=None,
        fk_map=(
            ("request_id", "requests"),
            ("changed_by_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="request_updates",
        model=RequestUpdate,
        unique_keys=(),
        timestamp_col=None,
        fk_map=(
            ("request_id", "requests"),
            ("officer_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="grievances",
        model=Grievance,
        unique_keys=("grievance_code",),
        timestamp_col="updated_at",
        fk_map=(
            ("visitor_register_id", "visitor_register"),
            ("office_id", "offices"),
            ("department_id", "departments"),
            ("recorded_by_id", "users"),
            ("reviewed_by_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="citizen_feedback",
        model=CitizenFeedback,
        unique_keys=("feedback_code",),
        timestamp_col="updated_at",
        fk_map=(
            ("visitor_register_id", "visitor_register"),
            ("office_id", "offices"),
            ("department_id", "departments"),
            ("validated_by_id", "users"),
            ("recorded_by_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="attachments",
        model=Attachment,
        unique_keys=(),
        timestamp_col=None,
        fk_map=(
            ("visitor_register_id", "visitor_register"),
            ("grievance_id", "grievances"),
            ("request_id", "requests"),
            ("uploaded_by_id", "users"),
        ),
    ),
    SyncTableSpec(
        name="attachment_blobs",
        model=AttachmentBlob,
        unique_keys=("attachment_id",),
        timestamp_col=None,
        fk_map=(("attachment_id", "attachments"),),
    ),
    SyncTableSpec(
        name="station_configs",
        model=StationConfigModel,
        unique_keys=("config_key",),
        timestamp_col="updated_at",
        fk_map=(("office_id", "offices"),),
    ),
    SyncTableSpec(
        name="audit_logs",
        model=AuditLog,
        unique_keys=(),
        timestamp_col=None,
        fk_map=(
            ("user_id", "users"),
            ("actor_id", "users"),
        ),
    ),
]

SYNC_BATCH_SIZE = 500

SYNC_TABLE_BY_NAME: Dict[str, SyncTableSpec] = {spec.name: spec for spec in SYNC_TABLES}


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def mask_database_url(url: str) -> str:
    """Return a display-safe URL with any password masked."""
    raw = (url or "").strip()
    if not raw:
        return ""
    if is_sqlite_url(raw):
        return raw
    try:
        parsed = urlsplit(raw)
        if parsed.password:
            host = parsed.hostname or ""
            port = f":{parsed.port}" if parsed.port else ""
            user = parsed.username or ""
            netloc = f"{user}:****@{host}{port}"
            return urlunsplit((parsed.scheme, netloc, parsed.path, parsed.query, ""))
        return raw
    except Exception:
        return "configured"


_ALLOWED_PG_QUERY_PARAMS = {"sslmode", "application_name", "connect_timeout"}
_BLOCKED_METADATA_HOSTS = {"169.254.169.254", "metadata.google.internal", "100.100.100.200"}
MAX_SNAPSHOT_DECOMPRESSED_BYTES = 250 * 1024 * 1024  # 250 MB safety cap


def _get_master_fernet() -> Fernet:
    raw_key = settings.FERNET_MASTER_KEY.encode("ascii")
    try:
        return Fernet(raw_key)
    except Exception:
        digest = hashlib.sha256(settings.FERNET_MASTER_KEY.encode("utf-8")).digest()
        return Fernet(base64.urlsafe_b64encode(digest))


def _get_legacy_fernet(workstation_id: str) -> Fernet:
    raw_secret = f"{workstation_id}:{settings.JWT_SECRET_KEY}".encode("utf-8")
    digest = hashlib.sha256(raw_secret).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def _encrypt_secret(plain: str, _workstation_id: str = "") -> str:
    if not plain:
        return ""
    token = _get_master_fernet().encrypt(plain.encode("utf-8")).decode("ascii")
    return f"enc2:{token}"


def _decrypt_secret(stored: str, workstation_id: str) -> str:
    if not stored:
        return ""
    if stored.startswith("enc2:"):
        try:
            return _get_master_fernet().decrypt(stored[5:].encode("ascii")).decode("utf-8")
        except (InvalidToken, Exception):
            return ""
    if stored.startswith("enc:"):
        try:
            return _get_legacy_fernet(workstation_id).decrypt(stored[4:].encode("ascii")).decode("utf-8")
        except (InvalidToken, Exception):
            return ""
    return stored


def validate_cloud_database_url(raw_url: str) -> str:
    """
    Validate cloud PostgreSQL connection strings to block SSRF, dangerous libpq file-reading
    parameters, and arbitrary sqlite:/// path creation in production.
    """
    cleaned = (raw_url or "").strip()
    if not cleaned:
        return ""

    allow_sqlite_test = bool(os.getenv("PYTEST_CURRENT_TEST"))
    if cleaned.startswith("sqlite:///"):
        if not allow_sqlite_test:
            raise ValueError("Cloud database URL must use postgresql:// or postgres:// scheme.")
        return cleaned

    if not (
        cleaned.startswith("postgresql://")
        or cleaned.startswith("postgres://")
        or cleaned.startswith("postgresql+psycopg2://")
    ):
        raise ValueError("Cloud database URL must use postgresql:// or postgres:// scheme.")

    parsed = urlsplit(cleaned)
    host = (parsed.hostname or "").strip().lower()
    if not host:
        raise ValueError("Cloud database URL must include a valid hostname.")

    if host in _BLOCKED_METADATA_HOSTS or host.startswith("169.254."):
        raise ValueError("Cloud database hostname points to a restricted link-local address.")

    # When running as a central station server in production, disallow loopback SSRF targets
    if settings.ENVIRONMENT == "production" and not is_sqlite_url(settings.DATABASE_URL):
        if host in ("localhost", "127.0.0.1", "::1", "0.0.0.0"):
            raise ValueError("Loopback cloud database host is not permitted in server mode.")

    qs = parse_qs(parsed.query, keep_blank_values=True)
    disallowed_params = set(qs.keys()) - _ALLOWED_PG_QUERY_PARAMS
    if disallowed_params:
        raise ValueError(
            f"Unsupported PostgreSQL connection query parameter(s): {', '.join(sorted(disallowed_params))}."
        )

    return cleaned


def _default_sync_config() -> Dict[str, Any]:
    return {
        "workstation_id": str(uuid.uuid4()),
        "cloud_database_url_enc": "",
        "auto_sync_enabled": settings.AUTO_SYNC_ENABLED,
        "sync_interval_seconds": max(60, min(86400, settings.SYNC_INTERVAL_SECONDS)),
        "last_sync_at": None,
        "last_sync_mode": None,
        "last_sync_status": "not_configured",
        "last_pushed_count": 0,
        "last_pulled_count": 0,
        "last_error": None,
        "last_local_backup_at": None,
        "last_local_backup_file": None,
    }


def load_sync_config() -> Dict[str, Any]:
    cfg = _default_sync_config()
    path = settings.SYNC_CONFIG_PATH
    if os.path.isfile(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                saved = json.load(f)
            if isinstance(saved, dict):
                cfg.update(saved)
                # Auto-migrate any legacy plaintext cloud_database_url into encrypted storage
                legacy_plain = cfg.pop("cloud_database_url", None)
                if legacy_plain and not cfg.get("cloud_database_url_enc"):
                    cfg["cloud_database_url_enc"] = _encrypt_secret(legacy_plain, cfg["workstation_id"])
                    save_sync_config(cfg)
        except Exception as exc:
            logger.warning("Could not read sync config file: %s", exc)
    else:
        save_sync_config(cfg)
    return cfg


def save_sync_config(cfg: Dict[str, Any]) -> None:
    path = settings.SYNC_CONFIG_PATH
    parent = os.path.dirname(os.path.abspath(path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    clean_cfg = dict(cfg)
    clean_cfg.pop("cloud_database_url", None)
    tmp_path = f"{path}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(clean_cfg, f, ensure_ascii=False, indent=2)
    os.replace(tmp_path, path)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def get_effective_cloud_url(cfg: Optional[Dict[str, Any]] = None) -> str:
    data = cfg if cfg is not None else load_sync_config()
    ws_id = str(data.get("workstation_id") or "")
    decrypted = _decrypt_secret(str(data.get("cloud_database_url_enc") or ""), ws_id).strip()
    if decrypted:
        return decrypted
    return (settings.CLOUD_DATABASE_URL or "").strip()


def update_sync_config(
    *,
    cloud_database_url: Optional[str] = None,
    auto_sync_enabled: Optional[bool] = None,
    sync_interval_seconds: Optional[int] = None,
) -> Dict[str, Any]:
    cfg = load_sync_config()
    ws_id = str(cfg.get("workstation_id") or uuid.uuid4())
    cfg["workstation_id"] = ws_id
    if cloud_database_url is not None:
        cleaned = validate_cloud_database_url(cloud_database_url)
        cfg["cloud_database_url_enc"] = _encrypt_secret(cleaned, ws_id) if cleaned else ""
        if not cleaned and not settings.CLOUD_DATABASE_URL:
            cfg["last_sync_status"] = "not_configured"
            cfg["last_error"] = None
    if auto_sync_enabled is not None:
        cfg["auto_sync_enabled"] = bool(auto_sync_enabled)
    if sync_interval_seconds is not None:
        cfg["sync_interval_seconds"] = max(60, min(86400, int(sync_interval_seconds)))
    save_sync_config(cfg)
    return cfg


def test_cloud_connection(candidate_url: Optional[str] = None) -> Dict[str, Any]:
    raw_url = (candidate_url or "").strip() or get_effective_cloud_url()
    if not raw_url:
        return {
            "connected": False,
            "message": "Cloud database URL is not configured.",
        }
    try:
        url = validate_cloud_database_url(raw_url)
    except ValueError as exc:
        return {
            "connected": False,
            "message": str(exc),
        }
    eng: Optional[Engine] = None
    try:
        eng = build_engine(url, connect_timeout=6, pool_size=2)
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "connected": True,
            "message": "Cloud database connection verified.",
            "masked_url": mask_database_url(url),
        }
    except Exception as exc:
        logger.warning("Cloud DB connectivity check failed: %s", exc)
        return {
            "connected": False,
            "message": "Unable to reach the configured cloud database. Please verify the address, credentials, and network connection.",
            "masked_url": mask_database_url(url),
        }
    finally:
        if eng is not None:
            eng.dispose()


def _serialize_value(val: Any) -> Any:
    if val is None:
        return None
    if isinstance(val, uuid.UUID):
        return str(val)
    if isinstance(val, (bytes, bytearray, memoryview)):
        return "b64:" + base64.b64encode(bytes(val)).decode("ascii")
    if isinstance(val, datetime):
        return _as_utc(val).isoformat()
    if isinstance(val, date):
        return val.isoformat()
    return val


def _deserialize_value(col, val: Any) -> Any:
    if val is None:
        return None
    col_type = col.type
    type_name = col_type.__class__.__name__.lower()
    if type_name == "largebinary":
        if isinstance(val, (bytes, bytearray)):
            return bytes(val)
        if isinstance(val, str) and val.startswith("b64:"):
            return base64.b64decode(val[4:].encode("ascii"))
    if type_name in ("guid", "uuid"):
        return val if isinstance(val, uuid.UUID) else uuid.UUID(str(val))
    if type_name in ("utcdatetime", "datetime"):
        if isinstance(val, datetime):
            return _as_utc(val)
        if isinstance(val, str):
            raw = val.replace("Z", "+00:00")
            return _as_utc(datetime.fromisoformat(raw))
    if type_name == "date":
        if isinstance(val, date) and not isinstance(val, datetime):
            return val
        if isinstance(val, str):
            return date.fromisoformat(val[:10])
    return val


def _row_to_dict(row: Any, model: Type[Any]) -> Dict[str, Any]:
    mapper = sa_inspect(model)
    return {col.key: getattr(row, col.key) for col in mapper.columns}


def _row_to_json_dict(row: Any, model: Type[Any]) -> Dict[str, Any]:
    mapper = sa_inspect(model)
    return {col.key: _serialize_value(getattr(row, col.key)) for col in mapper.columns}


def _ensure_remote_schema(remote_engine: Engine) -> None:
    Base.metadata.create_all(bind=remote_engine)
    ensure_schema_migrations(remote_engine)


def _find_target_row(
    dst_session: Session,
    spec: SyncTableSpec,
    row_id: uuid.UUID,
    row_data: Dict[str, Any],
) -> Optional[Any]:
    existing = dst_session.get(spec.model, row_id)
    if existing is not None:
        return existing
    for uk in spec.unique_keys:
        uk_val = row_data.get(uk)
        if uk_val is not None and uk_val != "":
            found = dst_session.query(spec.model).filter(getattr(spec.model, uk) == uk_val).first()
            if found is not None:
                return found
    return None


def _sync_direction(
    src_rows_by_table: Dict[str, List[Dict[str, Any]]],
    dst_session: Session,
    *,
    protect_privileged_users: bool = False,
) -> Tuple[int, int, Dict[str, int]]:
    """
    Merge rows from src_rows_by_table into dst_session using:
    - Topological FK ordering
    - Two-pass deferred FK resolution for circular/self references
    - Natural-key deduplication & ID remapping
    - Last-Write-Wins via UTC timestamps (with 500ms tolerance)
    Returns (inserted_count, updated_count, per_table_changed).
    """
    id_map: Dict[Tuple[str, uuid.UUID], uuid.UUID] = {}
    deferred_patches: List[Tuple[SyncTableSpec, uuid.UUID, Dict[str, Tuple[str, uuid.UUID]]]] = []
    inserted = 0
    updated = 0
    per_table: Dict[str, int] = {}

    # Track known IDs in dst per table to avoid FK violations on optional links
    existing_ids_cache: Dict[str, set] = {}

    def _dst_has_id(table_name: str, uid: uuid.UUID) -> bool:
        if table_name not in existing_ids_cache:
            model = SYNC_TABLE_BY_NAME[table_name].model
            existing_ids_cache[table_name] = {
                r[0] for r in dst_session.query(model.id).all()
            }
        return uid in existing_ids_cache[table_name]

    def _record_dst_id(table_name: str, uid: uuid.UUID) -> None:
        if table_name not in existing_ids_cache:
            _dst_has_id(table_name, uid)
        existing_ids_cache[table_name].add(uid)

    def _remap_fk(ref_table: str, raw_uid: Optional[uuid.UUID]) -> Optional[uuid.UUID]:
        if raw_uid is None:
            return None
        mapped = id_map.get((ref_table, raw_uid), raw_uid)
        if _dst_has_id(ref_table, mapped):
            return mapped
        return None

    for spec in SYNC_TABLES:
        src_rows = src_rows_by_table.get(spec.name, [])
        if not src_rows:
            continue

        mapper = sa_inspect(spec.model)
        col_keys = [c.key for c in mapper.columns]
        fk_lookup = dict(spec.fk_map)
        table_changes = 0

        dst_has_super_admin = False
        if protect_privileged_users and spec.name == "users":
            dst_has_super_admin = (
                dst_session.query(User.id).filter(User.role == "super_admin").first() is not None
            )

        for raw in src_rows:
            src_id = raw["id"]
            if not isinstance(src_id, uuid.UUID):
                src_id = uuid.UUID(str(src_id))

            target = _find_target_row(dst_session, spec, src_id, raw)

            if target is not None:
                id_map[(spec.name, src_id)] = target.id
                _record_dst_id(spec.name, target.id)

                if protect_privileged_users and spec.name == "users":
                    # Edge workstations cannot overwrite existing cloud super_admin accounts or escalate roles to super_admin
                    if getattr(target, "role", None) == "super_admin" or raw.get("role") == "super_admin":
                        continue

                if spec.timestamp_col is None:
                    # Append-only table: already exists, skip
                    continue

                src_ts = _as_utc(raw.get(spec.timestamp_col)) or _as_utc(raw.get("created_at"))
                dst_ts = _as_utc(getattr(target, spec.timestamp_col, None)) or _as_utc(getattr(target, "created_at", None))

                should_update = (
                    src_ts is not None
                    and (dst_ts is None or src_ts > dst_ts + timedelta(milliseconds=500))
                )
                if not should_update:
                    continue

                deferred_for_row: Dict[str, Tuple[str, uuid.UUID]] = {}
                for k in col_keys:
                    if k == "id":
                        continue
                    val = raw.get(k)
                    if k in spec.deferred_fks:
                        if val is not None:
                            ref_uid = val if isinstance(val, uuid.UUID) else uuid.UUID(str(val))
                            deferred_for_row[k] = (fk_lookup[k], ref_uid)
                        else:
                            setattr(target, k, None)
                        continue
                    if k in fk_lookup and val is not None:
                        ref_uid = val if isinstance(val, uuid.UUID) else uuid.UUID(str(val))
                        val = _remap_fk(fk_lookup[k], ref_uid)
                    setattr(target, k, val)

                if deferred_for_row:
                    deferred_patches.append((spec, target.id, deferred_for_row))
                updated += 1
                table_changes += 1
                continue

            # Insert new row in dst
            if protect_privileged_users and spec.name == "users" and raw.get("role") == "super_admin":
                if dst_has_super_admin:
                    continue
                dst_has_super_admin = True

            obj_kwargs: Dict[str, Any] = {}
            deferred_for_row = {}
            skip_row = False

            for k in col_keys:
                val = raw.get(k)
                if k == "id":
                    obj_kwargs["id"] = src_id
                    continue
                if k in spec.deferred_fks:
                    obj_kwargs[k] = None
                    if val is not None:
                        ref_uid = val if isinstance(val, uuid.UUID) else uuid.UUID(str(val))
                        deferred_for_row[k] = (fk_lookup[k], ref_uid)
                    continue
                if k in fk_lookup and val is not None:
                    ref_uid = val if isinstance(val, uuid.UUID) else uuid.UUID(str(val))
                    mapped = _remap_fk(fk_lookup[k], ref_uid)
                    col_obj = mapper.columns[k]
                    if mapped is None and not col_obj.nullable:
                        skip_row = True
                        break
                    val = mapped
                obj_kwargs[k] = val

            if skip_row:
                continue

            new_obj = spec.model(**obj_kwargs)
            dst_session.add(new_obj)
            dst_session.flush()
            id_map[(spec.name, src_id)] = new_obj.id
            _record_dst_id(spec.name, new_obj.id)
            if deferred_for_row:
                deferred_patches.append((spec, new_obj.id, deferred_for_row))
            inserted += 1
            table_changes += 1

        if table_changes:
            per_table[spec.name] = table_changes

    # Pass 2: apply deferred self-FK and circular FK links
    for spec, target_id, patch_fields in deferred_patches:
        row_obj = dst_session.get(spec.model, target_id)
        if row_obj is None:
            continue
        for fk_col, (ref_table, ref_uid) in patch_fields.items():
            resolved = _remap_fk(ref_table, ref_uid)
            if resolved is not None:
                setattr(row_obj, fk_col, resolved)

    dst_session.commit()
    return inserted, updated, per_table


def _cloud_target_hash(cloud_url: str) -> str:
    return hashlib.sha256(normalize_database_url(cloud_url).encode("utf-8")).hexdigest()[:16]


def _get_watermarks(local_session: Session, target_hash: str, direction: str) -> Dict[str, datetime]:
    rows = local_session.query(SyncWatermark).filter(SyncWatermark.cloud_target_hash == target_hash).all()
    out: Dict[str, datetime] = {}
    col_attr = "last_pushed_at" if direction == "push" else "last_pulled_at"
    for r in rows:
        dt = _as_utc(getattr(r, col_attr, None))
        if dt is not None:
            out[r.table_name] = dt
    return out


def _update_watermarks(local_session: Session, target_hash: str, direction: str, mark_time: datetime) -> None:
    col_attr = "last_pushed_at" if direction == "push" else "last_pulled_at"
    for spec in SYNC_TABLES:
        wm = local_session.get(SyncWatermark, (spec.name, target_hash))
        if wm is None:
            wm = SyncWatermark(table_name=spec.name, cloud_target_hash=target_hash)
            local_session.add(wm)
        setattr(wm, col_attr, mark_time)
    local_session.commit()


def _read_rows_batched(
    session: Session,
    *,
    watermarks: Optional[Dict[str, datetime]] = None,
) -> Dict[str, List[Dict[str, Any]]]:
    """
    Read changed rows per table in SYNC_BATCH_SIZE (500) chunks using watermark cursors.
    Core reference tables (offices, departments, users) are small and always included so
    natural-key ID remapping across independently seeded workstations stays complete.
    """
    always_full = {"offices", "departments", "users"}
    data: Dict[str, List[Dict[str, Any]]] = {}

    for spec in SYNC_TABLES:
        query = session.query(spec.model)
        cutoff = None
        if watermarks and spec.name not in always_full:
            wm_dt = watermarks.get(spec.name)
            if wm_dt is not None:
                cutoff = wm_dt - timedelta(seconds=2)

        if cutoff is not None:
            ts_field = spec.timestamp_col or ("created_at" if hasattr(spec.model, "created_at") else None)
            if ts_field and hasattr(spec.model, ts_field):
                ts_col = getattr(spec.model, ts_field)
                if hasattr(spec.model, "created_at") and ts_field != "created_at":
                    query = query.filter(or_(ts_col >= cutoff, spec.model.created_at >= cutoff))
                else:
                    query = query.filter(ts_col >= cutoff)

        if spec.order_col and hasattr(spec.model, spec.order_col):
            query = query.order_by(getattr(spec.model, spec.order_col).asc(), spec.model.id.asc())
        elif spec.timestamp_col and hasattr(spec.model, spec.timestamp_col):
            query = query.order_by(getattr(spec.model, spec.timestamp_col).asc(), spec.model.id.asc())
        else:
            query = query.order_by(spec.model.id.asc())

        collected: List[Dict[str, Any]] = []
        offset = 0
        while True:
            batch = query.offset(offset).limit(SYNC_BATCH_SIZE).all()
            if not batch:
                break
            collected.extend(_row_to_dict(r, spec.model) for r in batch)
            if len(batch) < SYNC_BATCH_SIZE:
                break
            offset += SYNC_BATCH_SIZE

        data[spec.name] = collected
    return data


def run_cloud_sync(
    mode: str = "two_way",
    *,
    local_db_engine: Optional[Engine] = None,
    cloud_db_url: Optional[str] = None,
    persist_status: bool = True,
    full_reconcile: bool = False,
) -> Dict[str, Any]:
    """
    Execute cloud sync/backup between local primary DB and cloud PostgreSQL DB.
    Modes:
      - 'two_way': push local changes to cloud AND pull cloud changes to local
      - 'backup_only': push local changes to cloud only
      - 'restore_from_cloud': pull cloud records into local storage
    """
    global _sync_in_progress
    if mode not in ("two_way", "backup_only", "restore_from_cloud"):
        raise ValueError("Invalid sync mode. Use 'two_way', 'backup_only', or 'restore_from_cloud'.")

    cfg = load_sync_config()
    raw_cloud_url = (cloud_db_url or "").strip() or get_effective_cloud_url(cfg)
    if not raw_cloud_url:
        if persist_status:
            cfg["last_sync_status"] = "not_configured"
            cfg["last_error"] = None
            save_sync_config(cfg)
        return {
            "success": False,
            "status": "not_configured",
            "mode": mode,
            "pushed_count": 0,
            "pulled_count": 0,
            "message": "Cloud backup database is not configured.",
        }
    target_cloud_url = validate_cloud_database_url(raw_cloud_url)

    src_engine = local_db_engine or local_engine
    if normalize_database_url(str(src_engine.url)) == normalize_database_url(target_cloud_url):
        return {
            "success": False,
            "status": "error",
            "mode": mode,
            "pushed_count": 0,
            "pulled_count": 0,
            "message": "Local storage and cloud backup target cannot be the exact same database.",
        }

    if not _sync_lock.acquire(blocking=False):
        return {
            "success": False,
            "status": "syncing",
            "mode": mode,
            "pushed_count": 0,
            "pulled_count": 0,
            "message": "A sync operation is already in progress.",
        }

    started = time.monotonic()
    cloud_eng: Optional[Engine] = None
    _sync_in_progress = True
    try:
        cloud_eng = build_engine(target_cloud_url, connect_timeout=8, pool_size=4)
        with cloud_eng.connect() as conn:
            conn.execute(text("SELECT 1"))

        _ensure_remote_schema(cloud_eng)
        Base.metadata.create_all(bind=src_engine)

        LocalMaker = sessionmaker(autocommit=False, autoflush=False, bind=src_engine)
        CloudMaker = sessionmaker(autocommit=False, autoflush=False, bind=cloud_eng)

        target_hash = _cloud_target_hash(target_cloud_url)
        use_incremental = (not full_reconcile) and (mode != "restore_from_cloud")

        pushed_total = 0
        pulled_total = 0
        pushed_tables: Dict[str, int] = {}
        pulled_tables: Dict[str, int] = {}

        if mode in ("two_way", "backup_only"):
            mark_time = datetime.now(timezone.utc)
            with LocalMaker() as ldb, CloudMaker() as cdb:
                wm_push = _get_watermarks(ldb, target_hash, "push") if use_incremental else None
                local_snapshot = _read_rows_batched(ldb, watermarks=wm_push)
                ins, upd, pushed_tables = _sync_direction(
                    local_snapshot,
                    cdb,
                    protect_privileged_users=True,
                )
                pushed_total = ins + upd
                _update_watermarks(ldb, target_hash, "push", mark_time)

        if mode in ("two_way", "restore_from_cloud"):
            mark_time = datetime.now(timezone.utc)
            with CloudMaker() as cdb, LocalMaker() as ldb:
                wm_pull = _get_watermarks(ldb, target_hash, "pull") if use_incremental else None
                cloud_snapshot = _read_rows_batched(cdb, watermarks=wm_pull)
                ins, upd, pulled_tables = _sync_direction(cloud_snapshot, ldb)
                pulled_total = ins + upd
                _update_watermarks(ldb, target_hash, "pull", mark_time)

        duration_ms = int((time.monotonic() - started) * 1000)
        now_iso = datetime.now(timezone.utc).isoformat()

        if persist_status:
            cfg = load_sync_config()
            cfg["last_sync_at"] = now_iso
            cfg["last_sync_mode"] = mode
            cfg["last_sync_status"] = "synced"
            cfg["last_pushed_count"] = pushed_total
            cfg["last_pulled_count"] = pulled_total
            cfg["last_error"] = None
            save_sync_config(cfg)

        return {
            "success": True,
            "status": "synced",
            "mode": mode,
            "pushed_count": pushed_total,
            "pulled_count": pulled_total,
            "pushed_tables": pushed_tables,
            "pulled_tables": pulled_tables,
            "duration_ms": duration_ms,
            "synced_at": now_iso,
            "message": "Cloud sync and backup completed successfully.",
        }
    except Exception as exc:
        logger.warning("Cloud sync (%s) failed: %s", mode, exc)
        is_offline_err = any(
            kw in str(exc).lower()
            for kw in ("could not connect", "timeout", "timed out", "name or service not known", "connection refused", "network is unreachable")
        )
        status_label = "offline" if is_offline_err else "error"
        friendly_msg = (
            "Cloud server is currently unreachable. All changes remain safely stored locally."
            if is_offline_err
            else "Cloud sync could not be completed. Local records remain intact."
        )
        if persist_status:
            cfg = load_sync_config()
            cfg["last_sync_mode"] = mode
            cfg["last_sync_status"] = status_label
            cfg["last_error"] = friendly_msg
            save_sync_config(cfg)
        return {
            "success": False,
            "status": status_label,
            "mode": mode,
            "pushed_count": 0,
            "pulled_count": 0,
            "message": friendly_msg,
        }
    finally:
        _sync_in_progress = False
        _sync_lock.release()
        if cloud_eng is not None:
            cloud_eng.dispose()


def create_local_snapshot_archive(db: Session) -> Tuple[str, bytes, Dict[str, int]]:
    """Create a gzip-compressed JSON backup archive in BACKUP_DIR and return (filename, bytes, counts)."""
    cfg = load_sync_config()
    tables_payload: Dict[str, List[Dict[str, Any]]] = {}
    counts: Dict[str, int] = {}

    for spec in SYNC_TABLES:
        query = db.query(spec.model)
        if spec.order_col and hasattr(spec.model, spec.order_col):
            query = query.order_by(getattr(spec.model, spec.order_col).asc())
        rows = query.all()
        tables_payload[spec.name] = [_row_to_json_dict(r, spec.model) for r in rows]
        counts[spec.name] = len(rows)

    now = datetime.now(timezone.utc)
    canonical_tables = json.dumps(tables_payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    checksum = hashlib.sha256(canonical_tables.encode("utf-8")).hexdigest()
    snapshot = {
        "schema_version": "2.0",
        "exported_at": now.isoformat(),
        "workstation_id": cfg.get("workstation_id"),
        "sha256_checksum": checksum,
        "counts": counts,
        "tables": tables_payload,
    }
    raw_bytes = json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    compressed = gzip.compress(raw_bytes, compresslevel=6)

    ensure_private_dir(settings.BACKUP_DIR)
    filename = f"nagarik360_backup_{now.strftime('%Y%m%d_%H%M%S')}.json.gz"
    out_path = os.path.join(settings.BACKUP_DIR, filename)
    with open(out_path, "wb") as f:
        f.write(compressed)
    set_private_file_mode(out_path)

    _prune_old_local_backups()

    cfg["last_local_backup_at"] = now.isoformat()
    cfg["last_local_backup_file"] = filename
    save_sync_config(cfg)

    return filename, compressed, counts


def _prune_old_local_backups() -> None:
    if not os.path.isdir(settings.BACKUP_DIR):
        return
    files = sorted(
        [
            f
            for f in os.listdir(settings.BACKUP_DIR)
            if f.startswith("nagarik360_backup_") and (f.endswith(".json.gz") or f.endswith(".json"))
        ],
        reverse=True,
    )
    for stale in files[MAX_LOCAL_BACKUPS:]:
        try:
            os.remove(os.path.join(settings.BACKUP_DIR, stale))
        except OSError:
            pass


def list_local_backups() -> List[Dict[str, Any]]:
    if not os.path.isdir(settings.BACKUP_DIR):
        return []
    entries = []
    for fname in sorted(os.listdir(settings.BACKUP_DIR), reverse=True):
        if not (fname.startswith("nagarik360_backup_") and (fname.endswith(".json.gz") or fname.endswith(".json"))):
            continue
        full = os.path.join(settings.BACKUP_DIR, fname)
        if not os.path.isfile(full):
            continue
        stat = os.stat(full)
        entries.append(
            {
                "filename": fname,
                "size_bytes": stat.st_size,
                "created_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
            }
        )
    return entries


def restore_from_snapshot_bytes(db: Session, raw_content: bytes) -> Dict[str, Any]:
    """Restore/merge records from a .json or .json.gz local backup snapshot with bounded decompression."""
    if len(raw_content) > MAX_SNAPSHOT_DECOMPRESSED_BYTES:
        raise ValueError("Snapshot exceeds maximum allowed size.")

    if raw_content[:2] == b"\x1f\x8b":
        decompressed = safe_gunzip(raw_content, MAX_SNAPSHOT_DECOMPRESSED_BYTES)
        decoded = decompressed.decode("utf-8")
    else:
        decoded = raw_content.decode("utf-8")

    payload = json.loads(decoded)
    if not isinstance(payload, dict) or not isinstance(payload.get("tables"), dict):
        raise ValueError("Invalid backup snapshot format.")

    expected_checksum = payload.get("sha256_checksum")
    if expected_checksum:
        canonical_tables = json.dumps(payload["tables"], sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        actual_checksum = hashlib.sha256(canonical_tables.encode("utf-8")).hexdigest()
        if actual_checksum != expected_checksum:
            raise ValueError("Backup snapshot checksum verification failed (tampered or corrupted file).")

    tables_in = payload["tables"]
    hydrated: Dict[str, List[Dict[str, Any]]] = {}

    for spec in SYNC_TABLES:
        raw_rows = tables_in.get(spec.name, [])
        if not isinstance(raw_rows, list):
            continue
        mapper = sa_inspect(spec.model)
        col_map = {c.key: c for c in mapper.columns}
        parsed_rows: List[Dict[str, Any]] = []
        for item in raw_rows:
            if not isinstance(item, dict) or not item.get("id"):
                continue
            converted: Dict[str, Any] = {}
            for key, col in col_map.items():
                if key in item:
                    converted[key] = _deserialize_value(col, item[key])
            parsed_rows.append(converted)
        hydrated[spec.name] = parsed_rows

    inserted, updated, per_table = _sync_direction(hydrated, db)
    return {
        "success": True,
        "inserted_count": inserted,
        "updated_count": updated,
        "restored_tables": per_table,
        "snapshot_exported_at": payload.get("exported_at"),
    }


def get_storage_and_sync_status(db: Session) -> Dict[str, Any]:
    cfg = load_sync_config()
    cloud_url = get_effective_cloud_url(cfg)
    local_url = settings.DATABASE_URL
    local_is_sqlite = is_sqlite_url(local_url)

    local_db_size_bytes: Optional[int] = None
    if local_is_sqlite and local_url.startswith("sqlite:///"):
        db_file = local_url[len("sqlite:///"):]
        if os.path.isfile(db_file):
            local_db_size_bytes = os.path.getsize(db_file)

    record_counts = {
        "visitors": db.query(VisitorRegister).count(),
        "grievances": db.query(Grievance).count(),
        "feedbacks": db.query(CitizenFeedback).count(),
        "cases": db.query(CaseRequest).count(),
        "offices": db.query(Office).count(),
        "officers": db.query(User).count(),
    }

    backups = list_local_backups()
    current_status = "syncing" if _sync_in_progress else (
        cfg.get("last_sync_status") if cloud_url else "not_configured"
    )

    return {
        "local_storage": {
            "mode": "local_embedded" if local_is_sqlite else "station_server",
            "status": "active",
            "size_bytes": local_db_size_bytes,
            "record_counts": record_counts,
            "local_backup_count": len(backups),
            "last_local_backup_at": cfg.get("last_local_backup_at"),
            "last_local_backup_file": cfg.get("last_local_backup_file"),
        },
        "cloud_backup": {
            "configured": bool(cloud_url),
            "masked_url": mask_database_url(cloud_url),
            "auto_sync_enabled": bool(cfg.get("auto_sync_enabled", True)),
            "sync_interval_seconds": int(cfg.get("sync_interval_seconds", 300)),
            "status": current_status,
            "last_sync_at": cfg.get("last_sync_at"),
            "last_sync_mode": cfg.get("last_sync_mode"),
            "last_pushed_count": int(cfg.get("last_pushed_count", 0)),
            "last_pulled_count": int(cfg.get("last_pulled_count", 0)),
            "last_error": cfg.get("last_error"),
        },
        "workstation_id": cfg.get("workstation_id"),
    }
