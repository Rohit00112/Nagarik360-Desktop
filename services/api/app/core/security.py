import gzip
import hashlib
import hmac
import io
import re
import threading
from datetime import datetime, timedelta, timezone
from typing import Optional
import jwt
from jwt import InvalidTokenError
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException, UploadFile
from app.core.config import settings

ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=4)
# Cap concurrent 64 MiB Argon2id evaluations to prevent memory exhaustion DoS
_argon2_semaphore = threading.BoundedSemaphore(4)

_COMMON_WEAK_PASSWORDS = {
    "password",
    "password1",
    "password123",
    "12345678",
    "123456789",
    "1234567890",
    "qwertyui",
    "qwerty123",
    "admin123",
    "admin@1234",
    "police123",
    "nepal123",
    "welcome1",
    "letmein1",
}


def get_password_hash(password: str) -> str:
    """Hash password using Argon2id under bounded concurrency."""
    with _argon2_semaphore:
        return ph.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against Argon2id hash under bounded concurrency."""
    try:
        with _argon2_semaphore:
            return ph.verify(hashed_password, plain_password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def validate_password_strength(
    password: str,
    *,
    username: str = "",
    badge: str = "",
    role: str = "",
) -> Optional[str]:
    """Return a bilingual validation error message if the password is weak, else None."""
    pwd = password or ""
    min_len = 10 if role == "super_admin" else 8
    if len(pwd.strip()) < min_len:
        return f"पासवर्ड कम्तीमा {min_len} अक्षरको हुनुपर्छ (Password must be at least {min_len} characters)."
    lower = pwd.lower()
    if lower in _COMMON_WEAK_PASSWORDS:
        return "यो पासवर्ड अति सामान्य र असुरक्षित छ। कृपया बलियो पासवर्ड छान्नुहोस् (Common password is not allowed)."
    uname_clean = (username or "").strip().lower()
    if len(uname_clean) >= 3 and uname_clean in lower:
        return "पासवर्डमा प्रयोगकर्ता नाम समावेश गर्न मिल्दैन (Password must not contain the username)."
    badge_clean = (badge or "").strip().lower()
    if len(badge_clean) >= 3 and badge_clean in lower:
        return "पासवर्डमा दर्ज्यानी/ब्याज नम्बर समावेश गर्न मिल्दैन (Password must not contain the badge number)."
    if not re.search(r"[A-Z]", pwd) or not re.search(r"[a-z]", pwd) or not re.search(r"[0-9]", pwd):
        return "पासवर्डमा ठूलो अक्षर (A-Z), सानो अक्षर (a-z) र अंक (0-9) अनिवार्य हुनुपर्छ (Must include uppercase, lowercase, and a number)."
    return None


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    now = datetime.now(timezone.utc)
    now_ts = int(now.timestamp())
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode["iat"] = now_ts
    to_encode["exp"] = expire
    to_encode.setdefault("orig_iat", now_ts)
    to_encode["tv"] = int(to_encode.get("tv", 1))
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["exp", "sub", "iat"]},
        )
    except InvalidTokenError:
        return None
    except Exception:
        return None


def compute_qr_verification_tag(visitor_id: str, reg_code: str, sn: int) -> str:
    """Generate a 12-character HMAC-SHA256 verification tag for printed gate slips."""
    msg = f"{visitor_id}|{reg_code}|{sn}".encode("utf-8")
    key = settings.AUDIT_HMAC_KEY.encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()[:12].upper()


def escape_like(raw: str) -> str:
    """Escape SQL LIKE/ILIKE wildcard characters (\\, %, _) for literal substring matching."""
    return (raw or "").replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


async def read_upload_bounded(file: UploadFile, max_bytes: int, limit_label: str = "15 MB") -> bytes:
    """Stream an UploadFile in 64 KiB chunks, aborting immediately if max_bytes is exceeded."""
    buf = bytearray()
    while True:
        chunk = await file.read(65536)
        if not chunk:
            break
        buf.extend(chunk)
        if len(buf) > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"फाइल साइज सीमा ({limit_label}) भन्दा ठूलो छ। (Uploaded file exceeds {limit_label} limit.)",
            )
    return bytes(buf)


def safe_gunzip(compressed: bytes, max_output_bytes: int) -> bytes:
    """Decompress gzip bytes with a strict ceiling to prevent decompression bomb OOM attacks."""
    with gzip.GzipFile(fileobj=io.BytesIO(compressed)) as gz:
        out = gz.read(max_output_bytes + 1)
    if len(out) > max_output_bytes:
        raise ValueError("Decompressed archive exceeds maximum allowed safety size.")
    return out
