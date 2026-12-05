import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  CheckCircle,
  ArrowRight,
  Save,
  Check,
  Repeat,
  FileUp,
  MessageSquareWarning,
  Link2,
  Printer,
} from 'lucide-react';
import { getCurrentDateBsFormatted, getCurrentTime } from '../lib/nepaliDate';
import { NepaliDatePicker, TimePickerField } from '../components/common/DateTimePickers';
import { PrintSlip, printVisitorSlipNow } from '../components/common/PrintSlip';
import {
  createVisitor,
  fetchAISuggestions,
  fetchDepartments,
  fetchOffices,
  lookupPreviousVisitors,
  uploadAttachment,
  createGrievance,
} from '../lib/api';
import { AISuggestionResponse, Department, Office, VisitorEntry } from '../lib/types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useStationConfig } from '../context/StationConfigContext';
import { NavTab } from '../components/layout/Sidebar';

interface VisitorRegistrationProps {
  onNavigate: (tab: NavTab) => void;
}

export const VisitorRegistration: React.FC<VisitorRegistrationProps> = ({ onNavigate }) => {
  const { language, t, formatNum } = useLanguage();
  const { user, hasPermission } = useAuth();
  const { stationConfig } = useStationConfig();
  const canUpload = hasPermission('can_upload_files');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [registeredVisitor, setRegisteredVisitor] = useState<VisitorEntry | null>(null);

  const initialOutcome = stationConfig.defaultStatus === 'प्रक्रियामा' ? 'in_progress' : 'completed';

  const [formData, setFormData] = useState({
    arrival_date_bs: getCurrentDateBsFormatted(),
    arrival_time: getCurrentTime(),
    visitor_name: '',
    address: '',
    mobile_number: '',
    vehicle_used: '-',
    work_description: '',
    concerned_department: 'प्रशासन शाखा',
    concerned_officer: 'प्रशासन अधिकृत',
    work_status: stationConfig.defaultStatus || 'काम भएको',
    outcome_category: initialOutcome as 'completed' | 'ineligible_closed' | 'legitimate_pending' | 'in_progress',
    ineligible_reason: '',
    gate_action: 'none' as 'none' | 'immediate_return' | 'scheduled_followup',
    workflow_type: 'general_service',
    expected_days: 2,
    delay_reason: '-',
    follow_up_date_bs: '-',
    follow_up_progress: '-',
    remarks: '-',
    office_id: user?.office_id || '',
    parent_visit_id: '',
  });

  // Repeat visitor detection
  const [previousMatches, setPreviousMatches] = useState<any[]>([]);
  const [linkedParent, setLinkedParent] = useState<any | null>(null);

  // Attachment & Optional Grievance
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [docCategory, setDocCategory] = useState('application');
  const [attachGrievance, setAttachGrievance] = useState(false);
  const [grievanceMode, setGrievanceMode] = useState<'written' | 'verbal'>('written');
  const [grievanceGistCategory, setGrievanceGistCategory] = useState('काम ढिलो भयो');
  const [grievanceGistSummary, setGrievanceGistSummary] = useState('');
  const [grievanceLetterFile, setGrievanceLetterFile] = useState<File | null>(null);

  const [aiSuggestions, setAiSuggestions] = useState<AISuggestionResponse | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadMeta = async () => {
      const [deptList, officeData] = await Promise.all([fetchDepartments(), fetchOffices()]);
      setDepartments(deptList);
      setOffices(officeData.offices || []);
      if (deptList.length > 0 && !formData.concerned_department) {
        setFormData((prev) => ({ ...prev, concerned_department: deptList[0].name_ne }));
      }
      if (!formData.office_id && officeData.offices?.length > 0) {
        const district = officeData.offices.find((o) => o.office_type === 'district') || officeData.offices[0];
        setFormData((prev) => ({ ...prev, office_id: district.id }));
      }
    };
    loadMeta();
  }, []);

  // Repeat visitor lookup by mobile or name
  useEffect(() => {
    const mobileClean = formData.mobile_number.trim();
    const nameClean = formData.visitor_name.trim();
    if (mobileClean.length < 4 && nameClean.length < 3) {
      setPreviousMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      const matches = await lookupPreviousVisitors(
        mobileClean.length >= 4 ? mobileClean : undefined,
        nameClean.length >= 3 ? nameClean : undefined
      );
      setPreviousMatches(matches);
    }, 350);
    return () => clearTimeout(timer);
  }, [formData.mobile_number, formData.visitor_name]);

  // Live AI semantic recommendation
  useEffect(() => {
    if (!formData.work_description || formData.work_description.trim().length < 4) {
      setAiSuggestions(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsAiLoading(true);
      const res = await fetchAISuggestions(formData.work_description);
      setAiSuggestions(res);
      setIsAiLoading(false);
    }, 350);

    return () => clearTimeout(timer);
  }, [formData.work_description]);

  const handleLinkPreviousVisit = (prev: any) => {
    setLinkedParent(prev);
    setFormData((f) => ({
      ...f,
      visitor_name: prev.visitor_name || f.visitor_name,
      address: prev.address || f.address,
      mobile_number: prev.mobile_number || f.mobile_number,
      concerned_department: prev.concerned_department || f.concerned_department,
      concerned_officer: prev.concerned_officer || f.concerned_officer,
      work_description: f.work_description || `${prev.work_description} (फलो-अप)`,
      parent_visit_id: prev.id,
    }));
  };

  const handleOutcomeSelect = (outcome: 'completed' | 'ineligible_closed' | 'legitimate_pending' | 'in_progress') => {
    let status = 'काम भएको';
    let gateAction: 'none' | 'immediate_return' | 'scheduled_followup' = 'none';
    if (outcome === 'ineligible_closed') {
      status = 'काम नभएको';
    } else if (outcome === 'legitimate_pending') {
      status = 'काम नभएको';
      gateAction = 'scheduled_followup';
    } else if (outcome === 'in_progress') {
      status = 'प्रक्रियामा';
      gateAction = 'scheduled_followup';
    }
    setFormData((prev) => ({
      ...prev,
      outcome_category: outcome,
      work_status: status,
      gate_action: gateAction,
    }));
  };

  const handleApplyAISuggestion = () => {
    if (aiSuggestions) {
      setFormData((prev) => ({
        ...prev,
        concerned_department: aiSuggestions.recommendedDepartment,
        concerned_officer: aiSuggestions.recommendedOfficer || '-',
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!formData.visitor_name.trim() || !formData.mobile_number.trim() || !formData.work_description.trim()) {
      setErrorMessage(
        language === 'ne'
          ? 'कृपया सेवाग्राहीको नाम, मोबाइल नम्बर र कामको विवरण अनिवार्य रूपमा भर्नुहोस्।'
          : 'Please provide Visitor Name, Mobile Number, and Purpose of Visit.'
      );
      return;
    }

    if (formData.outcome_category === 'ineligible_closed' && !formData.ineligible_reason.trim()) {
      setErrorMessage(
        language === 'ne'
          ? 'नहुनुपर्ने काम भनी बन्द गर्दा स्पष्ट कारण उल्लेख गर्नु अनिवार्य छ।'
          : 'Please specify the reason when closing as Ineligible / Out of Jurisdiction.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const matchedDept = departments.find((d) => d.name_ne === formData.concerned_department);
      const res = await createVisitor({
        ...formData,
        department_id: matchedDept?.id,
        office_id: formData.office_id || undefined,
        parent_visit_id: formData.parent_visit_id || undefined,
        expected_days:
          formData.outcome_category === 'legitimate_pending' || formData.outcome_category === 'in_progress'
            ? Number(formData.expected_days) || 2
            : undefined,
      });

      const createdId = res.record?.id;
      if (createdId && attachedFile) {
        await uploadAttachment('visitor_register', createdId, attachedFile, docCategory);
      }

      if (createdId && attachGrievance && grievanceGistSummary.trim()) {
        const grievRes = await createGrievance({
          visitor_register_id: createdId,
          department_id: matchedDept?.id,
          concerned_department: formData.concerned_department,
          citizen_name: formData.visitor_name,
          citizen_phone: formData.mobile_number,
          submission_mode: grievanceMode,
          gist_category: grievanceGistCategory,
          gist_summary: grievanceGistSummary,
        });
        if (grievRes.grievance?.id && grievanceLetterFile) {
          await uploadAttachment(
            'grievance',
            grievRes.grievance.id,
            grievanceLetterFile,
            'written_complaint',
            `गुनासो जिस्ट: ${grievanceGistCategory}`
          );
        }
      }

      if (res?.entry) {
        setRegisteredVisitor(res.entry);
      }
      setSuccessMessage(
        res.message ||
          (language === 'ne' ? 'सेवाग्राही दर्ता सफलतापूर्वक सम्पन्न भयो।' : 'Visitor registered successfully.')
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'दर्ता गर्न सकिएन');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 font-sans">
      <div className="pb-3 border-b border-zinc-200 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-police-700" aria-hidden="true" />
            <span>{t('reg_title')}</span>
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">{t('reg_subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('visitors')}
          className="text-xs font-semibold text-police-700 hover:text-police-950 transition flex items-center gap-1"
        >
          <span>{t('reg_view_ledger')}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs font-semibold no-print">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {registeredVisitor && (
              <button
                type="button"
                onClick={() => printVisitorSlipNow()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'ne' ? 'प्रवेश रसिद प्रिन्ट' : 'Print Gate Pass Slip'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('visitors')}
              className="px-3 py-1.5 rounded bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-950 font-semibold"
            >
              {language === 'ne' ? 'दर्ता पुस्तिका हेर्नुहोस्' : 'Open Register'}
            </button>
          </div>
        </div>
      )}

      <PrintSlip visitor={registeredVisitor} />

      {errorMessage && (
        <div className="bg-crimson-50 border border-crimson-200 text-crimson-800 px-4 py-2.5 rounded-lg text-xs font-semibold">
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Form */}
        <div className="lg:col-span-7 bg-white p-5 rounded-lg border border-police-200 shadow-xs">
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Office & Arrival Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-police-50/70 rounded-md border border-police-200">
              {offices.length > 1 && (
                <div>
                  <label htmlFor="reg-office" className="block text-[11px] font-semibold text-police-950 mb-1">
                    {language === 'ne' ? 'कार्यालय इकाई' : 'Office Unit'}
                  </label>
                  <select
                    id="reg-office"
                    value={formData.office_id}
                    onChange={(e) => setFormData({ ...formData, office_id: e.target.value })}
                    className="w-full text-xs border border-zinc-300 rounded p-1.5 bg-white text-zinc-900"
                  >
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {language === 'ne' ? o.name_ne : o.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="reg-date-bs" className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  {t('col_2_arrival')} (BS) *
                </label>
                <NepaliDatePicker
                  id="reg-date-bs"
                  value={formData.arrival_date_bs}
                  onChange={(val) => setFormData((prev) => ({ ...prev, arrival_date_bs: val }))}
                  required
                />
              </div>

              <div>
                <label htmlFor="reg-time" className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  {language === 'ne' ? 'आएको समय *' : 'Arrival Time *'}
                </label>
                <TimePickerField
                  id="reg-time"
                  value={formData.arrival_time}
                  onChange={(val) => setFormData((prev) => ({ ...prev, arrival_time: val }))}
                  required
                />
              </div>
            </div>

            {/* Linked Repeat Visit Banner */}
            {linkedParent && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-md flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-bold text-amber-950">
                      {language === 'ne'
                        ? `पुनः फलो-अप आगमन जोडिएको (क्र.सं. ${formatNum(linkedParent.sn)})`
                        : `Linked as Repeat Follow-up to S.N. ${linkedParent.sn}`}
                    </div>
                    <div className="text-[11px] text-amber-900">{linkedParent.work_description}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLinkedParent(null);
                    setFormData((f) => ({ ...f, parent_visit_id: '' }));
                  }}
                  className="text-[11px] underline font-semibold text-amber-950"
                >
                  {language === 'ne' ? 'हटाउनुहोस्' : 'Unlink'}
                </button>
              </div>
            )}

            {/* Citizen Info */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                    {t('col_4_name')} *
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={formData.visitor_name}
                    onChange={(e) => setFormData({ ...formData, visitor_name: e.target.value })}
                    placeholder={language === 'ne' ? 'सेवाग्राहीको पूरा नाम' : 'Visitor full name'}
                    className="w-full text-xs border border-zinc-300 rounded p-2 text-zinc-900"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="reg-mobile" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                    {t('col_6_mobile')} *
                  </label>
                  <input
                    id="reg-mobile"
                    type="text"
                    value={formData.mobile_number}
                    onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                    placeholder="98XXXXXXXX"
                    className="w-full text-xs border border-zinc-300 rounded p-2 font-mono text-zinc-900"
                    required
                  />
                </div>
              </div>

              {/* Repeat Visitor Suggestions */}
              {!linkedParent && previousMatches.length > 0 && (
                <div className="p-2.5 bg-police-50 border border-police-200 rounded-md space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-police-900">
                    <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {language === 'ne'
                        ? 'यो सेवाग्राहीको अघिल्लो दर्ता भेटियो (के त्यही पुरानै कामको फलो-अप हो?)'
                        : 'Previous visit found for this citizen (Link as repeat follow-up?)'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {previousMatches.slice(0, 3).map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 bg-white p-2 rounded border border-police-200"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-police-800">#{formatNum(m.sn)}</span>{' '}
                          <span className="font-semibold text-zinc-900">{m.visitor_name}</span>{' '}
                          <span className="text-[11px] text-zinc-600">({m.work_status})</span>
                          <p className="text-[11px] text-zinc-600 truncate">{m.work_description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleLinkPreviousVisit(m)}
                          className="px-2.5 py-1 rounded bg-police-700 hover:bg-police-800 text-white text-[11px] font-semibold shrink-0"
                        >
                          {language === 'ne' ? 'फलो-अप जोड्नुहोस्' : 'Link Repeat'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-address" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                    {t('col_5_address')} *
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder={language === 'ne' ? 'जिल्ला / पालिका / वडा' : 'District / Municipality / Ward'}
                    className="w-full text-xs border border-zinc-300 rounded p-2 text-zinc-900"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="reg-vehicle" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                    {t('col_7_vehicle')}
                  </label>
                  <input
                    id="reg-vehicle"
                    type="text"
                    value={formData.vehicle_used}
                    onChange={(e) => setFormData({ ...formData, vehicle_used: e.target.value })}
                    placeholder={language === 'ne' ? 'पैदल वा सवारी नं.' : 'On Foot or Vehicle Plate'}
                    className="w-full text-xs border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
              </div>
            </div>

            {/* Work Purpose */}
            <div className="pt-2 border-t border-zinc-100">
              <label htmlFor="reg-purpose" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                {t('col_8_purpose')} *
              </label>
              <textarea
                id="reg-purpose"
                rows={3}
                value={formData.work_description}
                onChange={(e) => setFormData({ ...formData, work_description: e.target.value })}
                placeholder={
                  language === 'ne'
                    ? 'सेवाग्राहीको काम, जाहेरी दर्ता, मुचुल्का वा उजुरीको विवरण लेख्नुहोस्...'
                    : 'Describe citizen service purpose, FIR registration, field verification, or request...'
                }
                className="w-full text-xs border border-zinc-300 rounded p-2.5 leading-relaxed resize-none text-zinc-900"
                required
              />
            </div>

            {/* Dynamic Department & Officer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-dept" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                  {t('col_9_dept')} *
                </label>
                {departments.length > 0 ? (
                  <select
                    id="reg-dept"
                    value={formData.concerned_department}
                    onChange={(e) => setFormData({ ...formData, concerned_department: e.target.value })}
                    className="w-full text-xs border border-zinc-300 rounded p-2 bg-white font-medium text-zinc-900"
                    required
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name_ne}>
                        {d.hierarchy_level && d.hierarchy_level > 1 ? '↳ ' : ''}
                        {language === 'ne' ? d.name_ne : d.name_en}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="reg-dept"
                    type="text"
                    value={formData.concerned_department}
                    onChange={(e) => setFormData({ ...formData, concerned_department: e.target.value })}
                    className="w-full text-xs border border-zinc-300 rounded p-2 font-medium text-zinc-900"
                    required
                  />
                )}
              </div>

              <div>
                <label htmlFor="reg-officer" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'सम्बन्धित अधिकारी (Officer)' : 'Concerned Officer'}
                </label>
                <input
                  id="reg-officer"
                  type="text"
                  value={formData.concerned_officer}
                  onChange={(e) => setFormData({ ...formData, concerned_officer: e.target.value })}
                  className="w-full text-xs border border-zinc-300 rounded p-2 text-zinc-900"
                />
              </div>
            </div>

            {/* Work Outcome Classification (Audio 2 Logic) */}
            <div className="pt-2 border-t border-zinc-200 space-y-3">
              <div>
                <span className="block text-[11px] font-bold text-police-950 mb-1.5">
                  {language === 'ne'
                    ? '१०. कार्य परिणाम वर्गीकरण (Service Outcome Classification)'
                    : '10. Service Outcome Classification'}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {
                      id: 'completed',
                      ne: 'काम भएर फर्क्यो (सम्पन्न)',
                      en: 'Work Completed',
                    },
                    {
                      id: 'legitimate_pending',
                      ne: 'हुनुपर्ने काम बाँकी (फलो-अप/फिर्ता)',
                      en: 'Legitimate Work Pending',
                    },
                    {
                      id: 'in_progress',
                      ne: 'अनुसन्धान / प्रक्रियामा (जाहेरी/मुचुल्का)',
                      en: 'In Progress / Investigation',
                    },
                    {
                      id: 'ineligible_closed',
                      ne: 'नहुनुपर्ने काम (कारण सहित बन्द)',
                      en: 'Ineligible / Closed with Reason',
                    },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => handleOutcomeSelect(opt.id as any)}
                      className={`p-2 rounded border text-left text-[11px] font-semibold transition ${
                        formData.outcome_category === opt.id
                          ? 'bg-police-700 text-white border-police-800 shadow-xs'
                          : 'bg-white text-zinc-800 border-zinc-300 hover:bg-police-50'
                      }`}
                    >
                      {language === 'ne' ? opt.ne : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              {formData.outcome_category === 'ineligible_closed' && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-md space-y-2">
                  <label htmlFor="reg-ineligible" className="block text-[11px] font-bold text-rose-900">
                    {language === 'ne'
                      ? 'नहुनुपर्ने काम हुनुको स्पष्ट कारण / क्षेत्राधिकार विवरण *'
                      : 'Ineligible / Rejection Justification *'}
                  </label>
                  <textarea
                    id="reg-ineligible"
                    rows={2}
                    required
                    value={formData.ineligible_reason}
                    onChange={(e) => setFormData({ ...formData, ineligible_reason: e.target.value })}
                    placeholder={
                      language === 'ne'
                        ? 'उदा: प्रहरी क्षेत्राधिकार बाहिरको देवानी जग्गा विवाद, मालपोत वा अदालत जानुपर्ने...'
                        : 'e.g. Outside police jurisdiction, civil matter...'
                    }
                    className="w-full text-xs border border-rose-300 rounded p-2 bg-white text-zinc-900 resize-none"
                  />
                </div>
              )}

              {(formData.outcome_category === 'legitimate_pending' ||
                formData.outcome_category === 'in_progress') && (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-md space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="reg-gate-action" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                        {language === 'ne' ? 'तत्काल गेट कारबाही (Gate Action)' : 'Gate Desk Action'}
                      </label>
                      <select
                        id="reg-gate-action"
                        value={formData.gate_action}
                        onChange={(e) => setFormData({ ...formData, gate_action: e.target.value as any })}
                        className="w-full text-xs border border-zinc-300 rounded p-1.5 bg-white text-zinc-900"
                      >
                        <option value="immediate_return">
                          {language === 'ne'
                            ? 'गेटैबाट तत्काल शाखामा पठाई काम गराउने'
                            : 'Immediate Return to Branch for Same-Day Resolution'}
                        </option>
                        <option value="scheduled_followup">
                          {language === 'ne'
                            ? 'समय लाग्ने भएकाले फलो-अप मिति तोक्ने'
                            : 'Schedule Multi-Day Follow-up'}
                        </option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="reg-wf-type" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                        {language === 'ne' ? 'प्रक्रिया प्रकार (Workflow)' : 'Police Workflow Type'}
                      </label>
                      <select
                        id="reg-wf-type"
                        value={formData.workflow_type}
                        onChange={(e) => setFormData({ ...formData, workflow_type: e.target.value })}
                        className="w-full text-xs border border-zinc-300 rounded p-1.5 bg-white text-zinc-900"
                      >
                        <option value="general_service">{language === 'ne' ? 'सामान्य सेवा' : 'General Service'}</option>
                        <option value="jaheri_darta">{language === 'ne' ? 'जाहेरी दर्ता / उजुरी' : 'FIR / Complaint Registration'}</option>
                        <option value="muchulka_field">{language === 'ne' ? 'स्थलगत मुचुल्का (१-३ दिन)' : 'Field Muchulka (1-3 Days)'}</option>
                        <option value="investigation">{language === 'ne' ? 'अनुसन्धान फलो-अप' : 'Ongoing Investigation'}</option>
                        <option value="recommendation">{language === 'ne' ? 'सिफारिस / प्रमाणीकरण' : 'Verification / Recommendation'}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="reg-delay-reason" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                        {t('col_11_delay_reason')}
                      </label>
                      <input
                        id="reg-delay-reason"
                        type="text"
                        value={formData.delay_reason}
                        onChange={(e) => setFormData({ ...formData, delay_reason: e.target.value })}
                        className="w-full text-xs border border-zinc-300 rounded p-1.5 bg-white text-zinc-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-fdate" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                        {t('col_12_next_date')}
                      </label>
                      <NepaliDatePicker
                        id="reg-fdate"
                        value={formData.follow_up_date_bs}
                        onChange={(val) => setFormData((prev) => ({ ...prev, follow_up_date_bs: val }))}
                        allowClear
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-exp-days" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                        {language === 'ne' ? 'अपेक्षित दिन (Target Days)' : 'Expected Days'}
                      </label>
                      <input
                        id="reg-exp-days"
                        type="number"
                        min={1}
                        max={60}
                        value={formData.expected_days}
                        onChange={(e) => setFormData({ ...formData, expected_days: Number(e.target.value) })}
                        className="w-full text-xs border border-zinc-300 rounded p-1.5 bg-white font-mono text-zinc-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="reg-remarks" className="block text-[11px] font-semibold text-zinc-800 mb-1">
                  {t('col_14_remarks')}
                </label>
                <input
                  id="reg-remarks"
                  type="text"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full text-xs border border-zinc-300 rounded p-2 text-zinc-900"
                />
              </div>
            </div>

            {/* File Upload Section */}
            {canUpload && (
              <div className="p-3 bg-police-50 border border-police-200 rounded-md space-y-2">
                <div className="flex items-center gap-1.5 font-bold text-police-950">
                  <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'ne' ? 'कागजात / निवेदन अपलोड स्पेस' : 'Supporting Document Upload Space'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label={language === 'ne' ? 'कागजातको प्रकार' : 'Document Category'}
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className="text-xs border border-zinc-300 rounded px-2 py-1.5 bg-white text-zinc-900"
                  >
                    <option value="application">{language === 'ne' ? 'निवेदन / सिफारिस पत्र' : 'Application / Letter'}</option>
                    <option value="muchulka">{language === 'ne' ? 'सर्जमिन मुचुल्का' : 'Field Muchulka'}</option>
                    <option value="written_complaint">{language === 'ne' ? 'लिखित उजुरी / जाहेरी' : 'Written Complaint'}</option>
                    <option value="identity">{language === 'ne' ? 'परिचय पत्र' : 'Identity Document'}</option>
                    <option value="evidence">{language === 'ne' ? 'प्रमाण कागजात' : 'Supporting Evidence'}</option>
                  </select>
                  <input
                    type="file"
                    aria-label={language === 'ne' ? 'फाइल छान्नुहोस्' : 'Choose document file'}
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                    onChange={(e) => setAttachedFile(e.target.files?.[0] || null)}
                    className="text-xs text-zinc-700"
                  />
                </div>
              </div>
            )}

            {/* Optional Grievance Gist Toggle */}
            <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-md space-y-2.5">
              <label className="flex items-center gap-2 font-bold text-zinc-900">
                <input
                  type="checkbox"
                  checked={attachGrievance}
                  onChange={(e) => setAttachGrievance(e.target.checked)}
                  className="w-4 h-4 rounded border-zinc-400 text-police-700"
                />
                <MessageSquareWarning className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>
                  {language === 'ne'
                    ? 'सेवाग्राहीको गुनासो पनि सँगै दर्ता गर्नुहोस् (लिखित पत्र / मुख्य जिस्ट)'
                    : 'Also attach Citizen Grievance (Written Letter / Key Gist)'}
                </span>
              </label>

              {attachGrievance && (
                <div className="space-y-2 pt-2 border-t border-zinc-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      aria-label={language === 'ne' ? 'गुनासो माध्यम' : 'Grievance mode'}
                      value={grievanceMode}
                      onChange={(e) => setGrievanceMode(e.target.value as any)}
                      className="text-xs border border-zinc-300 rounded px-2 py-1.5 bg-white text-zinc-900"
                    >
                      <option value="written">{language === 'ne' ? 'लिखित गुनासो पत्र' : 'Written Letter'}</option>
                      <option value="verbal">{language === 'ne' ? 'मौखिक गुनासो' : 'Verbal Complaint'}</option>
                    </select>
                    <select
                      aria-label={language === 'ne' ? 'गुनासो जिस्ट वर्ग' : 'Grievance gist category'}
                      value={grievanceGistCategory}
                      onChange={(e) => setGrievanceGistCategory(e.target.value)}
                      className="text-xs border border-zinc-300 rounded px-2 py-1.5 bg-white text-zinc-900 font-semibold"
                    >
                      <option value="काम ढिलो भयो">काम ढिलो भयो (Service Delay)</option>
                      <option value="गर्नुपर्ने काम गरेन">गर्नुपर्ने काम पनि गरेन (Refusal of Duty)</option>
                      <option value="अनावश्यक दुःख दियो">अनावश्यक दुःख दियो (Harassment)</option>
                      <option value="घुस / अनुचित लाभ माग्यो">घुस / अनुचित लाभ माग्यो (Bribery)</option>
                      <option value="कागजात / प्रक्रियागत अन्योल">कागजात वा प्रक्रियागत अन्योल</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={grievanceGistSummary}
                    onChange={(e) => setGrievanceGistSummary(e.target.value)}
                    placeholder={
                      language === 'ne'
                        ? 'गुनासोको मुख्य जिस्ट संक्षिप्तमा लेख्नुहोस्...'
                        : 'Concise 1-line summary of the grievance gist...'
                    }
                    className="w-full text-xs border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  />
                  {canUpload && (
                    <input
                      type="file"
                      aria-label={language === 'ne' ? 'लिखित गुनासो फाइल' : 'Upload written grievance letter'}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                      onChange={(e) => setGrievanceLetterFile(e.target.files?.[0] || null)}
                      className="text-xs text-zinc-700"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-zinc-200">
              <button
                type="button"
                onClick={() => onNavigate('visitors')}
                className="px-3.5 py-2 border border-zinc-300 rounded-md text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition"
              >
                {t('action_cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white rounded-md text-xs font-semibold shadow-xs transition flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{submitting ? (language === 'ne' ? 'दर्ता हुँदैछ...' : 'Saving...') : t('reg_submit_btn')}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right AI Recommendation Panel */}
        <div className="lg:col-span-5 bg-white p-5 rounded-lg border border-police-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-police-100">
            <span className="text-xs font-bold text-police-950">{t('reg_ai_precedent_title')}</span>
            {isAiLoading && (
              <span className="text-[10px] text-police-700 font-mono">
                {language === 'ne' ? 'खोजिँदैछ...' : 'Searching...'}
              </span>
            )}
          </div>

          {aiSuggestions ? (
            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 bg-police-50/70 rounded-lg border border-police-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-police-800 font-semibold">
                    {language === 'ne' ? 'सिफारिस शाखा' : 'Recommended Branch'}
                  </span>
                  <span className="text-[10px] font-mono text-police-900 bg-police-200 px-1.5 py-0.5 rounded font-semibold">
                    {aiSuggestions.topConfidence} Confidence
                  </span>
                </div>

                <div className="font-bold text-police-950 text-sm">{aiSuggestions.recommendedDepartment}</div>

                {aiSuggestions.recommendedOfficer && (
                  <div className="text-[11px] text-police-800">
                    {language === 'ne' ? 'जिम्मेवार अधिकृत:' : 'Officer:'}{' '}
                    <span className="font-semibold text-zinc-900">{aiSuggestions.recommendedOfficer}</span>
                  </div>
                )}

                <p className="text-[11px] text-zinc-600 italic">"{aiSuggestions.summaryReason}"</p>

                <button
                  type="button"
                  onClick={handleApplyAISuggestion}
                  className="w-full mt-1.5 bg-white hover:bg-zinc-100 text-zinc-900 border border-zinc-300 text-xs font-semibold py-1.5 px-3 rounded transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{t('reg_fill_precedent')}</span>
                </button>
              </div>

              <div>
                <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider block mb-2">
                  {language === 'ne' ? 'विगतका समान नजिरहरू' : 'Historical Precedents'}
                </span>

                <div className="space-y-2">
                  {aiSuggestions.matches.slice(0, 3).map((m) => (
                    <div
                      key={m.id || m.sn}
                      className="p-2.5 rounded-md border border-zinc-200 bg-white space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-900">
                          #{formatNum(m.sn)} ({m.visitor_name})
                        </span>
                        <span className="text-[10px] font-mono text-zinc-600">
                          {m.similarity_percentage}% {language === 'ne' ? 'समानता' : 'match'}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-700 line-clamp-2">{m.work_description}</p>
                      <div className="flex items-center justify-between text-[10px] text-zinc-600 pt-1">
                        <span>{m.concerned_department}</span>
                        <span className="text-emerald-800 font-semibold">{m.work_status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-zinc-600 text-xs space-y-2">
              <p>{t('reg_ai_precedent_desc')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
