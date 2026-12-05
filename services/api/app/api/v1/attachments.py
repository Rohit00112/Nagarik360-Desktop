import gzip
import hashlib
import os
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.config import ensure_private_dir, set_private_file_mode, settings
from app.core.database import get_db
from app.core.permissions import can_access_record, is_same_day_entry
from app.core.security import read_upload_bounded, safe_gunzip
from app.models.grievance import Attachment, Grievance
from app.models.system import AttachmentBlob
from app.models.visitor import VisitorRegister
from app.models.request import Request as CaseRequest
from app.models.user import User
from app.api.v1.deps import get_current_user, require_permissions
from app.services.audit_service import log_audit_event

router = APIRouter()

SAFE_MIME_BY_EXT = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
}
ALLOWED_EXTENSIONS = set(SAFE_MIME_BY_EXT.keys())
MAX_FILE_SIZE = 15 * 1024 * 1024  # 15 MB


def _validate_file_magic(ext: str, content: bytes) -> None:
    """Validate file header magic bytes against the claimed extension to block disguised payloads."""
    if ext == ".pdf" and not content.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="अमान्य PDF फाइल ढाँचा (Invalid PDF file header).")
    if ext == ".png" and not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(status_code=400, detail="अमान्य PNG छवि ढाँचा (Invalid PNG file header).")
    if ext in (".jpg", ".jpeg") and not content.startswith(b"\xff\xd8\xff"):
        raise HTTPException(status_code=400, detail="अमान्य JPEG छवि ढाँचा (Invalid JPEG file header).")
    if ext == ".webp" and not (len(content) >= 12 and content.startswith(b"RIFF") and content[8:12] == b"WEBP"):
        raise HTTPException(status_code=400, detail="अमान्य WEBP छवि ढाँचा (Invalid WEBP file header).")
    if ext == ".docx" and not content.startswith(b"PK\x03\x04"):
        raise HTTPException(status_code=400, detail="अमान्य DOCX फाइल ढाँचा (Invalid DOCX file header).")
    if ext == ".doc" and not content.startswith(b"\xd0\xcf\x11\xe0"):
        raise HTTPException(status_code=400, detail="अमान्य DOC फाइल ढाँचा (Invalid DOC file header).")
    if ext in (".txt", ".csv"):
        if b"\x00" in content:
            raise HTTPException(status_code=400, detail="अमान्य पाठ फाइल (Binary content rejected for text upload).")
        try:
            content.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(status_code=400, detail="पाठ फाइल UTF-8 ढाँचामा हुनुपर्छ (Text file must be valid UTF-8).")


def _resolve_attachment(db: Session, id_str: str) -> Optional[Attachment]:
    try:
        uid = uuid.UUID(id_str)
    except ValueError:
        return None
    return db.query(Attachment).filter(Attachment.id == uid).first()


def _can_user_access_attachment(db: Session, user: User, att: Attachment) -> bool:
    if user.role == "super_admin":
        return True
    if att.grievance_id:
        g = db.query(Grievance).filter(Grievance.id == att.grievance_id).first()
        if g:
            return can_access_record(
                db,
                user,
                office_id=g.office_id,
                department_id=g.department_id,
                dept_name=g.concerned_department,
                allow_grievance_handlers=True,
            )
    if att.visitor_register_id:
        v = db.query(VisitorRegister).filter(VisitorRegister.id == att.visitor_register_id).first()
        if v:
            return can_access_record(
                db,
                user,
                office_id=v.office_id,
                department_id=v.department_id,
                dept_name=v.concerned_department,
            )
    if att.request_id:
        c = db.query(CaseRequest).filter(CaseRequest.id == att.request_id).first()
        if c:
            return can_access_record(db, user, office_id=c.office_id, department_id=c.department_id)
    return att.uploaded_by_id == user.id


@router.get("/")
def list_attachments(
    entity_type: Optional[str] = Query(None, max_length=64),
    entity_id: Optional[str] = Query(None, max_length=64),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Attachment)
    if entity_type:
        query = query.filter(Attachment.entity_type == entity_type)
    if entity_id:
        query = query.filter(Attachment.entity_id == entity_id)
    rows = query.order_by(Attachment.created_at.desc()).limit(200).all()
    scoped_rows = [a for a in rows if _can_user_access_attachment(db, current_user, a)]
    return {
        "attachments": [
            {
                "id": str(a.id),
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "original_filename": a.original_filename,
                "content_type": a.content_type,
                "file_size": a.file_size,
                "document_category": a.document_category,
                "notes": a.notes,
                "uploaded_by_name": a.uploaded_by_name,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in scoped_rows
        ]
    }


@router.post("/upload", status_code=201)
async def upload_attachment(
    request: Request,
    entity_type: str = Form(..., max_length=64),
    entity_id: str = Form(..., max_length=64),
    document_category: str = Form("written_complaint", max_length=64),
    notes: Optional[str] = Form(None, max_length=1000),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permissions(["can_upload_files"])),
):
    orig_name = os.path.basename(file.filename or "document.bin")[:200]
    _, ext = os.path.splitext(orig_name.lower())
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"अमान्य फाइल प्रकार ({ext})। PDF, छवि, DOC/DOCX वा TXT फाइल मात्र अपलोड गर्नुहोस्।",
        )

    content = await read_upload_bounded(file, MAX_FILE_SIZE, "15 MB")
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="खाली फाइल अपलोड गर्न मिल्दैन।")

    _validate_file_magic(ext, content)
    safe_mime = SAFE_MIME_BY_EXT[ext]

    visitor_register_id = None
    grievance_id = None
    request_id = None

    try:
        uid = uuid.UUID(entity_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="अमान्य अभिलेख आईडी (Invalid entity ID).")

    if entity_type == "visitor_register":
        v = db.query(VisitorRegister).filter(VisitorRegister.id == uid).first()
        if not v:
            raise HTTPException(status_code=404, detail="सम्बन्धित दर्ता अभिलेख फेला परेन।")
        if not can_access_record(db, current_user, office_id=v.office_id, department_id=v.department_id, dept_name=v.concerned_department):
            raise HTTPException(status_code=403, detail="यो अभिलेखमा फाइल अपलोड गर्ने अनुमति छैन।")
        visitor_register_id = uid
    elif entity_type == "grievance":
        g = db.query(Grievance).filter(Grievance.id == uid).first()
        if not g:
            raise HTTPException(status_code=404, detail="सम्बन्धित गुनासो फेला परेन।")
        if not can_access_record(db, current_user, office_id=g.office_id, department_id=g.department_id, dept_name=g.concerned_department, allow_grievance_handlers=True):
            raise HTTPException(status_code=403, detail="यो गुनासोमा फाइल अपलोड गर्ने अनुमति छैन।")
        grievance_id = uid
        visitor_register_id = g.visitor_register_id
    elif entity_type == "request":
        c = db.query(CaseRequest).filter(CaseRequest.id == uid).first()
        if not c:
            raise HTTPException(status_code=404, detail="सम्बन्धित केस फेला परेन।")
        if not can_access_record(db, current_user, office_id=c.office_id, department_id=c.department_id):
            raise HTTPException(status_code=403, detail="यो केसमा फाइल अपलोड गर्ने अनुमति छैन।")
        request_id = uid
    else:
        raise HTTPException(status_code=400, detail="अमान्य entity_type मान।")

    ensure_private_dir(settings.UPLOAD_DIR)
    stored_filename = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, stored_filename)
    with open(file_path, "wb") as f:
        f.write(content)
    set_private_file_mode(file_path)

    att = Attachment(
        entity_type=entity_type,
        entity_id=entity_id,
        visitor_register_id=visitor_register_id,
        grievance_id=grievance_id,
        request_id=request_id,
        original_filename=orig_name,
        stored_filename=stored_filename,
        content_type=safe_mime,
        file_size=len(content),
        document_category=document_category,
        notes=notes,
        uploaded_by_id=current_user.id if current_user else None,
        uploaded_by_name=current_user.full_name_ne if current_user else "प्रणाली प्रयोगकर्ता",
    )
    db.add(att)
    db.flush()

    sha_hex = hashlib.sha256(content).hexdigest()
    blob = AttachmentBlob(
        attachment_id=att.id,
        sha256_hash=sha_hex,
        compressed_data=gzip.compress(content, compresslevel=6),
    )
    db.add(blob)
    db.commit()
    db.refresh(att)

    log_audit_event(
        db=db,
        user_id=str(current_user.id) if current_user else None,
        username=current_user.username if current_user else "staff",
        user_role=current_user.role if current_user else "reception_staff",
        action="FILE_UPLOADED",
        entity_type=entity_type,
        entity_id=entity_id,
        details={"filename": orig_name, "category": document_category, "size": len(content), "sha256": sha_hex},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )

    return {
        "success": True,
        "attachment": {
            "id": str(att.id),
            "original_filename": att.original_filename,
            "content_type": att.content_type,
            "file_size": att.file_size,
            "document_category": att.document_category,
            "notes": att.notes,
            "uploaded_by_name": att.uploaded_by_name,
            "created_at": att.created_at.isoformat() if att.created_at else None,
        },
        "message": f"फाइल '{orig_name}' सफलतापूर्वक अपलोड गरियो।",
    }


@router.get("/{id}/download")
def download_attachment(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    att = _resolve_attachment(db, id)
    if not att:
        raise HTTPException(status_code=404, detail="फाइल फेला परेन।")
    if not _can_user_access_attachment(db, current_user, att):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो फाइल डाउनलोड गर्ने अनुमति छैन।")

    ensure_private_dir(settings.UPLOAD_DIR)
    upload_root = os.path.realpath(settings.UPLOAD_DIR)
    file_path = os.path.realpath(os.path.join(upload_root, att.stored_filename))
    if os.path.commonpath([upload_root, file_path]) != upload_root:
        raise HTTPException(status_code=400, detail="अमान्य फाइल पथ।")

    if not os.path.exists(file_path):
        blob = db.query(AttachmentBlob).filter(AttachmentBlob.attachment_id == att.id).first()
        if blob and blob.compressed_data:
            try:
                raw_bytes = safe_gunzip(blob.compressed_data, MAX_FILE_SIZE)
            except ValueError:
                raise HTTPException(status_code=400, detail="अमान्य फाइल अभिलेख साइज।")
            if blob.sha256_hash and hashlib.sha256(raw_bytes).hexdigest() != blob.sha256_hash:
                raise HTTPException(status_code=500, detail="फाइल अखण्डता जाँच असफल भयो (Attachment hash mismatch).")
            with open(file_path, "wb") as f:
                f.write(raw_bytes)
            set_private_file_mode(file_path)
        else:
            raise HTTPException(status_code=404, detail="फाइल सर्भरमा उपलब्ध छैन।")

    _, ext = os.path.splitext(att.stored_filename.lower())
    safe_mime = SAFE_MIME_BY_EXT.get(ext, "application/octet-stream")
    return FileResponse(
        file_path,
        media_type=safe_mime,
        filename=att.original_filename,
        content_disposition_type="attachment",
    )


@router.delete("/{id}")
def delete_attachment(
    id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    att = _resolve_attachment(db, id)
    if not att:
        raise HTTPException(status_code=404, detail="फाइल फेला परेन।")
    if not _can_user_access_attachment(db, current_user, att):
        raise HTTPException(status_code=403, detail="तपाईंलाई यो फाइल हटाउने अनुमति छैन।")

    is_admin_or_chief = current_user.role in ("super_admin", "office_chief")
    is_same_day_uploader = att.uploaded_by_id == current_user.id and is_same_day_entry(att)
    if not (is_admin_or_chief or is_same_day_uploader):
        raise HTTPException(
            status_code=403,
            detail="अन्य कर्मचारीले वा अघिल्लो दिन अपलोड गरेको फाइल हटाउन कार्यालय प्रमुख वा प्रशासकको अनुमति आवश्यक छ।",
        )

    upload_root = os.path.realpath(settings.UPLOAD_DIR)
    file_path = os.path.realpath(os.path.join(upload_root, att.stored_filename))
    if os.path.commonpath([upload_root, file_path]) == upload_root and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError:
            pass

    orig_filename = att.original_filename
    entity_type = att.entity_type
    entity_id = att.entity_id

    db.query(AttachmentBlob).filter(AttachmentBlob.attachment_id == att.id).delete()
    db.delete(att)
    db.commit()

    log_audit_event(
        db=db,
        user_id=str(current_user.id),
        username=current_user.username,
        user_role=current_user.role,
        action="FILE_DELETED",
        entity_type=entity_type,
        entity_id=entity_id,
        details={"attachment_id": id, "filename": orig_filename},
        ip_address=request.client.host if request.client else "127.0.0.1",
    )
    return {"success": True, "message": "फाइल हटाइयो।"}
