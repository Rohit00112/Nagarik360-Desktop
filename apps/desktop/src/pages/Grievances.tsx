import React, { useState, useEffect } from 'react';
import {
  MessageSquareWarning,
  Plus,
  Search,
  RefreshCw,
  FileUp,
  Download,
  CheckCircle2,
  X,
  FileText,
} from 'lucide-react';
import { Grievance, GrievanceCategoryOption, Department } from '../lib/types';
import {
  fetchGrievances,
  createGrievance,
  updateGrievance,
  uploadAttachment,
  downloadAttachment,
  fetchDepartments,
} from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Grievances: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('can_manage_grievances');
  const canUpload = hasPermission('can_upload_files');

  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [categories, setCategories] = useState<GrievanceCategoryOption[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [gistFilter, setGistFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    visitor_register_id: '',
    citizen_name: '',
    citizen_phone: '',
    concerned_department: 'प्रशासन शाखा',
    submission_mode: 'written' as 'written' | 'verbal',
    gist_category: 'काम ढिलो भयो',
    gist_summary: '',
    full_narrative: '',
  });
  const [createFile, setCreateFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detail & Justification Modal
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);
  const [editStatus, setEditStatus] = useState('under_review');
  const [editJustification, setEditJustification] = useState('');
  const [editResolutionNotes, setEditResolutionNotes] = useState('');
  const [modalUploadFile, setModalUploadFile] = useState<File | null>(null);
  const [savingUpdate, setSavingUpdate] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [data, depts] = await Promise.all([
        fetchGrievances({
          status: statusFilter,
          gist_category: gistFilter,
          submission_mode: modeFilter,
          search: searchQuery,
        }),
        fetchDepartments(),
      ]);
      setGrievances(data.grievances || []);
      setCategories(data.categories || []);
      setDepartments(depts);
    } catch (err: any) {
      setErrorMsg(err.message || 'गुनासो विवरण लोड गर्न सकिएन');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, gistFilter, modeFilter, searchQuery]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowCreateModal(false);
        setSelectedGrievance(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.citizen_name.trim() || !createForm.citizen_phone.trim() || !createForm.gist_summary.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await createGrievance({
        visitor_register_id: createForm.visitor_register_id.trim() || undefined,
        citizen_name: createForm.citizen_name,
        citizen_phone: createForm.citizen_phone,
        concerned_department: createForm.concerned_department,
        submission_mode: createForm.submission_mode,
        gist_category: createForm.gist_category,
        gist_summary: createForm.gist_summary,
        full_narrative: createForm.full_narrative || undefined,
      });

      if (createFile && res.grievance?.id) {
        await uploadAttachment(
          'grievance',
          res.grievance.id,
          createFile,
          'written_complaint',
          `गुनासो जिस्ट: ${createForm.gist_category}`
        );
      }

      setShowCreateModal(false);
      setCreateFile(null);
      setCreateForm({
        visitor_register_id: '',
        citizen_name: '',
        citizen_phone: '',
        concerned_department: 'प्रशासन शाखा',
        submission_mode: 'written',
        gist_category: 'काम ढिलो भयो',
        gist_summary: '',
        full_narrative: '',
      });
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = (g: Grievance) => {
    setSelectedGrievance(g);
    setEditStatus(g.status);
    setEditJustification(g.office_justification || '');
    setEditResolutionNotes(g.resolution_notes || '');
    setModalUploadFile(null);
  };

  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrievance) return;
    setSavingUpdate(true);
    try {
      await updateGrievance(selectedGrievance.id, {
        status: editStatus,
        office_justification: editJustification,
        resolution_notes: editResolutionNotes,
      });
      if (modalUploadFile) {
        await uploadAttachment('grievance', selectedGrievance.id, modalUploadFile, 'written_complaint');
      }
      setSelectedGrievance(null);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setSavingUpdate(false);
    }
  };

  const getStatusChip = (status: string) => {
    switch (status) {
      case 'resolved':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            {language === 'ne' ? 'समाधान भएको' : 'Resolved'}
          </span>
        );
      case 'justified_closed':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-police-50 text-police-900 border border-police-200">
            {language === 'ne' ? 'जस्टिफिकेसन सहित बन्द' : 'Justified & Closed'}
          </span>
        );
      case 'under_review':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            {language === 'ne' ? 'छानबिनमा' : 'Under Review'}
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
            {language === 'ne' ? 'नयाँ गुनासो' : 'Open'}
          </span>
        );
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight flex items-center gap-2">
            <MessageSquareWarning className="w-5 h-5 text-police-700" aria-hidden="true" />
            <span>
              {language === 'ne'
                ? 'गुनासो सुन्ने कक्ष तथा मुख्य जिस्ट व्यवस्थापन'
                : 'Citizen Grievance Desk & Key Gist Tracker'}
            </span>
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? 'लिखित निवेदन अपलोड, मौखिक/लिखित गुनासोको मुख्य बुँदा (Gist) र कार्यालयको जस्टिफिकेसन अभिलेख'
              : 'Track written letter uploads, concise complaint gists (time delay, duty refusal, harassment), and official justifications'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 bg-police-700 hover:bg-police-800 text-white px-3.5 py-2 rounded-md text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{language === 'ne' ? 'नयाँ गुनासो दर्ता' : 'Log New Grievance'}</span>
          </button>

          <button
            type="button"
            onClick={loadData}
            aria-label={t('action_refresh')}
            className="p-2 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded-md transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3.5 rounded-lg border border-police-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="griev-status-filter" className="text-xs font-semibold text-zinc-700">
            {language === 'ne' ? 'स्थिति:' : 'Status:'}
          </label>
          <select
            id="griev-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-police-50 border border-police-200 rounded px-2.5 py-1.5 font-medium text-police-950"
          >
            <option value="all">{language === 'ne' ? 'सबै स्थिति' : 'All Statuses'}</option>
            <option value="open">{language === 'ne' ? 'नयाँ गुनासो' : 'Open'}</option>
            <option value="under_review">{language === 'ne' ? 'छानबिनमा' : 'Under Review'}</option>
            <option value="resolved">{language === 'ne' ? 'समाधान भएको' : 'Resolved'}</option>
            <option value="justified_closed">{language === 'ne' ? 'जस्टिफिकेसन सहित बन्द' : 'Justified & Closed'}</option>
          </select>

          <label htmlFor="griev-gist-filter" className="text-xs font-semibold text-zinc-700 ml-1">
            {language === 'ne' ? 'मुख्य जिस्ट:' : 'Gist:'}
          </label>
          <select
            id="griev-gist-filter"
            value={gistFilter}
            onChange={(e) => setGistFilter(e.target.value)}
            className="text-xs bg-police-50 border border-police-200 rounded px-2.5 py-1.5 font-medium text-police-950"
          >
            <option value="all">{language === 'ne' ? 'सबै विषय' : 'All Gist Categories'}</option>
            {categories.map((c) => (
              <option key={c.code} value={c.code}>
                {language === 'ne' ? c.label_ne : c.label_en}
              </option>
            ))}
          </select>

          <select
            aria-label={language === 'ne' ? 'पेश माध्यम' : 'Submission Mode'}
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="text-xs bg-police-50 border border-police-200 rounded px-2.5 py-1.5 font-medium text-police-950"
          >
            <option value="all">{language === 'ne' ? 'लिखित र मौखिक दुवै' : 'Written & Verbal'}</option>
            <option value="written">{language === 'ne' ? 'लिखित निवेदन' : 'Written Letter'}</option>
            <option value="verbal">{language === 'ne' ? 'मौखिक गुनासो' : 'Verbal'}</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label={language === 'ne' ? 'गुनासो खोज्नुहोस्' : 'Search grievances'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'ne' ? 'कोड, नाम, जिस्ट खोज्नुहोस्...' : 'Search code, citizen, gist...'}
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-300 rounded text-zinc-900"
          />
        </div>
      </div>

      {/* States */}
      {errorMsg && (
        <div className="p-4 bg-crimson-50 border border-crimson-200 rounded-lg text-xs text-crimson-800 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={loadData} className="underline font-semibold">
            {language === 'ne' ? 'पुन: प्रयास गर्नुहोस्' : 'Retry'}
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-lg border border-zinc-200 py-12 text-center text-xs text-zinc-600">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
          {language === 'ne' ? 'गुनासो विवरण लोड हुँदैछ...' : 'Loading grievances...'}
        </div>
      ) : grievances.length === 0 ? (
        <div className="bg-white rounded-lg border border-zinc-200 py-12 text-center space-y-2">
          <CheckCircle2 className="w-6 h-6 text-zinc-500 mx-auto" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-zinc-800">
            {language === 'ne' ? 'छानिएको फिल्टरमा कुनै गुनासो भेटिएन' : 'No grievances match the selected filter'}
          </h2>
          <p className="text-xs text-zinc-600">
            {language === 'ne'
              ? 'नयाँ लिखित वा मौखिक गुनासो र त्यसको जिस्ट दर्ता गर्न माथिको बटन थिच्नुहोस्।'
              : 'Use Log New Grievance above to record a written or verbal complaint with its key gist.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {grievances.map((g) => (
            <div
              key={g.id}
              className="bg-white rounded-lg border border-police-200 p-4 space-y-3 flex flex-col justify-between hover:border-police-400 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-police-800">{g.grievance_code}</span>
                    {g.visitor_sn && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-police-50 text-police-900 border border-police-200">
                        {language === 'ne' ? `दर्ता क्र.सं. ${formatNum(g.visitor_sn)}` : `S.N. ${g.visitor_sn}`}
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-800 font-semibold border border-zinc-300">
                      {g.submission_mode === 'written'
                        ? language === 'ne'
                          ? 'लिखित निवेदन'
                          : 'Written'
                        : language === 'ne'
                        ? 'मौखिक'
                        : 'Verbal'}
                    </span>
                  </div>
                  {getStatusChip(g.status)}
                </div>

                <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded">
                  <div className="text-[11px] font-bold text-amber-900">
                    {language === 'ne' ? 'मुख्य जिस्ट (Key Point): ' : 'Key Gist: '}
                    {g.gist_category}
                  </div>
                  <p className="text-xs font-semibold text-zinc-900 mt-0.5">{g.gist_summary}</p>
                </div>

                {g.full_narrative && (
                  <p className="text-xs text-zinc-700 leading-relaxed line-clamp-2">{g.full_narrative}</p>
                )}

                {g.office_justification && (
                  <div className="p-2 bg-police-50 border border-police-200 rounded text-[11px] text-police-950">
                    <span className="font-bold">{language === 'ne' ? 'कार्यालयको जस्टिफिकेसन: ' : 'Official Justification: '}</span>
                    <span>{g.office_justification}</span>
                  </div>
                )}
              </div>

              <div className="pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px] text-zinc-600">
                <div>
                  <span className="font-semibold text-zinc-900">{g.citizen_name}</span>
                  <span className="mx-1.5 font-mono">({formatNum(g.citizen_phone)})</span>
                  {g.attachments && g.attachments.length > 0 && (
                    <span className="inline-flex items-center gap-1 ml-1 text-police-700 font-semibold">
                      <FileText className="w-3 h-3" aria-hidden="true" />
                      {formatNum(g.attachments.length)} {language === 'ne' ? 'फाइल' : 'file'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openDetail(g)}
                  className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-semibold transition"
                >
                  {canManage
                    ? language === 'ne'
                      ? 'सम्बोधन / जस्टिफिकेसन'
                      : 'Review & Justify'
                    : language === 'ne'
                    ? 'विवरण हेर्नुहोस्'
                    : 'View Details'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Grievance Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-grievance-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-police-50">
              <h2 id="create-grievance-title" className="text-sm font-bold text-police-950">
                {language === 'ne' ? 'नयाँ गुनासो तथा जिस्ट दर्ता' : 'Register Grievance & Key Gist'}
              </h2>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-zinc-600 hover:text-zinc-900 rounded"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-3.5 text-xs max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cg-name" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सेवाग्राहीको नाम *' : 'Citizen Name *'}
                  </label>
                  <input
                    id="cg-name"
                    type="text"
                    required
                    value={createForm.citizen_name}
                    onChange={(e) => setCreateForm({ ...createForm, citizen_name: e.target.value })}
                    className="w-full border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="cg-phone" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'मोबाइल नं. *' : 'Mobile No. *'}
                  </label>
                  <input
                    id="cg-phone"
                    type="text"
                    required
                    value={createForm.citizen_phone}
                    onChange={(e) => setCreateForm({ ...createForm, citizen_phone: e.target.value })}
                    className="w-full border border-zinc-300 rounded px-2.5 py-1.5 font-mono text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cg-sn" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्बन्धित दर्ता क्र.सं. (ऐच्छिक)' : 'Linked Visitor S.N. (Optional)'}
                  </label>
                  <input
                    id="cg-sn"
                    type="text"
                    placeholder={language === 'ne' ? 'उदा: 12' : 'e.g. 12'}
                    value={createForm.visitor_register_id}
                    onChange={(e) => setCreateForm({ ...createForm, visitor_register_id: e.target.value })}
                    className="w-full border border-zinc-300 rounded px-2.5 py-1.5 font-mono text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="cg-dept" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्बन्धित शाखा' : 'Concerned Branch'}
                  </label>
                  <select
                    id="cg-dept"
                    value={createForm.concerned_department}
                    onChange={(e) => setCreateForm({ ...createForm, concerned_department: e.target.value })}
                    className="w-full border border-zinc-300 rounded px-2.5 py-1.5 bg-white text-zinc-900"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name_ne}>
                        {language === 'ne' ? d.name_ne : d.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cg-mode" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'गुनासोको माध्यम' : 'Submission Mode'}
                  </label>
                  <select
                    id="cg-mode"
                    value={createForm.submission_mode}
                    onChange={(e) => setCreateForm({ ...createForm, submission_mode: e.target.value as any })}
                    className="w-full border border-zinc-300 rounded px-2.5 py-1.5 bg-white text-zinc-900"
                  >
                    <option value="written">{language === 'ne' ? 'लिखित निवेदन / पत्र' : 'Written Letter'}</option>
                    <option value="verbal">{language === 'ne' ? 'मौखिक गुनासो' : 'Verbal Complaint'}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cg-gist-cat" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'मुख्य बुँदा / जिस्ट वर्ग *' : 'Key Gist Category *'}
                  </label>
                  <select
                    id="cg-gist-cat"
                    value={createForm.gist_category}
                    onChange={(e) => setCreateForm({ ...createForm, gist_category: e.target.value })}
                    className="w-full border border-zinc-300 rounded px-2.5 py-1.5 bg-white text-zinc-900 font-semibold"
                  >
                    {(categories.length > 0
                      ? categories
                      : [
                          { code: 'काम ढिलो भयो', label_ne: 'काम ढिलो भयो', label_en: 'Service Delayed' },
                          { code: 'गर्नुपर्ने काम गरेन', label_ne: 'गर्नुपर्ने काम गरेन', label_en: 'Refusal to Perform Duty' },
                          { code: 'अनावश्यक दुःख दियो', label_ne: 'अनावश्यक दुःख दियो', label_en: 'Unnecessary Harassment' },
                          { code: 'घुस / अनुचित लाभ माग्यो', label_ne: 'घुस / अनुचित लाभ माग्यो', label_en: 'Bribe Demanded' },
                        ]
                    ).map((c) => (
                      <option key={c.code} value={c.code}>
                        {language === 'ne' ? c.label_ne : c.label_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cg-summary" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'एक-लाइन मुख्य जिस्ट (Short Gist Summary) *' : 'Concise 1-Line Gist Summary *'}
                </label>
                <input
                  id="cg-summary"
                  type="text"
                  required
                  placeholder={language === 'ne' ? 'उदा: १ घण्टाको काममा ३ दिन झुलाइयो / मुचुल्का नउठाइएको' : 'Concise summary of the core grievance'}
                  value={createForm.gist_summary}
                  onChange={(e) => setCreateForm({ ...createForm, gist_summary: e.target.value })}
                  className="w-full border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900"
                />
              </div>

              <div>
                <label htmlFor="cg-narrative" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'विस्तृत विवरण (ऐच्छिक)' : 'Full Narrative (Optional)'}
                </label>
                <textarea
                  id="cg-narrative"
                  rows={3}
                  value={createForm.full_narrative}
                  onChange={(e) => setCreateForm({ ...createForm, full_narrative: e.target.value })}
                  className="w-full border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900 resize-none"
                />
              </div>

              {canUpload && (
                <div className="p-3 bg-police-50 border border-police-200 rounded">
                  <label htmlFor="cg-file" className="block font-semibold text-police-950 mb-1 flex items-center gap-1.5">
                    <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{language === 'ne' ? 'लिखित गुनासो पत्र / प्रमाण अपलोड (PDF/फोटो)' : 'Upload Written Letter / Evidence'}</span>
                  </label>
                  <input
                    id="cg-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                    onChange={(e) => setCreateFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-zinc-700"
                  />
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50 font-medium"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-semibold"
                >
                  {submitting ? (language === 'ne' ? 'सुरक्षित हुँदै...' : 'Saving...') : t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review & Justification Modal */}
      {selectedGrievance && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-grievance-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-police-50">
              <div>
                <span className="font-mono text-[11px] font-bold text-police-700">{selectedGrievance.grievance_code}</span>
                <h2 id="review-grievance-title" className="text-sm font-bold text-police-950">
                  {selectedGrievance.citizen_name} ({selectedGrievance.gist_category})
                </h2>
              </div>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setSelectedGrievance(null)}
                className="p-1 text-zinc-600 hover:text-zinc-900 rounded"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="p-5 space-y-3.5 text-xs max-h-[80vh] overflow-y-auto">
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded space-y-1">
                <div className="font-semibold text-zinc-900">{selectedGrievance.gist_summary}</div>
                {selectedGrievance.full_narrative && (
                  <p className="text-zinc-700 leading-relaxed">{selectedGrievance.full_narrative}</p>
                )}
              </div>

              {selectedGrievance.attachments && selectedGrievance.attachments.length > 0 && (
                <div className="space-y-1.5">
                  <span className="font-semibold text-zinc-800 block">
                    {language === 'ne' ? 'संलग्न लिखित पत्र / कागजात:' : 'Attached Written Documents:'}
                  </span>
                  {selectedGrievance.attachments.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => downloadAttachment(att.id, att.original_filename).catch((err) => showToast(err.message || 'Download failed', 'error'))}
                      className="w-full flex items-center justify-between p-2 rounded border border-police-200 bg-police-50 hover:bg-police-100 text-police-900 font-medium text-left"
                    >
                      <span className="truncate">{att.original_filename}</span>
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label htmlFor="rg-status" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'गुनासो स्थिति' : 'Grievance Status'}
                </label>
                <select
                  id="rg-status"
                  disabled={!canManage}
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full border border-zinc-300 rounded px-2.5 py-1.5 bg-white text-zinc-900 font-medium"
                >
                  <option value="open">{language === 'ne' ? 'नयाँ गुनासो (Open)' : 'Open'}</option>
                  <option value="under_review">{language === 'ne' ? 'छानबिनमा (Under Review)' : 'Under Review'}</option>
                  <option value="resolved">{language === 'ne' ? 'समाधान भएको (Resolved)' : 'Resolved'}</option>
                  <option value="justified_closed">
                    {language === 'ne' ? 'जस्टिफिकेसन सहित बन्द (Justified & Closed)' : 'Justified & Closed'}
                  </option>
                </select>
              </div>

              <div>
                <label htmlFor="rg-justification" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne'
                    ? 'कार्यालयको जस्टिफिकेसन / स्पष्टीकरण (Office Justification)'
                    : 'Office Justification (e.g., for Ineligible / Delay Explanation)'}
                </label>
                <textarea
                  id="rg-justification"
                  rows={3}
                  disabled={!canManage}
                  value={editJustification}
                  onChange={(e) => setEditJustification(e.target.value)}
                  placeholder={language === 'ne' ? 'नहुनुपर्ने काम वा ढिलाइको कारण स्पष्ट लेख्नुहोस्...' : 'Enter official justification...'}
                  className="w-full border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900 resize-none"
                />
              </div>

              <div>
                <label htmlFor="rg-notes" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'कारबाही / समाधान टिप्पणी' : 'Resolution Action Notes'}
                </label>
                <textarea
                  id="rg-notes"
                  rows={2}
                  disabled={!canManage}
                  value={editResolutionNotes}
                  onChange={(e) => setEditResolutionNotes(e.target.value)}
                  className="w-full border border-zinc-300 rounded px-2.5 py-1.5 text-zinc-900 resize-none"
                />
              </div>

              {canManage && canUpload && (
                <div>
                  <label htmlFor="rg-file" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'थप कागजात संलग्न गर्नुहोस्' : 'Attach Additional Document'}
                  </label>
                  <input
                    id="rg-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                    onChange={(e) => setModalUploadFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-zinc-700"
                  />
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setSelectedGrievance(null)}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50 font-medium"
                >
                  {t('action_close')}
                </button>
                {canManage && (
                  <button
                    type="submit"
                    disabled={savingUpdate}
                    className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-semibold"
                  >
                    {savingUpdate ? (language === 'ne' ? 'सुरक्षित हुँदै...' : 'Saving...') : t('action_save')}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
