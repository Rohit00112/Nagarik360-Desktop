import React, { useState, useEffect } from 'react';
import {
  Building2,
  Search,
  CheckCircle,
  RefreshCw,
  Plus,
  Edit3,
  X,
  Network,
} from 'lucide-react';
import { Department, Office, Officer } from '../lib/types';
import {
  fetchDepartments,
  createDepartment,
  updateDepartment,
  fetchOffices,
  createOffice,
  fetchOfficers,
} from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Departments: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('can_manage_departments');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Department Modal
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptForm, setDeptForm] = useState({
    code: '',
    name_ne: '',
    name_en: '',
    description_ne: '',
    office_id: '',
    parent_department_id: '',
    head_officer_id: '',
    is_active: true,
  });

  // Office Modal
  const [showOfficeModal, setShowOfficeModal] = useState(false);
  const [officeForm, setOfficeForm] = useState({
    code: '',
    name_ne: '',
    name_en: '',
    office_type: 'district',
    hierarchy_level: 2,
    parent_office_id: '',
    district_name: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [deptList, officeRes, officerList] = await Promise.all([
      fetchDepartments(true),
      fetchOffices(true),
      fetchOfficers(),
    ]);
    setDepartments(deptList);
    setOffices(officeRes.offices || []);
    setOfficers(officerList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDeptModal(false);
        setShowOfficeModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openCreateDept = () => {
    setEditingDept(null);
    setDeptForm({
      code: '',
      name_ne: '',
      name_en: '',
      description_ne: '',
      office_id: offices.find((o) => o.office_type === 'district')?.id || '',
      parent_department_id: '',
      head_officer_id: '',
      is_active: true,
    });
    setShowDeptModal(true);
  };

  const openEditDept = (d: Department) => {
    setEditingDept(d);
    setDeptForm({
      code: d.code,
      name_ne: d.name_ne,
      name_en: d.name_en,
      description_ne: d.description_ne || '',
      office_id: d.office_id || '',
      parent_department_id: d.parent_department_id || '',
      head_officer_id: d.head_officer_id || '',
      is_active: d.is_active,
    });
    setShowDeptModal(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingDept) {
        await updateDepartment(editingDept.id, {
          name_ne: deptForm.name_ne,
          name_en: deptForm.name_en,
          description_ne: deptForm.description_ne,
          office_id: deptForm.office_id || null,
          parent_department_id: deptForm.parent_department_id || null,
          head_officer_id: deptForm.head_officer_id || null,
          is_active: deptForm.is_active,
        });
      } else {
        await createDepartment({
          code: deptForm.code,
          name_ne: deptForm.name_ne,
          name_en: deptForm.name_en,
          description_ne: deptForm.description_ne,
          office_id: deptForm.office_id || null,
          parent_department_id: deptForm.parent_department_id || null,
          head_officer_id: deptForm.head_officer_id || null,
        });
      }
      setShowDeptModal(false);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOffice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createOffice({
        ...officeForm,
        parent_office_id: officeForm.parent_office_id || null,
      });
      setShowOfficeModal(false);
      setOfficeForm({
        code: '',
        name_ne: '',
        name_en: '',
        office_type: 'district',
        hierarchy_level: 2,
        parent_office_id: '',
        district_name: '',
      });
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = departments.filter((d) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.name_ne.toLowerCase().includes(q) ||
      d.name_en.toLowerCase().includes(q) ||
      d.code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans">
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight flex items-center gap-2">
            <Building2 className="w-5 h-5 text-police-700" aria-hidden="true" />
            <span>
              {language === 'ne'
                ? 'प्रहरी शाखा तथा ३-तह कार्यालय संरचना व्यवस्थापन'
                : 'Branches & 3-Step Office Hierarchy Management'}
            </span>
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? `जिल्ला/तालिम केन्द्र अनुसार गतिशील शाखाहरू (${formatNum(departments.length)} शाखा) र ३ स्टेप सम्मको तालुक कार्यालय संरचना`
              : `Configure dynamic branches (${departments.length} total) and 3-step supervising Taluk office hierarchy`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-52">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
            <input
              type="text"
              aria-label={language === 'ne' ? 'शाखा खोज्नुहोस्' : 'Search branch'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'ne' ? 'शाखा खोज्नुहोस्...' : 'Search branch...'}
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-300 rounded text-zinc-900"
            />
          </div>

          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setShowOfficeModal(true)}
                className="flex items-center gap-1 bg-white hover:bg-police-50 text-police-900 border border-police-300 px-3 py-1.5 rounded text-xs font-semibold transition"
              >
                <Network className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'ne' ? '+ कार्यालय थप्नुहोस्' : '+ Add Office'}</span>
              </button>
              <button
                type="button"
                onClick={openCreateDept}
                className="flex items-center gap-1 bg-police-700 hover:bg-police-800 text-white px-3.5 py-1.5 rounded text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'ne' ? 'नयाँ शाखा थप्नुहोस्' : 'Add Branch'}</span>
              </button>
            </>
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

      {/* 3-Step Office Hierarchy Strip */}
      {offices.length > 0 && (
        <div className="bg-white p-4 rounded-lg border border-police-200 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-police-950 flex items-center gap-1.5">
              <Network className="w-4 h-4 text-police-700" aria-hidden="true" />
              <span>
                {language === 'ne'
                  ? '३-स्टेप तालुक मनिटरिङ कार्यालय संरचना (Office Hierarchy)'
                  : '3-Step Supervising Office (Taluk) Hierarchy'}
              </span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {offices.map((o) => (
              <div key={o.id} className="p-2.5 rounded border border-police-200 bg-police-50/60 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-police-800">{o.code}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-white border border-police-200 font-semibold text-police-900">
                    {language === 'ne' ? `तह ${formatNum(o.hierarchy_level)}` : `Level ${o.hierarchy_level}`}
                  </span>
                </div>
                <div className="font-bold text-police-950 leading-snug">
                  {language === 'ne' ? o.name_ne : o.name_en}
                </div>
                {o.parent_office_name && (
                  <div className="text-[10px] text-zinc-600">
                    {language === 'ne' ? 'तालुक:' : 'Parent:'} {o.parent_office_name}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Departments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-600 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
            {language === 'ne' ? 'शाखाहरू लोड हुँदैछन्...' : 'Loading branches...'}
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <p className="text-xs text-zinc-600">{language === 'ne' ? 'कुनै शाखा भेटिएन।' : 'No branches found.'}</p>
          </div>
        ) : (
          filtered.map((d) => (
            <div
              key={d.id || d.code}
              className="bg-white p-4 rounded-lg border border-police-200 space-y-3 hover:border-police-400 transition flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-police-50 text-police-900 border border-police-200">
                      {d.code}
                    </span>
                    {d.hierarchy_level && d.hierarchy_level > 1 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
                        {language === 'ne' ? 'उप-शाखा' : 'Sub-branch'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`flex items-center gap-1 text-[11px] font-semibold ${
                        d.is_active ? 'text-emerald-700' : 'text-zinc-500'
                      }`}
                    >
                      <CheckCircle className="w-3 h-3" aria-hidden="true" />
                      {d.is_active ? (language === 'ne' ? 'सक्रिय' : 'Active') : language === 'ne' ? 'निष्क्रिय' : 'Inactive'}
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        aria-label={`${language === 'ne' ? 'सम्पादन' : 'Edit'} ${d.name_ne}`}
                        onClick={() => openEditDept(d)}
                        className="p-1 rounded hover:bg-police-50 text-police-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <h2 className="text-xs font-bold text-police-950">{language === 'ne' ? d.name_ne : d.name_en}</h2>
                  <p className="text-[11px] text-zinc-600">{language === 'ne' ? d.name_en : d.name_ne}</p>
                </div>

                {d.parent_department_name && (
                  <div className="text-[11px] text-police-800 font-medium">
                    {language === 'ne' ? 'मूल शाखा:' : 'Parent Branch:'} {d.parent_department_name}
                  </div>
                )}

                <p className="text-xs text-zinc-700 leading-relaxed">
                  {d.description_ne ||
                    (language === 'ne' ? 'प्रशासनिक तथा कार्यसञ्चालन जिम्मेवारी।' : 'Administrative operational responsibilities.')}
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-100 space-y-1 text-xs text-zinc-700">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-600 text-[11px]">{language === 'ne' ? 'शाखा प्रमुख:' : 'Branch Head:'}</span>
                  <span className="font-semibold text-zinc-900">{d.head_name || (language === 'ne' ? 'तोकिएको छैन' : 'Unassigned')}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-600 text-[11px]">{language === 'ne' ? 'अधिकृत जनशक्ति:' : 'Officers Assigned:'}</span>
                  <span className="font-semibold text-zinc-900">
                    {formatNum(d.officer_count ?? 0)} {language === 'ne' ? 'जना' : 'Personnel'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Department Modal */}
      {showDeptModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dept-modal-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <h2 id="dept-modal-title" className="text-sm font-bold text-police-950">
                {editingDept
                  ? language === 'ne'
                    ? 'शाखा विवरण तथा हायरार्की सम्पादन'
                    : 'Edit Branch & Hierarchy'
                  : language === 'ne'
                  ? 'नयाँ शाखा थप्नुहोस्'
                  : 'Create New Branch'}
              </h2>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setShowDeptModal(false)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveDept} className="p-5 space-y-3 text-xs">
              {!editingDept && (
                <div>
                  <label htmlFor="dm-code" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'शाखा कोड (Unique Code) *' : 'Branch Code *'}
                  </label>
                  <input
                    id="dm-code"
                    type="text"
                    required
                    value={deptForm.code}
                    onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                    placeholder="e.g. TRAINING_COORD"
                    className="w-full border border-zinc-300 rounded p-2 font-mono uppercase text-zinc-900"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dm-ne" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'नेपाली नाम *' : 'Nepali Name *'}
                  </label>
                  <input
                    id="dm-ne"
                    type="text"
                    required
                    value={deptForm.name_ne}
                    onChange={(e) => setDeptForm({ ...deptForm, name_ne: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="dm-en" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'English Name *' : 'English Name *'}
                  </label>
                  <input
                    id="dm-en"
                    type="text"
                    required
                    value={deptForm.name_en}
                    onChange={(e) => setDeptForm({ ...deptForm, name_en: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dm-parent" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'मूल शाखा (Parent Hierarchy)' : 'Parent Branch'}
                  </label>
                  <select
                    id="dm-parent"
                    value={deptForm.parent_department_id}
                    onChange={(e) => setDeptForm({ ...deptForm, parent_department_id: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="">{language === 'ne' ? 'मूल शाखा (Top Level)' : 'Top Level Branch'}</option>
                    {departments
                      .filter((d) => !editingDept || d.id !== editingDept.id)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {language === 'ne' ? d.name_ne : d.name_en}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dm-head" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'शाखा प्रमुख (Head Officer)' : 'Branch Head'}
                  </label>
                  <select
                    id="dm-head"
                    value={deptForm.head_officer_id}
                    onChange={(e) => setDeptForm({ ...deptForm, head_officer_id: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="">{language === 'ne' ? 'तोकिएको छैन' : 'Unassigned'}</option>
                    {officers.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.full_name_ne} ({o.rank_designation})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="dm-desc" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'कार्यविवरण' : 'Description'}
                </label>
                <textarea
                  id="dm-desc"
                  rows={2}
                  value={deptForm.description_ne}
                  onChange={(e) => setDeptForm({ ...deptForm, description_ne: e.target.value })}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900 resize-none"
                />
              </div>

              {editingDept && (
                <label className="flex items-center gap-2 font-semibold text-zinc-800">
                  <input
                    type="checkbox"
                    checked={deptForm.is_active}
                    onChange={(e) => setDeptForm({ ...deptForm, is_active: e.target.checked })}
                    className="w-4 h-4 rounded"
                  />
                  <span>{language === 'ne' ? 'शाखा सक्रिय छ' : 'Branch is Active'}</span>
                </label>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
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

      {/* Add Office Modal */}
      {showOfficeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="office-modal-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <h2 id="office-modal-title" className="text-sm font-bold text-police-950">
                {language === 'ne' ? 'नयाँ कार्यालय / तालिम केन्द्र थप्नुहोस्' : 'Add Police Office / Unit'}
              </h2>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setShowOfficeModal(false)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveOffice} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="om-code" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'कार्यालय कोड *' : 'Office Code *'}
                  </label>
                  <input
                    id="om-code"
                    type="text"
                    required
                    value={officeForm.code}
                    onChange={(e) => setOfficeForm({ ...officeForm, code: e.target.value })}
                    placeholder="DIST-JHAPA"
                    className="w-full border border-zinc-300 rounded p-2 font-mono uppercase text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="om-type" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'कार्यालय प्रकार' : 'Office Type'}
                  </label>
                  <select
                    id="om-type"
                    value={officeForm.office_type}
                    onChange={(e) => setOfficeForm({ ...officeForm, office_type: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="province_taluk">प्रदेश / तालुक कार्यालय</option>
                    <option value="district">जिल्ला प्रहरी कार्यालय</option>
                    <option value="training_center">प्रहरी तालिम केन्द्र</option>
                    <option value="area_unit">इलाका / स्थानीय इकाई</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="om-ne" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'कार्यालयको नेपाली नाम *' : 'Office Name (Nepali) *'}
                </label>
                <input
                  id="om-ne"
                  type="text"
                  required
                  value={officeForm.name_ne}
                  onChange={(e) => setOfficeForm({ ...officeForm, name_ne: e.target.value })}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                />
              </div>

              <div>
                <label htmlFor="om-en" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'Office Name (English) *' : 'Office Name (English) *'}
                </label>
                <input
                  id="om-en"
                  type="text"
                  required
                  value={officeForm.name_en}
                  onChange={(e) => setOfficeForm({ ...officeForm, name_en: e.target.value })}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="om-parent" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'माथिल्लो तालुक कार्यालय' : 'Supervising Parent Office'}
                  </label>
                  <select
                    id="om-parent"
                    value={officeForm.parent_office_id}
                    onChange={(e) => setOfficeForm({ ...officeForm, parent_office_id: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="">{language === 'ne' ? 'केन्द्रीय (No Parent)' : 'None (Apex)'}</option>
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name_ne}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="om-lvl" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'तह (Hierarchy Level)' : 'Hierarchy Level'}
                  </label>
                  <input
                    id="om-lvl"
                    type="number"
                    min={0}
                    max={5}
                    value={officeForm.hierarchy_level}
                    onChange={(e) => setOfficeForm({ ...officeForm, hierarchy_level: Number(e.target.value) })}
                    className="w-full border border-zinc-300 rounded p-2 font-mono text-zinc-900"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowOfficeModal(false)}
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
