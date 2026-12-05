from datetime import datetime, date, timedelta, timezone
from typing import Any, Dict, List, Optional, Set
import uuid
from sqlalchemy.orm import Session
from app.models.office import Office
from app.models.department import Department
from app.models.user import User

NEPAL_TZ = timezone(timedelta(hours=5, minutes=45))

PERMISSION_DEFINITIONS = [
    {
        "key": "can_register_visitor",
        "label_ne": "नागरिक दर्ता प्रविष्टि (गेट इन्ट्री)",
        "label_en": "Register Citizen Entries",
        "group": "operations",
    },
    {
        "key": "can_edit_same_day",
        "label_ne": "सोही दिनको दर्ता संशोधन (१ दिन भित्र)",
        "label_en": "Same-Day Entry Edit (1-Day Window)",
        "group": "operations",
    },
    {
        "key": "can_view_all_departments",
        "label_ne": "कार्यालयका सबै शाखाको विवरण हेर्ने",
        "label_en": "View All Departments in Office",
        "group": "visibility",
    },
    {
        "key": "can_view_own_department",
        "label_ne": "सम्बन्धित शाखा र उप-शाखाको विवरण हेर्ने",
        "label_en": "View Own Department & Sub-branches",
        "group": "visibility",
    },
    {
        "key": "can_update_followup",
        "label_ne": "फलो-अप, मुचुल्का र कार्य प्रगति अद्यावधिक",
        "label_en": "Update Follow-ups & Outcomes",
        "group": "operations",
    },
    {
        "key": "can_manage_grievances",
        "label_ne": "गुनासो दर्ता, जिस्ट र सम्बोधन",
        "label_en": "View & Resolve Citizen Grievances",
        "group": "governance",
    },
    {
        "key": "can_request_correction",
        "label_ne": "लक भएको दर्ता संशोधन अनुरोध पठाउने",
        "label_en": "Request Locked-Entry Correction",
        "group": "governance",
    },
    {
        "key": "can_approve_correction",
        "label_ne": "कार्यालय प्रमुख संशोधन स्वीकृति दिने",
        "label_en": "Approve / Reject Correction Requests",
        "group": "governance",
    },
    {
        "key": "can_apply_approved_correction",
        "label_ne": "स्वीकृत अन्तिम संशोधन लागू गर्ने (IT/प्रशासक)",
        "label_en": "Apply Approved Final Corrections",
        "group": "governance",
    },
    {
        "key": "can_upload_files",
        "label_ne": "लिखित निवेदन तथा कागजात अपलोड",
        "label_en": "Upload Written Complaints & Files",
        "group": "operations",
    },
    {
        "key": "can_monitor_subordinate_offices",
        "label_ne": "तालुक कार्यालय मनिटरिङ (३ स्टेप सम्म)",
        "label_en": "Monitor Subordinate Offices (Up to 3 Steps)",
        "group": "visibility",
    },
    {
        "key": "can_manage_departments",
        "label_ne": "शाखा तथा हायरार्की निर्माण/सम्पादन",
        "label_en": "Create & Manage Departments",
        "group": "admin",
    },
    {
        "key": "can_manage_users",
        "label_ne": "कर्मचारी खाता र अधिकार टिक व्यवस्थापन",
        "label_en": "Manage Users & Access Checkboxes",
        "group": "admin",
    },
    {
        "key": "can_view_reports",
        "label_ne": "कार्यसम्पादन तथा औसत समय प्रतिवेदन",
        "label_en": "View Reports & Delay Analytics",
        "group": "visibility",
    },
    {
        "key": "can_view_audit",
        "label_ne": "सुरक्षित अडिट लग हेर्ने",
        "label_en": "View Immutable Audit Trail",
        "group": "admin",
    },
]

ALL_PERMISSION_KEYS = [p["key"] for p in PERMISSION_DEFINITIONS]

ROLE_DEFAULT_PERMISSIONS: Dict[str, Dict[str, bool]] = {
    "super_admin": {k: True for k in ALL_PERMISSION_KEYS},
    "office_chief": {
        "can_register_visitor": False,
        "can_edit_same_day": False,
        "can_view_all_departments": True,
        "can_view_own_department": True,
        "can_update_followup": True,
        "can_manage_grievances": True,
        "can_request_correction": True,
        "can_approve_correction": True,
        "can_apply_approved_correction": False,
        "can_upload_files": True,
        "can_monitor_subordinate_offices": True,
        "can_manage_departments": True,
        "can_manage_users": True,
        "can_view_reports": True,
        "can_view_audit": True,
    },
    "grievance_officer": {
        "can_register_visitor": False,
        "can_edit_same_day": False,
        "can_view_all_departments": True,
        "can_view_own_department": True,
        "can_update_followup": True,
        "can_manage_grievances": True,
        "can_request_correction": True,
        "can_approve_correction": False,
        "can_apply_approved_correction": False,
        "can_upload_files": True,
        "can_monitor_subordinate_offices": False,
        "can_manage_departments": False,
        "can_manage_users": False,
        "can_view_reports": True,
        "can_view_audit": False,
    },
    "reception_staff": {
        "can_register_visitor": True,
        "can_edit_same_day": True,
        "can_view_all_departments": True,
        "can_view_own_department": True,
        "can_update_followup": False,
        "can_manage_grievances": True,
        "can_request_correction": True,
        "can_approve_correction": False,
        "can_apply_approved_correction": False,
        "can_upload_files": True,
        "can_monitor_subordinate_offices": False,
        "can_manage_departments": False,
        "can_manage_users": False,
        "can_view_reports": False,
        "can_view_audit": False,
    },
    "department_head": {
        "can_register_visitor": False,
        "can_edit_same_day": False,
        "can_view_all_departments": False,
        "can_view_own_department": True,
        "can_update_followup": True,
        "can_manage_grievances": True,
        "can_request_correction": True,
        "can_approve_correction": False,
        "can_apply_approved_correction": False,
        "can_upload_files": True,
        "can_monitor_subordinate_offices": False,
        "can_manage_departments": False,
        "can_manage_users": False,
        "can_view_reports": True,
        "can_view_audit": False,
    },
    "department_officer": {
        "can_register_visitor": False,
        "can_edit_same_day": False,
        "can_view_all_departments": False,
        "can_view_own_department": True,
        "can_update_followup": True,
        "can_manage_grievances": False,
        "can_request_correction": True,
        "can_approve_correction": False,
        "can_apply_approved_correction": False,
        "can_upload_files": True,
        "can_monitor_subordinate_offices": False,
        "can_manage_departments": False,
        "can_manage_users": False,
        "can_view_reports": False,
        "can_view_audit": False,
    },
    "taluk_monitor": {
        "can_register_visitor": False,
        "can_edit_same_day": False,
        "can_view_all_departments": True,
        "can_view_own_department": True,
        "can_update_followup": False,
        "can_manage_grievances": False,
        "can_request_correction": False,
        "can_approve_correction": False,
        "can_apply_approved_correction": False,
        "can_upload_files": False,
        "can_monitor_subordinate_offices": True,
        "can_manage_departments": False,
        "can_manage_users": False,
        "can_view_reports": True,
        "can_view_audit": True,
    },
    "auditor": {
        "can_register_visitor": False,
        "can_edit_same_day": False,
        "can_view_all_departments": True,
        "can_view_own_department": True,
        "can_update_followup": False,
        "can_manage_grievances": False,
        "can_request_correction": False,
        "can_approve_correction": False,
        "can_apply_approved_correction": False,
        "can_upload_files": False,
        "can_monitor_subordinate_offices": True,
        "can_manage_departments": False,
        "can_manage_users": False,
        "can_view_reports": True,
        "can_view_audit": True,
    },
}


def get_nepal_today() -> date:
    return datetime.now(NEPAL_TZ).date()


def get_default_permissions_for_role(role: str) -> Dict[str, bool]:
    base = ROLE_DEFAULT_PERMISSIONS.get(role, ROLE_DEFAULT_PERMISSIONS["department_officer"])
    return dict(base)


def get_effective_permissions(user: Optional[User]) -> Dict[str, bool]:
    if not user:
        return {k: False for k in ALL_PERMISSION_KEYS}
    defaults = get_default_permissions_for_role(user.role)
    if user.permissions and isinstance(user.permissions, dict):
        merged = dict(defaults)
        for k, v in user.permissions.items():
            if k in merged and isinstance(v, bool):
                merged[k] = v
        return merged
    return defaults


def has_permission(user: Optional[User], perm_key: str) -> bool:
    if not user:
        return False
    perms = get_effective_permissions(user)
    return bool(perms.get(perm_key, False))


def is_same_day_entry(entry) -> bool:
    today = get_nepal_today()
    if getattr(entry, "registered_date_ad", None) is not None:
        return entry.registered_date_ad == today
    if getattr(entry, "created_at", None) is not None:
        return entry.created_at.astimezone(NEPAL_TZ).date() == today
    return False


def get_accessible_office_ids(db: Session, user: Optional[User], max_steps: int = 3) -> Optional[List]:
    """
    Returns list of Office UUIDs visible to user (own office + subordinate offices up to `max_steps` deep).
    Returns None if user has global unrestricted office access (e.g. super_admin with no office assigned).
    """
    if not user:
        return []
    if not user.office_id:
        if user.role == "super_admin":
            return None
        return []

    accessible: Set = {user.office_id}
    if not has_permission(user, "can_monitor_subordinate_offices"):
        return list(accessible)

    frontier = [user.office_id]
    for _ in range(max_steps):
        if not frontier:
            break
        children = db.query(Office.id).filter(Office.parent_office_id.in_(frontier), Office.is_active == True).all()
        next_frontier = [c[0] for c in children if c[0] not in accessible]
        accessible.update(next_frontier)
        frontier = next_frontier

    return list(accessible)


def get_accessible_department_tree(db: Session, department_id) -> List[Department]:
    """Returns the user's department plus any sub-departments underneath it."""
    if not department_id:
        return []
    seen = set()
    result: List[Department] = []
    frontier = [department_id]
    while frontier:
        depts = db.query(Department).filter(Department.id.in_(frontier)).all()
        next_frontier = []
        for d in depts:
            if d.id not in seen:
                seen.add(d.id)
                result.append(d)
                children = db.query(Department.id).filter(Department.parent_department_id == d.id).all()
                for c in children:
                    if c[0] not in seen:
                        next_frontier.append(c[0])
        frontier = next_frontier
    return result


def _coerce_uuid(val: Any) -> Optional[uuid.UUID]:
    if val is None or val == "":
        return None
    if isinstance(val, uuid.UUID):
        return val
    try:
        return uuid.UUID(str(val))
    except ValueError:
        return None


def is_office_accessible(
    db: Session,
    user: Optional[User],
    office_id: Any,
    *,
    allow_null_office: bool = True,
) -> bool:
    """Verify whether target office_id lies within the authenticated user's 3-step office scope."""
    if not user:
        return False
    if user.role == "super_admin":
        return True
    accessible = get_accessible_office_ids(db, user, max_steps=3)
    if accessible is None:
        return True
    target_uid = _coerce_uuid(office_id)
    if target_uid is None:
        return allow_null_office
    return target_uid in accessible


def can_access_record(
    db: Session,
    user: Optional[User],
    *,
    office_id: Any,
    department_id: Any = None,
    dept_name: Optional[str] = None,
    allow_null_office: bool = True,
    allow_grievance_handlers: bool = False,
) -> bool:
    """Centralized BOLA/IDOR guard checking both office hierarchy and branch/department scope."""
    if not user:
        return False
    if user.role == "super_admin":
        return True
    if not is_office_accessible(db, user, office_id, allow_null_office=allow_null_office):
        return False
    if has_permission(user, "can_view_all_departments"):
        return True
    if allow_grievance_handlers and has_permission(user, "can_manage_grievances"):
        return True
    if has_permission(user, "can_view_own_department") and user.department_id:
        dept_tree = get_accessible_department_tree(db, user.department_id)
        dept_ids = {d.id for d in dept_tree}
        dept_names = [d.name_ne for d in dept_tree if d.name_ne]
        target_dept_uid = _coerce_uuid(department_id)
        if target_dept_uid is not None and target_dept_uid in dept_ids:
            return True
        if dept_name and any(n in dept_name for n in dept_names):
            return True
        if target_dept_uid is None and not dept_name:
            return True
        return False
    return False
