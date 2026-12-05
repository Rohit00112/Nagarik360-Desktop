import hashlib
import hmac
import json
import os
from collections import defaultdict
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.audit import AuditLog


def _get_local_workstation_label() -> str:
    path = settings.SYNC_CONFIG_PATH
    if os.path.isfile(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            ws_id = str(data.get("workstation_id") or "").strip()
            if ws_id:
                return f"WS-{ws_id[:12]}"
        except Exception:
            pass
    return "Police-Workstation-01"


def _canonical_audit_payload(
    *,
    prev_hash: str,
    chain_seq: Optional[int],
    workstation_name: str,
    action: str,
    entity_type: str,
    entity_id: str,
    username: Optional[str],
    user_role: Optional[str],
    details: Any,
    created_at_iso: str,
) -> bytes:
    # Bind immutable actor username, role, details JSON, sequence number, and prev_hash
    # (omits mutable FK user_id so cross-workstation natural-key FK remapping preserves hashes)
    normalized_details = details if isinstance(details, dict) else {}
    body = json.dumps(
        {
            "prev_hash": prev_hash,
            "chain_seq": chain_seq,
            "workstation_name": workstation_name,
            "action": action,
            "entity_type": entity_type,
            "entity_id": str(entity_id),
            "username": str(username or ""),
            "user_role": str(user_role or ""),
            "details": normalized_details,
            "created_at": created_at_iso,
        },
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    return body.encode("utf-8")


def _compute_entry_hashes(payload_bytes: bytes) -> tuple[str, str]:
    entry_hash = hashlib.sha256(payload_bytes).hexdigest()
    hmac_sig = hmac.new(
        settings.AUDIT_HMAC_KEY.encode("utf-8"),
        payload_bytes,
        hashlib.sha256,
    ).hexdigest()
    return entry_hash, hmac_sig


def log_audit_event(
    db: Session,
    user_id: Optional[str],
    username: str,
    user_role: str,
    action: str,
    entity_type: str,
    entity_id: str,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    workstation_name: Optional[str] = None,
) -> AuditLog:
    """Writes an immutable, sequenced, HMAC-SHA256 hash-chained audit entry per workstation."""
    ws_label = workstation_name or _get_local_workstation_label()
    latest = (
        db.query(AuditLog)
        .filter(
            AuditLog.entry_hash != None,  # noqa: E711
            AuditLog.chain_seq != None,  # noqa: E711
            AuditLog.workstation_name == ws_label,
        )
        .order_by(AuditLog.chain_seq.desc(), AuditLog.created_at.desc(), AuditLog.id.desc())
        .first()
    )
    prev_hash = latest.entry_hash if latest and latest.entry_hash else "GENESIS"
    next_seq = (int(latest.chain_seq) + 1) if (latest and latest.chain_seq is not None) else 1

    now_utc = datetime.now(timezone.utc)
    created_iso = now_utc.isoformat()
    safe_details = details if isinstance(details, dict) else {}

    payload_bytes = _canonical_audit_payload(
        prev_hash=prev_hash,
        chain_seq=next_seq,
        workstation_name=ws_label,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        username=username,
        user_role=user_role,
        details=safe_details,
        created_at_iso=created_iso,
    )
    entry_hash, hmac_sig = _compute_entry_hashes(payload_bytes)

    entry = AuditLog(
        user_id=user_id,
        username=username,
        user_role=user_role,
        actor_id=user_id,
        actor_name=username,
        actor_role=user_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        details=safe_details,
        ip_address=ip_address or "127.0.0.1",
        workstation_name=ws_label,
        user_agent="Nagarik360 Desktop Client",
        prev_hash=prev_hash,
        entry_hash=entry_hash,
        chain_seq=next_seq,
        hmac_sig=hmac_sig,
        created_at=now_utc,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def verify_audit_chain(db: Session) -> Dict[str, Any]:
    """
    Verify cryptographic SHA-256 continuity, monotonic chain_seq (detecting row deletions),
    details payload integrity, and local HMAC-SHA256 authenticity across workstation streams.
    """
    local_ws = _get_local_workstation_label()
    rows = db.query(AuditLog).order_by(AuditLog.created_at.asc(), AuditLog.id.asc()).all()

    by_ws: Dict[str, List[AuditLog]] = defaultdict(list)
    for r in rows:
        by_ws[r.workstation_name or "Police-Workstation-01"].append(r)

    legacy_count = 0
    verified_count = 0

    for ws_name, stream in by_ws.items():
        # Order v2 sequenced entries deterministically by chain_seq, keeping pre-v2 legacy rows first
        stream.sort(
            key=lambda x: (
                0 if x.chain_seq is None else 1,
                x.chain_seq if x.chain_seq is not None else 0,
                x.created_at or datetime.min.replace(tzinfo=timezone.utc),
            )
        )
        expected_prev = "GENESIS"
        expected_seq = 1
        seen_v2 = False

        for row in stream:
            if row.chain_seq is None:
                # Reject downgrade if an unsequenced row was injected after v2 sequenced chain began
                if seen_v2:
                    return {
                        "valid": False,
                        "verified_count": verified_count,
                        "legacy_count": legacy_count,
                        "broken_at_id": str(row.id),
                    }
                legacy_count += 1
                continue

            seen_v2 = True

            if not row.entry_hash:
                return {
                    "valid": False,
                    "verified_count": verified_count,
                    "legacy_count": legacy_count,
                    "broken_at_id": str(row.id),
                }

            # Enforce unbroken prev_hash linkage & monotonic sequence within each workstation stream
            if (row.prev_hash or "GENESIS") != expected_prev or int(row.chain_seq) != expected_seq:
                return {
                    "valid": False,
                    "verified_count": verified_count,
                    "legacy_count": legacy_count,
                    "broken_at_id": str(row.id),
                }
            expected_seq += 1

            ts = row.created_at
            if ts is not None and ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            created_iso = ts.astimezone(timezone.utc).isoformat() if ts else ""

            payload_bytes = _canonical_audit_payload(
                prev_hash=row.prev_hash or "GENESIS",
                chain_seq=row.chain_seq,
                workstation_name=ws_name,
                action=row.action,
                entity_type=row.entity_type,
                entity_id=str(row.entity_id),
                username=row.username,
                user_role=row.user_role,
                details=row.details,
                created_at_iso=created_iso,
            )
            recomputed_hash, recomputed_hmac = _compute_entry_hashes(payload_bytes)
            if recomputed_hash != row.entry_hash:
                return {
                    "valid": False,
                    "verified_count": verified_count,
                    "legacy_count": legacy_count,
                    "broken_at_id": str(row.id),
                }

            # Verify secret-keyed HMAC on entries originating from this workstation
            if ws_name == local_ws and row.hmac_sig:
                if not hmac.compare_digest(recomputed_hmac, row.hmac_sig):
                    return {
                        "valid": False,
                        "verified_count": verified_count,
                        "legacy_count": legacy_count,
                        "broken_at_id": str(row.id),
                    }

            verified_count += 1
            expected_prev = row.entry_hash

    return {
        "valid": True,
        "verified_count": verified_count,
        "legacy_count": legacy_count,
        "broken_at_id": None,
    }
