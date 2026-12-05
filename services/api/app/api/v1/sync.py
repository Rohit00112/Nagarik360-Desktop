import os
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import read_upload_bounded
from app.models.user import User
from app.services.audit_service import log_audit_event
from app.services.sync_service import (
    create_local_snapshot_archive,
    get_storage_and_sync_status,
    list_local_backups,
    restore_from_snapshot_bytes,
    run_cloud_sync,
    test_cloud_connection,
    update_sync_config,
)

router = APIRouter()

MAX_BACKUP_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB


class SyncConfigUpdate(BaseModel):
    cloud_database_url: Optional[str] = None
    auto_sync_enabled: Optional[bool] = None
    sync_interval_seconds: Optional[int] = Field(default=None, ge=60, le=86400)
    test_connection: bool = False


class SyncTestRequest(BaseModel):
    cloud_database_url: Optional[str] = None


class SyncRunRequest(BaseModel):
    mode: str = Field(default="two_way")  # two_way | backup_only | restore_from_cloud
    full_reconcile: bool = False


def _require_admin(user: User) -> None:
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Only system administrators can manage backup configuration.")


def _require_sync_operator(user: User) -> None:
    if user.role not in ("super_admin", "office_chief"):
        raise HTTPException(status_code=403, detail="Insufficient privileges to run storage backup or sync.")


@router.get("/status")
def get_sync_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_storage_and_sync_status(db)


@router.put("/config")
def save_cloud_backup_config(
    payload: SyncConfigUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    try:
        update_sync_config(
            cloud_database_url=payload.cloud_database_url,
            auto_sync_enabled=payload.auto_sync_enabled,
            sync_interval_seconds=payload.sync_interval_seconds,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    test_result = None
    if payload.test_connection:
        test_result = test_cloud_connection()

    log_audit_event(
        db=db,
        user_id=current_user.id,
        username=current_user.username,
        user_role=current_user.role,
        action="CLOUD_BACKUP_CONFIG_UPDATED",
        entity_type="system",
        entity_id="cloud_backup",
        details={
            "auto_sync_enabled": payload.auto_sync_enabled,
            "sync_interval_seconds": payload.sync_interval_seconds,
            "connection_verified": test_result.get("connected") if test_result else None,
        },
        ip_address=request.client.host if request.client else None,
    )

    return {
        "status": get_storage_and_sync_status(db),
        "connection_test": test_result,
    }


@router.post("/test")
def test_cloud_backup_connection(
    payload: SyncTestRequest,
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    return test_cloud_connection(payload.cloud_database_url)


@router.post("/run")
def trigger_cloud_sync(
    payload: SyncRunRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.mode == "restore_from_cloud":
        _require_admin(current_user)
    else:
        _require_sync_operator(current_user)

    try:
        result = run_cloud_sync(mode=payload.mode, full_reconcile=payload.full_reconcile)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    log_audit_event(
        db=db,
        user_id=current_user.id,
        username=current_user.username,
        user_role=current_user.role,
        action="CLOUD_SYNC_EXECUTED",
        entity_type="system",
        entity_id="cloud_backup",
        details={
            "mode": payload.mode,
            "status": result.get("status"),
            "pushed_count": result.get("pushed_count", 0),
            "pulled_count": result.get("pulled_count", 0),
        },
        ip_address=request.client.host if request.client else None,
    )

    return {
        "result": result,
        "status": get_storage_and_sync_status(db),
    }


@router.get("/local-backups")
def get_local_backups(
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    return {"backups": list_local_backups()}


@router.post("/local-backup")
def create_and_download_local_backup(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    filename, archive_bytes, counts = create_local_snapshot_archive(db)

    log_audit_event(
        db=db,
        user_id=current_user.id,
        username=current_user.username,
        user_role=current_user.role,
        action="LOCAL_BACKUP_CREATED",
        entity_type="system",
        entity_id=filename,
        details={"filename": filename, "visitors": counts.get("visitor_register", 0)},
        ip_address=request.client.host if request.client else None,
    )

    return Response(
        content=archive_bytes,
        media_type="application/gzip",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Backup-Filename": filename,
        },
    )


@router.get("/local-backups/{filename}")
def download_saved_local_backup(
    filename: str,
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    safe_name = os.path.basename(filename)
    if safe_name != filename or not (safe_name.endswith(".json.gz") or safe_name.endswith(".json")):
        raise HTTPException(status_code=400, detail="Invalid backup filename.")

    backup_root = os.path.realpath(settings.BACKUP_DIR)
    target_path = os.path.realpath(os.path.join(backup_root, safe_name))
    if os.path.commonpath([backup_root, target_path]) != backup_root or not os.path.isfile(target_path):
        raise HTTPException(status_code=404, detail="Backup file not found.")

    return FileResponse(
        path=target_path,
        filename=safe_name,
        media_type="application/gzip" if safe_name.endswith(".gz") else "application/json",
    )


@router.post("/local-restore")
async def restore_local_backup(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _require_admin(current_user)
    content = await read_upload_bounded(file, MAX_BACKUP_UPLOAD_BYTES, "50 MB")
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded backup file is empty.")

    try:
        summary = restore_from_snapshot_bytes(db, content)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid or corrupted backup file.")

    log_audit_event(
        db=db,
        user_id=current_user.id,
        username=current_user.username,
        user_role=current_user.role,
        action="LOCAL_BACKUP_RESTORED",
        entity_type="system",
        entity_id=os.path.basename(file.filename or "snapshot"),
        details={
            "filename": os.path.basename(file.filename or "snapshot"),
            "inserted_count": summary.get("inserted_count", 0),
            "updated_count": summary.get("updated_count", 0),
        },
        ip_address=request.client.host if request.client else None,
    )

    return {
        "result": summary,
        "status": get_storage_and_sync_status(db),
    }
