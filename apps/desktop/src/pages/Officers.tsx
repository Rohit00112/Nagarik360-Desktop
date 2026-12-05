import React, { useState, useEffect } from 'react';
import { Search, Phone, Mail, RefreshCw, Users, Plus, Shield, X } from 'lucide-react';
import { Officer, PermissionDefinition, Department, Office } from '../lib/types';
import {
  fetchOfficersData,
  createOfficer,
  updateOfficer,
  resetOfficerPassword,
  fetchDepartments,
  fetchOffices,
} from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Officers: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManageUsers = hasPermission('can_manage_users');

  const [officers, setOfficers] = useState<Officer[]>([]);
  const [permCatalog, setPermCatalog] = useState<PermissionDefinition[]>([]);
  const [roleDefaults, setRoleDefaults] = useState<Record<string, Record<string, boolean>>>({});
  const [departments, setDepartments] = useState<Department[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Create Officer Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: '',
    email: '',
    password: '',
    full_name_ne: '',
    full_name_en: '',
    rank_designation: '',
    badge_number: '',
    phone_number: '',
    role: 'department_officer',
    department_id: '',
    office_id: '',
  });
  const [createPerms, setCreatePerms] = useState<Record<string, boolean>>({});

  // Edit Permissions / Profile Modal
  const [editingOfficer, setEditingOfficer] = useState<Officer | null>(null);
  const [resetPwdInput, setResetPwdInput] = useState('');
  const [resettingPwd, setResettingPwd] = useState(false);
  const [editRole, setEditRole] = useState('department_officer');
  const [editDeptId, setEditDeptId] = useState('');
  const [editOfficeId, setEditOfficeId] = useState('');
  const [editPerms, setEditPerms] = useState<Record<string, boolean>>({});
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [offData, deptList, officeRes] = await Promise.all([
      fetchOfficersData(),
      fetchDepartments(),
      fetchOffices(true),
    ]);
    setOfficers(offData.officers || []);
    setPermCatalog(offData.permission_catalog || []);
    setRoleDefaults(offData.role_defaults || {});
    setDepartments(deptList);
    setOffices(officeRes.offices || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreateModal(false);
        setEditingOfficer(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openCreateModal = () => {
    const defaultRole = 'department_officer';
    setCreateForm({
      username: '',
      email: '',
      password: '',
      full_name_ne: '',
      full_name_en: '',
      rank_designation: '',
      badge_number: '',
      phone_number: '',
      role: defaultRole,
      department_id: departments[0]?.id || '',
      office_id: offices.find((o) => o.office_type === 'district')?.id || offices[0]?.id || '',
    });
    setCreatePerms(roleDefaults[defaultRole] || {});
    setShowCreateModal(true);
  };

  const openEditPermissions = (o: Officer) => {
    setEditingOfficer(o);
    setEditRole(o.role);
    setEditDeptId(o.department_id || '');
    setEditOfficeId(o.office_id || '');
    setEditPerms(o.permissions || roleDefaults[o.role] || {});
    setEditActive(o.is_active);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOfficer({
        ...createForm,
        department_id: createForm.department_id || null,
        office_id: createForm.office_id || null,
        permissions: createPerms,
      });
      setShowCreateModal(false);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOfficer) return;
    setSaving(true);
    try {
      await updateOfficer(editingOfficer.id, {
        role: editRole,
        department_id: editDeptId || null,
        office_id: editOfficeId || null,
        is_active: editActive,
        permissions: editPerms,
      });
      setEditingOfficer(null);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const roleLabels: Record<string, string> = {
    super_admin: language === 'ne' ? 'प्रमुख प्रशासक / IT' : 'Super Admin / IT',
    office_chief: language === 'ne' ? 'कार्यालय प्रमुख' : 'Office Chief',
    grievance_officer: language === 'ne' ? 'गुनासो सुन्ने अधिकारी' : 'Grievance Officer',
    reception_staff: language === 'ne' ? 'गेट / सहायता कक्ष' : 'Gate / Reception',
    department_head: language === 'ne' ? 'शाखा प्रमुख' : 'Department Head',
    department_officer: language === 'ne' ? 'शाखा / अनुसन्धान अधिकृत' : 'Department Officer',
    taluk_monitor: language === 'ne' ? 'तालुक अनुगमन अधिकृत' : 'Taluk Monitor',
    auditor: language === 'ne' ? 'लेखापरीक्षक' : 'Auditor',
  };

  const groupLabels: Record<string, { ne: string; en: string }> = {
    operations: { ne: 'दैनिक दर्ता र फलो-अप कार्य', en: 'Daily Operations' },
    visibility: { ne: 'दृश्यता र तालुक मनिटरिङ', en: 'Visibility & Monitoring' },
    governance: { ne: 'गुनासो र संशोधन स्वीकृति', en: 'Grievance & Corrections' },
    admin: { ne: 'प्रणाली प्रशासन', en: 'System Administration' },
  };

  const filtered = officers.filter((o) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      o.full_name_ne.toLowerCase().includes(q) ||
      o.full_name_en.toLowerCase().includes(q) ||
      o.badge_number.toLowerCase().includes(q) ||
      o.department_name.toLowerCase().includes(q) ||
      (o.office_name || '').toLowerCase().includes(q)
    );
  });

  const renderPermissionCheckboxes = (
    permsState: Record<string, boolean>,
    setPermsState: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  ) => {
    const groups = ['operations', 'visibility', 'governance', 'admin'];
    return (
      <div className="space-y-3">
        {groups.map((grp) => {
          const items = permCatalog.filter((p) => p.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="p-3 bg-police-50/50 rounded border border-police-200 space-y-2">
              <div className="text-[11px] font-bold text-police-950 uppercase tracking-wide">
                {groupLabels[grp]?.[language] || grp}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {items.map((perm) => (
                  <label
                    key={perm.key}
                    className="flex items-start gap-2 text-xs text-zinc-800 bg-white p-2 rounded border border-zinc-200 hover:border-police-300"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(permsState[perm.key])}
                      onChange={(e) =>
                        setPermsState((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                      }
                      className="mt-0.5 w-4 h-4 rounded border-zinc-400 text-police-700"
                    />
                    <span className="leading-snug font-medium">
                      {language === 'ne' ? perm.label_ne : perm.label_en}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans">
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-police-700" aria-hidden="true" />
            <span>
              {language === 'ne'
                ? 'अधिकृत रोष्टर तथा टिक-आधारित अधिकार व्यवस्थापन'
                : 'Officer Directory & Granular Access Checkboxes'}
            </span>
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? 'प्रत्येक कर्मचारीको भूमिका, शाखा, कार्यालय र के-के एक्सेस पाउने भनी टिक (Checkbox) मार्फत निर्धारण गर्नुहोस्'
              : 'Configure user roles, branch assignments, office unit, and checkbox-based access permissions'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-52">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
            <input
              type="text"
              aria-label={language === 'ne' ? 'अधिकृत खोज्नुहोस्' : 'Search officers'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'ne' ? 'नाम, ब्याच वा शाखा खोज्नुहोस्...' : 'Search officer or badge...'}
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-300 rounded text-zinc-900"
            />
          </div>
          {canManageUsers && (
            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center gap-1.5 bg-police-700 hover:bg-police-800 text-white px-3.5 py-1.5 rounded text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'ne' ? 'नयाँ कर्मचारी थप्नुहोस्' : 'Add Officer'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadData}
            aria-label={t('action_refresh')}
            className="p-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Officers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-600 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
            {language === 'ne' ? 'अधिकृत रोष्टर लोड हुँदैछ...' : 'Loading officer directory...'}
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <p className="text-xs text-zinc-600">{language === 'ne' ? 'कुनै अधिकृत भेटिएन।' : 'No officers found.'}</p>
          </div>
        ) : (
          filtered.map((o) => {
            const enabledCount = Object.values(o.permissions || {}).filter(Boolean).length;
            return (
              <div
                key={o.id || o.username}
                className="bg-white p-4 rounded-lg border border-police-200 flex items-start gap-3.5 hover:border-police-400 transition"
              >
                <div className="w-10 h-10 rounded-full bg-police-50 border border-police-200 flex items-center justify-center font-bold text-xs text-police-800 shrink-0">
                  {language === 'ne' ? o.full_name_ne.slice(0, 2) : o.full_name_en.slice(0, 2)}
                </div>

                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold text-police-950 truncate">
                      {language === 'ne' ? o.full_name_ne : o.full_name_en}
                    </h2>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-police-50 text-police-900 border border-police-200 shrink-0">
                      {o.badge_number}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-700">
                    {o.rank_designation} | <span className="font-semibold text-police-800">{roleLabels[o.role] || o.role}</span>
                  </p>

                  <div className="text-[11px] text-zinc-700 space-y-0.5">
                    <div>
                      <span className="text-zinc-600">{language === 'ne' ? 'कार्यालय:' : 'Office:'}</span>{' '}
                      <strong className="text-zinc-900">{o.office_name || '-'}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-600">{language === 'ne' ? 'शाखा:' : 'Branch:'}</span>{' '}
                      <strong className="text-zinc-900">{o.department_name}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 text-[11px] text-zinc-600">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-zinc-500" aria-hidden="true" />
                        {formatNum(o.phone_number)}
                      </span>
                      <span className="flex items-center gap-1 truncate max-w-[160px]">
                        <Mail className="w-3 h-3 text-zinc-500" aria-hidden="true" />
                        {o.email}
                      </span>
                    </div>

                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() => openEditPermissions(o)}
                        className="px-2.5 py-1 rounded bg-police-50 hover:bg-police-100 text-police-900 border border-police-300 font-semibold flex items-center gap-1"
                      >
                        <Shield className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {language === 'ne'
                            ? `अधिकार टिक (${formatNum(enabledCount)})`
                            : `Access (${enabledCount})`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Officer Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-officer-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <h2 id="create-officer-title" className="text-sm font-bold text-police-950">
                {language === 'ne' ? 'नयाँ कर्मचारी तथा पहुँच अधिकार दर्ता' : 'Register Officer & Assign Permissions'}
              </h2>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setShowCreateModal(false)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="co-user" className="block font-semibold text-zinc-800 mb-1">Username *</label>
                  <input
                    id="co-user"
                    type="text"
                    required
                    value={createForm.username}
                    onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2"
                  />
                </div>
                <div>
                  <label htmlFor="co-email" className="block font-semibold text-zinc-800 mb-1">Email *</label>
                  <input
                    id="co-email"
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2"
                  />
                </div>
                <div>
                  <label htmlFor="co-pass" className="block font-semibold text-zinc-800 mb-1">Password *</label>
                  <input
                    id="co-pass"
                    type="password"
                    required
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="co-ne" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'नेपाली नाम *' : 'Full Name (Nepali) *'}
                  </label>
                  <input
                    id="co-ne"
                    type="text"
                    required
                    value={createForm.full_name_ne}
                    onChange={(e) => setCreateForm({ ...createForm, full_name_ne: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2"
                  />
                </div>
                <div>
                  <label htmlFor="co-en" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'English Name *' : 'Full Name (English) *'}
                  </label>
                  <input
                    id="co-en"
                    type="text"
                    required
                    value={createForm.full_name_en}
                    onChange={(e) => setCreateForm({ ...createForm, full_name_en: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="co-rank" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'दर्जा / पद *' : 'Rank / Designation *'}
                  </label>
                  <input
                    id="co-rank"
                    type="text"
                    required
                    value={createForm.rank_designation}
                    onChange={(e) => setCreateForm({ ...createForm, rank_designation: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2"
                  />
                </div>
                <div>
                  <label htmlFor="co-badge" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'ब्याच नं.' : 'Badge No.'}
                  </label>
                  <input
                    id="co-badge"
                    type="text"
                    value={createForm.badge_number}
                    onChange={(e) => setCreateForm({ ...createForm, badge_number: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="co-phone" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्पर्क नं.' : 'Phone'}
                  </label>
                  <input
                    id="co-phone"
                    type="text"
                    value={createForm.phone_number}
                    onChange={(e) => setCreateForm({ ...createForm, phone_number: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="co-role" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'भूमिका (Role)' : 'Role'}
                  </label>
                  <select
                    id="co-role"
                    value={createForm.role}
                    onChange={(e) => {
                      const r = e.target.value;
                      setCreateForm({ ...createForm, role: r });
                      setCreatePerms(roleDefaults[r] || {});
                    }}
                    className="w-full border border-zinc-300 rounded p-2 bg-white"
                  >
                    {Object.entries(roleLabels).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="co-office" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'कार्यालय इकाई' : 'Office Unit'}
                  </label>
                  <select
                    id="co-office"
                    value={createForm.office_id}
                    onChange={(e) => setCreateForm({ ...createForm, office_id: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white"
                  >
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name_ne}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="co-dept" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्बन्धित शाखा' : 'Department'}
                  </label>
                  <select
                    id="co-dept"
                    value={createForm.department_id}
                    onChange={(e) => setCreateForm({ ...createForm, department_id: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white"
                  >
                    <option value="">{language === 'ne' ? 'सामान्य' : 'General'}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name_ne}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="font-bold text-police-950 mb-2">
                  {language === 'ne'
                    ? 'पहुँच अधिकार टिक गर्नुहोस् (Checkbox Permissions)'
                    : 'Tick Access Permissions'}
                </div>
                {renderPermissionCheckboxes(createPerms, setCreatePerms)}
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
                >
                  {saving ? (language === 'ne' ? 'सुरक्षित हुँदै...' : 'Saving...') : t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Officer Permissions Modal */}
      {editingOfficer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-perms-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <div>
                <h2 id="edit-perms-title" className="text-sm font-bold text-police-950">
                  {language === 'ne'
                    ? `अधिकार व्यवस्थापन: ${editingOfficer.full_name_ne}`
                    : `Manage Access: ${editingOfficer.full_name_en}`}
                </h2>
                <p className="text-[11px] text-zinc-600">{editingOfficer.rank_designation}</p>
              </div>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setEditingOfficer(null)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSavePermissions} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ep-role" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'भूमिका (Role)' : 'Role'}
                  </label>
                  <select
                    id="ep-role"
                    value={editRole}
                    onChange={(e) => {
                      const r = e.target.value;
                      setEditRole(r);
                      setEditPerms(roleDefaults[r] || {});
                    }}
                    className="w-full border border-zinc-300 rounded p-2 bg-white"
                  >
                    {Object.entries(roleLabels).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ep-office" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'कार्यालय इकाई' : 'Office Unit'}
                  </label>
                  <select
                    id="ep-office"
                    value={editOfficeId}
                    onChange={(e) => setEditOfficeId(e.target.value)}
                    className="w-full border border-zinc-300 rounded p-2 bg-white"
                  >
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name_ne}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ep-dept" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्बन्धित शाखा' : 'Branch'}
                  </label>
                  <select
                    id="ep-dept"
                    value={editDeptId}
                    onChange={(e) => setEditDeptId(e.target.value)}
                    className="w-full border border-zinc-300 rounded p-2 bg-white"
                  >
                    <option value="">{language === 'ne' ? 'सामान्य' : 'General'}</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name_ne}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-bold text-police-950">
                  {language === 'ne'
                    ? 'प्रयोगकर्ताले पाउने पहुँच अधिकारहरू टिक गर्नुहोस्:'
                    : 'Granular Access Checkboxes:'}
                </span>
                <button
                  type="button"
                  onClick={() => setEditPerms(roleDefaults[editRole] || {})}
                  className="text-[11px] font-semibold text-police-700 hover:underline"
                >
                  {language === 'ne' ? 'भूमिका अनुसार पूर्वनिर्धारित लागू गर्नुहोस्' : 'Reset to Role Defaults'}
                </button>
              </div>

              {renderPermissionCheckboxes(editPerms, setEditPerms)}

              <label className="flex items-center gap-2 font-semibold text-zinc-800 pt-1">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>{language === 'ne' ? 'खाता सक्रिय छ' : 'Account Active'}</span>
              </label>

              {/* Admin Password Reset Box */}
              <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-2">
                <label htmlFor="admin-reset-pwd" className="block font-semibold text-amber-950">
                  {language === 'ne' ? 'पासवर्ड रिसेट (अस्थायी नयाँ पासवर्ड)' : 'Reset Officer Password'}
                </label>
                <div className="flex gap-2">
                  <input
                    id="admin-reset-pwd"
                    type="password"
                    minLength={8}
                    value={resetPwdInput}
                    onChange={(e) => setResetPwdInput(e.target.value)}
                    placeholder={language === 'ne' ? 'कम्तीमा ८ अक्षरको नयाँ पासवर्ड...' : 'New password (min 8 chars)...'}
                    className="flex-1 border border-amber-300 rounded px-2.5 py-1.5 bg-white text-zinc-900"
                  />
                  <button
                    type="button"
                    disabled={resettingPwd || resetPwdInput.trim().length < 8}
                    onClick={async () => {
                      if (!editingOfficer) return;
                      setResettingPwd(true);
                      try {
                        const res = await resetOfficerPassword(editingOfficer.id, resetPwdInput.trim());
                        setResetPwdInput('');
                        showToast(
                          res?.message ||
                            (language === 'ne' ? 'पासवर्ड रिसेट गरियो।' : 'Password reset successfully.'),
                          'success'
                        );
                      } catch (err: any) {
                        showToast(err.message || 'Password reset failed', 'error');
                      } finally {
                        setResettingPwd(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-semibold shrink-0"
                  >
                    {resettingPwd
                      ? language === 'ne'
                        ? 'रिसेट हुँदै...'
                        : 'Resetting...'
                      : language === 'ne'
                      ? 'पासवर्ड रिसेट'
                      : 'Reset Password'}
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setEditingOfficer(null)}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
                >
                  {saving ? (language === 'ne' ? 'सुरक्षित हुँदै...' : 'Saving...') : t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
