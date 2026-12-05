import base64
import hashlib
import json
import logging
import os
import secrets
import sys
from typing import Dict
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("nagarik360.config")


def ensure_private_dir(path: str) -> str:
    """Create a directory and enforce owner-only 0700 permissions on POSIX systems."""
    os.makedirs(path, mode=0o700, exist_ok=True)
    if not sys.platform.startswith("win"):
        try:
            os.chmod(path, 0o700)
        except OSError:
            pass
    return path


def set_private_file_mode(path: str) -> None:
    """Restrict sensitive file permissions to owner-only 0600 on POSIX systems."""
    if not sys.platform.startswith("win") and os.path.exists(path):
        try:
            os.chmod(path, 0o600)
        except OSError:
            pass


def get_default_data_dir() -> str:
    """Resolve persistent OS application data directory for desktop local storage."""
    explicit = os.getenv("NAGARIK360_DATA_DIR")
    if explicit:
        return os.path.abspath(os.path.expanduser(explicit))

    home = os.path.expanduser("~")
    if sys.platform == "darwin":
        return os.path.join(home, "Library", "Application Support", "Nagarik360")
    if sys.platform.startswith("win"):
        appdata = os.getenv("APPDATA") or os.path.join(home, "AppData", "Roaming")
        return os.path.join(appdata, "Nagarik360")
    xdg = os.getenv("XDG_DATA_HOME") or os.path.join(home, ".local", "share")
    return os.path.join(xdg, "nagarik360")


def _load_or_create_local_keystore(data_dir: str) -> Dict[str, str]:
    """
    Generate and persist independent 256-bit cryptographic secrets per workstation
    outside sync_config.json and outside backup snapshots.
    """
    keys: Dict[str, str] = {}
    keystore_path = os.path.join(data_dir, ".keystore.json")
    can_persist = True
    try:
        ensure_private_dir(data_dir)
    except OSError:
        can_persist = False

    if can_persist and os.path.isfile(keystore_path):
        try:
            with open(keystore_path, "r", encoding="utf-8") as f:
                loaded = json.load(f)
            if isinstance(loaded, dict):
                keys = {str(k): str(v) for k, v in loaded.items() if isinstance(v, str)}
        except Exception as exc:
            logger.warning("Could not read local keystore, regenerating missing keys: %s", exc)

    changed = False
    if len(keys.get("jwt_secret_key", "")) < 32:
        keys["jwt_secret_key"] = secrets.token_urlsafe(48)
        changed = True
    if len(keys.get("fernet_master_key", "")) < 32:
        raw_fernet = hashlib.sha256(secrets.token_bytes(48)).digest()
        keys["fernet_master_key"] = base64.urlsafe_b64encode(raw_fernet).decode("ascii")
        changed = True
    if len(keys.get("audit_hmac_key", "")) < 32:
        keys["audit_hmac_key"] = secrets.token_urlsafe(48)
        changed = True

    if can_persist and (changed or not os.path.isfile(keystore_path)):
        try:
            tmp_path = f"{keystore_path}.tmp"
            with open(tmp_path, "w", encoding="utf-8") as f:
                json.dump(keys, f, indent=2)
            set_private_file_mode(tmp_path)
            os.replace(tmp_path, keystore_path)
            set_private_file_mode(keystore_path)
        except OSError:
            pass
    elif can_persist:
        set_private_file_mode(keystore_path)
    return keys


DEFAULT_DATA_DIR = get_default_data_dir()
DEFAULT_SQLITE_PATH = os.path.join(DEFAULT_DATA_DIR, "nagarik360_local.db")
DEFAULT_LOCAL_DB_URL = f"sqlite:///{DEFAULT_SQLITE_PATH}"
_LOCAL_KEYS = _load_or_create_local_keystore(DEFAULT_DATA_DIR)

_ENV_NAME = os.getenv("ENVIRONMENT", "development").strip().lower()
_RAW_SEED_ENV = os.getenv("SEED_DEMO_DATA")
if _RAW_SEED_ENV is None:
    _DEFAULT_SEED_DEMO = _ENV_NAME != "production"
else:
    _DEFAULT_SEED_DEMO = _RAW_SEED_ENV.strip().lower() in ("1", "true", "yes")


class Settings(BaseSettings):
    PROJECT_NAME: str = "Nagarik360 - Police Desktop Edition"
    API_V1_STR: str = "/api/v1"
    DATA_DIR: str = DEFAULT_DATA_DIR
    DATABASE_URL: str = os.getenv("DATABASE_URL", DEFAULT_LOCAL_DB_URL)
    CLOUD_DATABASE_URL: str = os.getenv("CLOUD_DATABASE_URL", "")
    AUTO_SYNC_ENABLED: bool = os.getenv("AUTO_SYNC_ENABLED", "true").lower() in ("1", "true", "yes")
    SYNC_INTERVAL_SECONDS: int = int(os.getenv("SYNC_INTERVAL_SECONDS", "300"))
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY") or _LOCAL_KEYS["jwt_secret_key"]
    FERNET_MASTER_KEY: str = os.getenv("FERNET_MASTER_KEY") or _LOCAL_KEYS["fernet_master_key"]
    AUDIT_HMAC_KEY: str = os.getenv("AUDIT_HMAC_KEY") or _LOCAL_KEYS["audit_hmac_key"]
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12  # 12-hour shift session
    MAX_SESSION_HORIZON_MINUTES: int = 60 * 24  # 24-hour absolute refresh limit
    ENVIRONMENT: str = _ENV_NAME
    CORS_ORIGINS: str = os.getenv("CORS_ORIGINS", "")
    ALLOWED_HOSTS: str = os.getenv("ALLOWED_HOSTS", "")
    NAGARIK360_IPC_TOKEN: str = os.getenv("NAGARIK360_IPC_TOKEN", "")
    SEED_DEMO_DATA: bool = _DEFAULT_SEED_DEMO
    UPLOAD_DIR: str = os.getenv(
        "UPLOAD_DIR",
        os.path.join(DEFAULT_DATA_DIR, "uploads"),
    )
    BACKUP_DIR: str = os.getenv(
        "BACKUP_DIR",
        os.path.join(DEFAULT_DATA_DIR, "backups"),
    )
    SYNC_CONFIG_PATH: str = os.getenv(
        "SYNC_CONFIG_PATH",
        os.path.join(DEFAULT_DATA_DIR, "sync_config.json"),
    )

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=(".env", "../../.env"),
        extra="ignore",
    )


settings = Settings()

_WEAK_SECRET_MARKERS = (
    "super_secret",
    "police_station_jwt_secret_key_production_2026",
    "change_me",
)
_is_sqlite = settings.DATABASE_URL.strip().lower().startswith("sqlite")
if settings.ENVIRONMENT == "production":
    if not _is_sqlite and not os.getenv("JWT_SECRET_KEY"):
        raise RuntimeError(
            "Production server deployments MUST explicitly set a strong 32+ char JWT_SECRET_KEY environment variable."
        )
    if len(settings.JWT_SECRET_KEY) < 32 or any(
        marker in settings.JWT_SECRET_KEY.lower() for marker in _WEAK_SECRET_MARKERS
    ):
        raise RuntimeError(
            "Weak or default JWT_SECRET_KEY rejected in production; configure a strong 32+ char secret."
        )
