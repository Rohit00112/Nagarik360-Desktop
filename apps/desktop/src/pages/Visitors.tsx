import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Download,
  Printer,
  RefreshCw,
  Edit3,
  Lock,
  X,
  Maximize2,
  Minimize2,
  FileUp,
  MessageSquareWarning,
  MessageSquareHeart,
  ShieldCheck,
  Repeat,
  Clock,
} from 'lucide-react';
import { VisitorEntry, Office } from '../lib/types';
import {
  fetchVisitors,
  fetchVisitorDetails,
  updateVisitor,
  fetchOffices,
  createCorrectionRequest,
  uploadAttachment,
  downloadAttachment,
  createGrievance,
  createFeedback,
} from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStationConfig } from '../context/StationConfigContext';
import { NavTab } from '../components/layout/Sidebar';
import { NepaliDatePicker, TimePickerField } from '../components/common/DateTimePickers';
import { BsDateRangeFilter, DatePreset } from '../components/common/BsDateRangeFilter';
import { PaginationBar } from '../components/common/PaginationBar';
import { QueryErrorBanner } from '../components/common/QueryErrorBanner';
import { PrintSlip, printVisitorSlipNow } from '../components/common/PrintSlip';

interface VisitorsProps {
  onNavigate?: (tab: NavTab) => void;
}

export const Visitors: React.FC<VisitorsProps> = ({ onNavigate }) => {
  const { language, t, formatNum, formatDate } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const { stationConfig } = useStationConfig();
  const canUpload = hasPermission('can_upload_files');
  const canRequestCorrection = hasPermission('can_request_correction');

  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [offices, setOffices] = useState<Office[]>([]);
  const [officeFilter, setOfficeFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tableDensity, setTableDensity] = useState<'comfortable' | 'compact'>(
    stationConfig.tableDensity === 'compact' ? 'compact' : 'comfortable'
  );
  const [dateFilter, setDateFilter] = useState<{
    preset: DatePreset;
    dateFromBs: string;
    dateToBs: string;
    fiscalYearBs: string;
  }>({ preset: 'all', dateFromBs: '', dateToBs: '', fiscalYearBs: '' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  useEffect(() => {
    setTableDensity(stationConfig.tableDensity === 'compact' ? 'compact' : 'comfortable');
  }, [stationConfig.tableDensity]);

  const [sortField, setSortField] = useState<'sn' | 'arrival_date_bs' | 'visitor_name' | 'work_status'>('sn');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // Dossier Inspector Modal
  const [selectedVisitor, setSelectedVisitor] = useState<any | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierUploadFile, setDossierUploadFile] = useState<File | null>(null);
  const [dossierUploadCategory, setDossierUploadCategory] = useState('written_complaint');
  const [showQuickGrievance, setShowQuickGrievance] = useState(false);
  const [quickGrievMode, setQuickGrievMode] = useState<'written' | 'verbal'>('written');
  const [quickGrievCat, setQuickGrievCat] = useState('काम ढिलो भयो');
  const [quickGrievSummary, setQuickGrievSummary] = useState('');
  const [showQuickFeedback, setShowQuickFeedback] = useState(false);
  const [quickFbRating, setQuickFbRating] = useState(4);
  const [quickFbSpeed, setQuickFbSpeed] = useState('normal');
  const [quickFbComments, setQuickFbComments] = useState('');

  // Same-Day Direct Edit Modal
  const [editingVisitor, setEditingVisitor] = useState<VisitorEntry | null>(null);
  const [editFormData, setEditFormData] = useState({
    arrival_date_bs: '',
    arrival_time: '',
    visitor_name: '',
    address: '',
    mobile_number: '',
    work_description: '',
    work_status: 'काम भएको',
    delay_reason: '',
    follow_up_date_bs: '',
    follow_up_progress: '',
    remarks: '',
    concerned_department: '',
    concerned_officer: '',
  });

  // Post-Lock Authority Correction Request Modal
  const [correctionVisitor, setCorrectionVisitor] = useState<VisitorEntry | null>(null);
  const [corrForm, setCorrForm] = useState({
    arrival_date_bs: '',
    arrival_time: '',
    visitor_name: '',
    address: '',
    mobile_number: '',
    work_description: '',
    concerned_department: '',
    work_status: '',
    follow_up_date_bs: '',
    remarks: '',
    reason: '',
  });
  const [corrSubmitting, setCorrSubmitting] = useState(false);

  const loadVisitors = async () => {
    setLoading(true);
    const [data, officeRes] = await Promise.all([
      fetchVisitors(search, undefined, officeFilter, undefined, undefined, {
        dateFromBs: dateFilter.dateFromBs || undefined,
        dateToBs: dateFilter.dateToBs || undefined,
        fiscalYearBs: dateFilter.fiscalYearBs || undefined,
      }),
      fetchOffices(),
    ]);
    setLoadError(data.error || null);
    setVisitors(data.records || []);
    setOffices(officeRes.offices || []);
    setPage(1);
    setLoading(false);
  };

  useEffect(() => {
    loadVisitors();
  }, [search, officeFilter, dateFilter.dateFromBs, dateFilter.dateToBs, dateFilter.fiscalYearBs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedVisitor(null);
        setEditingVisitor(null);
        setCorrectionVisitor(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const openDossier = async (v: VisitorEntry) => {
    setSelectedVisitor(v);
    setShowQuickGrievance(false);
    setShowQuickFeedback(false);
    setDossierUploadFile(null);
    setDossierLoading(true);
    try {
      const full = await fetchVisitorDetails(v.id || String(v.sn));
      setSelectedVisitor(full);
    } catch {
      // fallback to row data
    } finally {
      setDossierLoading(false);
    }
  };

  const handleCheckout = async (v: VisitorEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const id = v.id || String(v.sn);
    try {
      await updateVisitor(id, { checkout: true });
      await loadVisitors();
      if (selectedVisitor && (selectedVisitor.id === id || String(selectedVisitor.sn) === id)) {
        openDossier(v);
      }
    } catch (err: any) {
      showToast(err.message || 'Could not update', 'error');
    }
  };

  const handleOpenActionModal = (v: VisitorEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (v.can_direct_edit) {
      setEditingVisitor(v);
      setEditFormData({
        arrival_date_bs: v.arrival_date_bs || '',
        arrival_time: v.arrival_time || '',
        visitor_name: v.visitor_name,
        address: v.address,
        mobile_number: v.mobile_number,
        work_description: v.work_description,
        work_status: v.work_status,
        delay_reason: v.delay_reason && v.delay_reason !== '-' ? v.delay_reason : '',
        follow_up_date_bs: v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '',
        follow_up_progress: v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '',
        remarks: v.remarks && v.remarks !== '-' ? v.remarks : '',
        concerned_department: v.concerned_department,
        concerned_officer: v.concerned_officer || '',
      });
    } else {
      setCorrectionVisitor(v);
      setCorrForm({
        arrival_date_bs: v.arrival_date_bs || '',
        arrival_time: v.arrival_time || '',
        visitor_name: v.visitor_name,
        address: v.address,
        mobile_number: v.mobile_number,
        work_description: v.work_description,
        concerned_department: v.concerned_department,
        work_status: v.work_status,
        follow_up_date_bs: v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '',
        remarks: v.remarks || '',
        reason: '',
      });
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisitor) return;
    try {
      await updateVisitor(editingVisitor.id || String(editingVisitor.sn), {
        arrival_date_bs: editFormData.arrival_date_bs,
        arrival_time: editFormData.arrival_time,
        visitor_name: editFormData.visitor_name,
        address: editFormData.address,
        mobile_number: editFormData.mobile_number,
        work_description: editFormData.work_description,
        work_status: editFormData.work_status,
        delay_reason: editFormData.delay_reason || '-',
        follow_up_date_bs: editFormData.follow_up_date_bs || '-',
        follow_up_progress: editFormData.follow_up_progress || '-',
        remarks: editFormData.remarks || '-',
        concerned_department: editFormData.concerned_department,
        concerned_officer: editFormData.concerned_officer || '-',
      });
      setEditingVisitor(null);
      loadVisitors();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    }
  };

  const handleSubmitCorrectionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionVisitor) return;
    if (corrForm.reason.trim().length < 3) {
      showToast(language === 'ne' ? 'संशोधनको कारण अनिवार्य लेख्नुहोस्।' : 'Please enter a reason for correction.', 'warning');
      return;
    }
    const proposed: Record<string, any> = {};
    const fields: Array<keyof typeof corrForm> = [
      'arrival_date_bs',
      'arrival_time',
      'visitor_name',
      'address',
      'mobile_number',
      'work_description',
      'concerned_department',
      'work_status',
      'follow_up_date_bs',
      'remarks',
    ];
    for (const f of fields) {
      const origVal = f === 'follow_up_date_bs' && correctionVisitor.follow_up_date_bs === '-' ? '' : String((correctionVisitor as any)[f] || '');
      if (origVal !== String(corrForm[f] || '')) {
        proposed[f] = corrForm[f] || '-';
      }
    }
    if (Object.keys(proposed).length === 0) {
      showToast(language === 'ne' ? 'कुनै परिवर्तन गरिएको छैन।' : 'No field values were changed.', 'info');
      return;
    }
    setCorrSubmitting(true);
    try {
      const res = await createCorrectionRequest({
        visitor_register_id: correctionVisitor.id,
        proposed_changes: proposed,
        reason: corrForm.reason,
      });
      showToast(res.message, 'success');
      setCorrectionVisitor(null);
      loadVisitors();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setCorrSubmitting(false);
    }
  };

  const handleDossierUpload = async () => {
    if (!selectedVisitor || !dossierUploadFile) return;
    try {
      await uploadAttachment('visitor_register', selectedVisitor.id, dossierUploadFile, dossierUploadCategory);
      setDossierUploadFile(null);
      await openDossier(selectedVisitor);
      loadVisitors();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    }
  };

  const handleQuickGrievanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitor || !quickGrievSummary.trim()) return;
    try {
      await createGrievance({
        visitor_register_id: selectedVisitor.id,
        department_id: selectedVisitor.department_id || undefined,
        concerned_department: selectedVisitor.concerned_department,
        citizen_name: selectedVisitor.visitor_name,
        citizen_phone: selectedVisitor.mobile_number,
        submission_mode: quickGrievMode,
        gist_category: quickGrievCat,
        gist_summary: quickGrievSummary,
      });
      setQuickGrievSummary('');
      setShowQuickGrievance(false);
      await openDossier(selectedVisitor);
      loadVisitors();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    }
  };

  const handleQuickFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitor || !quickFbComments.trim()) return;
    try {
      await createFeedback({
        visitor_register_id: selectedVisitor.id,
        concerned_department: selectedVisitor.concerned_department,
        citizen_name: selectedVisitor.visitor_name,
        citizen_phone: selectedVisitor.mobile_number,
        rating: quickFbRating,
        service_speed: quickFbSpeed,
        staff_behavior: quickFbRating >= 4 ? 'polite' : 'neutral',
        feedback_category: 'सेवा गुणस्तर',
        comments: quickFbComments,
      });
      setQuickFbComments('');
      setShowQuickFeedback(false);
      await openDossier(selectedVisitor);
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    }
  };

  const processedVisitors = useMemo(() => {
    const result = visitors.filter((v) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'on_premises') {
        return !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '';
      }
      if (statusFilter === 'ineligible_closed') {
        return v.outcome_category === 'ineligible_closed';
      }
      if (statusFilter === 'repeat') {
        return v.is_repeat_visit;
      }
      return v.work_status === statusFilter;
    });

    result.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];
      if (sortField === 'sn') {
        valA = Number(valA);
        valB = Number(valB);
      } else {
        valA = String(valA || '');
        valB = String(valB || '');
      }
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return result;
  }, [visitors, statusFilter, sortField, sortAsc]);

  const stats = useMemo(() => {
    return {
      total: visitors.length,
      completed: visitors.filter((v) => v.work_status === 'काम भएको').length,
      delayed: visitors.filter((v) => v.work_status === 'काम नभएको' && v.outcome_category !== 'ineligible_closed').length,
      ineligible: visitors.filter((v) => v.outcome_category === 'ineligible_closed').length,
      inProgress: visitors.filter((v) => v.work_status === 'प्रक्रियामा').length,
      onPremises: visitors.filter((v) => !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '').length,
      repeat: visitors.filter((v) => v.is_repeat_visit).length,
    };
  }, [visitors]);

  const toggleSort = (field: 'sn' | 'arrival_date_bs' | 'visitor_name' | 'work_status') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleExportCSV = () => {
    const headers =
      language === 'ne'
        ? [
            'क्र.सं.',
            'आएको मिति',
            'आएको समय',
            'गएको समय',
            'सेवाग्राहीको नाम/थर',
            'ठेगाना',
            'मोबाइल नं.',
            'सवारी साधन',
            'काम (उद्देश्य/व्यहोरा)',
            'सम्बन्धित शाखा',
            'सम्बन्धित अधिकारी',
            'काम भए/नभएको',
            'काम नहुनको कारण',
            'पुनः आउने मिति',
            'FOLLOW UP प्रगति',
            'कै.',
          ]
        : [
            'S.N.',
            'Arrival Date',
            'Arrival Time',
            'Departure Time',
            'Visitor Name',
            'Address',
            'Mobile No.',
            'Vehicle Used',
            'Purpose / Description',
            'Concerned Department',
            'Concerned Officer',
            'Work Status',
            'Delay Reason',
            'Next Date BS',
            'Follow-up Progress',
            'Remarks',
          ];

    const safeCell = (val?: string | number | null) => {
      const str = String(val ?? '-');
      // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) except standalone '-' placeholder
      const neutralized =
        str !== '-' && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };

    const rows = processedVisitors.map((v) => [
      safeCell(v.sn),
      safeCell(v.arrival_date_bs),
      safeCell(v.arrival_time),
      safeCell(v.departure_time || '-'),
      safeCell(v.visitor_name),
      safeCell(v.address),
      safeCell(v.mobile_number),
      safeCell(v.vehicle_used || '-'),
      safeCell(v.work_description),
      safeCell(v.concerned_department),
      safeCell(v.concerned_officer || '-'),
      safeCell(v.work_status),
      safeCell(v.delay_reason || '-'),
      safeCell(v.follow_up_date_bs || '-'),
      safeCell(v.follow_up_progress || '-'),
      safeCell(v.remarks || '-'),
    ]);

    const csvString = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', objectUrl);
    link.setAttribute('download', `nagarik360_ledger_14col_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
  };

  const cellPadding = tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3.5';

  return (
    <div className="p-4 md:p-6 max-w-full mx-auto space-y-4 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg font-bold text-police-950 tracking-tight">{t('ledger_title')}</h1>
            <span className="bg-police-50 text-police-900 text-[10px] font-bold px-2 py-0.5 rounded border border-police-200">
              {t('ledger_badge')}
            </span>
          </div>
          <p className="text-xs text-zinc-600 mt-0.5">{t('ledger_subtitle')}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {offices.length > 1 && (
            <select
              aria-label={language === 'ne' ? 'तालुक कार्यालय छान्नुहोस्' : 'Filter monitored office'}
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="text-xs bg-police-50 border border-police-300 rounded px-2.5 py-1.5 font-semibold text-police-950"
            >
              <option value="all">
                {language === 'ne'
                  ? `सबै अनुगमन कार्यालय (${formatNum(offices.length)})`
                  : `All Monitored Offices (${offices.length})`}
              </option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.monitoring_step && o.monitoring_step > 0
                    ? `[Step ${o.monitoring_step}] `
                    : '[Own] '}
                  {language === 'ne' ? o.name_ne : o.name_en}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setTableDensity(tableDensity === 'comfortable' ? 'compact' : 'comfortable')}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-300 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            {tableDensity === 'comfortable' ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {tableDensity === 'comfortable' ? t('density_compact') : t('density_spacious')}
            </span>
          </button>

          <button
            type="button"
            onClick={loadVisitors}
            aria-label={t('action_refresh')}
            className="p-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-300 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Download className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
            <span className="hidden sm:inline">{t('action_export_csv')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-300 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
            <span className="hidden sm:inline">{t('action_print')}</span>
          </button>
        </div>
      </div>

      <QueryErrorBanner message={loadError} onRetry={loadVisitors} />

      <BsDateRangeFilter
        preset={dateFilter.preset}
        dateFromBs={dateFilter.dateFromBs}
        dateToBs={dateFilter.dateToBs}
        fiscalYearBs={dateFilter.fiscalYearBs}
        onChange={(next) => setDateFilter(next)}
      />

      {/* Filter Pills & Search */}
      <div className="bg-white p-3 rounded-lg border border-zinc-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          {[
            { id: 'all', label: t('tab_all'), count: stats.total },
            { id: 'काम भएको', label: t('tab_completed'), count: stats.completed },
            { id: 'काम नभएको', label: language === 'ne' ? 'बाँकी (फलो-अप)' : 'Pending', count: stats.delayed },
            { id: 'प्रक्रियामा', label: t('tab_in_progress'), count: stats.inProgress },
            { id: 'ineligible_closed', label: language === 'ne' ? 'नहुनुपर्ने (बन्द)' : 'Ineligible Closed', count: stats.ineligible },
            { id: 'repeat', label: language === 'ne' ? 'दोहोरिएको आगमन' : 'Repeat Visits', count: stats.repeat },
            { id: 'on_premises', label: t('tab_on_premises'), count: stats.onPremises },
          ].map((pill) => (
            <button
              type="button"
              key={pill.id}
              onClick={() => setStatusFilter(pill.id)}
              className={`px-2.5 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                statusFilter === pill.id
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200 font-semibold'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`text-[10px] px-1.5 rounded font-mono font-bold ${
                  statusFilter === pill.id
                    ? 'bg-police-900 text-gold-400'
                    : 'bg-white text-police-900 border border-police-200'
                }`}
              >
                {formatNum(pill.count)}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label={language === 'ne' ? 'नाम, फोन, ठेगाना, काम वा शाखा खोज्नुहोस्' : 'Search ledger'}
            placeholder={language === 'ne' ? 'नाम, फोन, ठेगाना, काम वा शाखा...' : 'Search name, phone, address, purpose...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-7 py-1.5 text-xs border border-zinc-300 rounded bg-white text-zinc-900"
          />
          {search && (
            <button
              type="button"
              aria-label={language === 'ne' ? 'खोजी खाली गर्नुहोस्' : 'Clear search'}
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2 text-zinc-600 hover:text-zinc-900"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 14-Column Digital Ledger Table */}
      <div className="bg-white rounded-lg border border-police-200 shadow-xs overflow-hidden relative">
        <div className="overflow-x-auto max-h-[68vh] relative">
          <table className="w-full text-left text-xs border-collapse relative z-10 bg-transparent">
            <thead className="bg-police-50 text-police-950 font-bold border-b border-police-200 sticky top-0 z-20 shadow-xs">
              <tr className="divide-x divide-police-100">
                <th
                  onClick={() => toggleSort('sn')}
                  className="py-2.5 px-2 w-14 text-center sticky left-0 z-30 bg-police-100 text-police-950 cursor-pointer hover:bg-police-200 transition whitespace-nowrap"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>{t('col_1_sn')}</span>
                    {sortField === 'sn' && <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>}
                  </div>
                </th>
                <th
                  onClick={() => toggleSort('arrival_date_bs')}
                  className="py-2.5 px-3 min-w-[135px] cursor-pointer hover:bg-police-100 transition whitespace-nowrap"
                >
                  {t('col_2_arrival')}
                </th>
                <th className="py-2.5 px-2 text-center min-w-[100px] whitespace-nowrap">{t('col_3_departure')}</th>
                <th
                  onClick={() => toggleSort('visitor_name')}
                  className="py-2.5 px-3 min-w-[170px] sticky left-14 z-30 bg-police-100 text-police-950 cursor-pointer hover:bg-police-200 transition whitespace-nowrap"
                >
                  {t('col_4_name')}
                </th>
                <th className="py-2.5 px-3 min-w-[135px] whitespace-nowrap">{t('col_5_address')}</th>
                <th className="py-2.5 px-3 min-w-[120px] font-mono whitespace-nowrap">{t('col_6_mobile')}</th>
                <th className="py-2.5 px-2 text-center min-w-[100px] whitespace-nowrap">{t('col_7_vehicle')}</th>
                <th className="py-2.5 px-3 min-w-[250px]">{t('col_8_purpose')}</th>
                <th className="py-2.5 px-3 min-w-[165px] whitespace-nowrap">{t('col_9_dept')}</th>
                <th
                  onClick={() => toggleSort('work_status')}
                  className="py-2.5 px-2 text-center min-w-[140px] cursor-pointer hover:bg-police-100 transition whitespace-nowrap"
                >
                  {t('col_10_status')}
                </th>
                <th className="py-2.5 px-3 min-w-[190px]">{t('col_11_delay_reason')}</th>
                <th className="py-2.5 px-2 text-center min-w-[115px] whitespace-nowrap">{t('col_12_next_date')}</th>
                <th className="py-2.5 px-3 min-w-[200px]">{t('col_13_followup')}</th>
                <th className="py-2.5 px-2 text-center min-w-[120px] whitespace-nowrap">{t('col_14_remarks')}</th>
                <th className="py-2.5 px-2 text-center w-24 sticky right-0 z-30 bg-police-100 whitespace-nowrap">
                  {t('col_actions')}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-200 text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-zinc-600">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
                    {language === 'ne' ? 'दर्ता पुस्तिका लोड हुँदैछ...' : 'Loading Visitors Ledger...'}
                  </td>
                </tr>
              ) : processedVisitors.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-zinc-600">
                    {language === 'ne' ? 'छानिएको मापदण्डमा कुनै दर्ता भेटिएन।' : 'No visitor records found.'}
                  </td>
                </tr>
              ) : (
                processedVisitors
                  .slice((page - 1) * pageSize, page * pageSize)
                  .map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isIneligible = v.outcome_category === 'ineligible_closed';
                  const isPending = v.work_status === 'काम नभएको' && !isIneligible;
                  const formattedArrival = formatDate(v.arrival_date_bs, v.arrival_time);

                  return (
                    <tr
                      key={v.id || v.sn}
                      onClick={() => openDossier(v)}
                      className="hover:bg-police-50/40 transition-colors cursor-pointer divide-x divide-zinc-100 group"
                    >
                      <td className={`${cellPadding} text-center font-bold text-zinc-800 bg-white group-hover:bg-police-50/40 sticky left-0 z-10 font-mono whitespace-nowrap`}>
                        {formatNum(v.sn)}
                      </td>

                      <td className={`${cellPadding} whitespace-nowrap`}>
                        <div className="font-medium text-zinc-900 nepali-date">{formattedArrival.date}</div>
                        <div className="text-[11px] text-zinc-600 font-mono">{formattedArrival.time}</div>
                      </td>

                      <td className={`${cellPadding} text-center whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                        {v.departure_time && v.departure_time !== '-' && v.departure_time.trim() !== '' ? (
                          <span className="font-mono text-zinc-800 text-xs">
                            {formatDate('', v.departure_time).time || v.departure_time}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => handleCheckout(v, e)}
                            className="px-2 py-0.5 rounded text-[11px] font-semibold bg-police-50 hover:bg-police-100 text-police-900 border border-police-200 transition"
                          >
                            {t('action_depart')}
                          </button>
                        )}
                      </td>

                      <td className={`${cellPadding} font-semibold text-zinc-900 sticky left-14 z-10 bg-white group-hover:bg-police-50/40 whitespace-nowrap`}>
                        <div>{v.visitor_name}</div>
                        <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                          {v.is_repeat_visit && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-bold">
                              {language === 'ne' ? `पुनः #${formatNum(v.visit_sequence || 2)}` : `Repeat #${v.visit_sequence || 2}`}
                            </span>
                          )}
                          {v.latest_approved_correction && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-900 font-bold">
                              {language === 'ne' ? 'स्वीकृत संशोधन' : 'Approved Edit'}
                            </span>
                          )}
                          {(v.attachment_count || 0) > 0 && (
                            <span className="text-[10px] px-1 py-0.2 rounded bg-police-100 text-police-900 font-mono font-bold">
                              {formatNum(v.attachment_count || 0)}F
                            </span>
                          )}
                        </div>
                      </td>

                      <td className={`${cellPadding} text-zinc-700 whitespace-nowrap`}>{v.address}</td>
                      <td className={`${cellPadding} font-mono font-medium text-zinc-800 whitespace-nowrap`}>
                        {formatNum(v.mobile_number)}
                      </td>
                      <td className={`${cellPadding} text-center text-zinc-700 text-[11px] whitespace-nowrap`}>
                        {v.vehicle_used || '-'}
                      </td>
                      <td className={`${cellPadding} text-zinc-800 leading-relaxed`}>{v.work_description}</td>
                      <td className={`${cellPadding} text-zinc-800`}>
                        <div className="font-medium text-zinc-900">{v.concerned_department}</div>
                        {v.office_name && offices.length > 1 && (
                          <div className="text-[10px] text-police-700 font-semibold">{v.office_name}</div>
                        )}
                      </td>
                      <td className={`${cellPadding} text-center whitespace-nowrap`}>
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : isIneligible
                              ? 'bg-zinc-100 text-zinc-800 border-zinc-300'
                              : isPending
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {isDone
                            ? t('status_completed')
                            : isIneligible
                            ? language === 'ne'
                              ? 'नहुनुपर्ने (बन्द)'
                              : 'Ineligible Closed'
                            : isPending
                            ? t('status_delayed')
                            : t('status_in_progress')}
                        </span>
                        {(v.delay_days || 0) > 0 && (
                          <div className="text-[10px] text-rose-700 font-mono font-bold mt-0.5">
                            +{formatNum(v.delay_days || 0)}d
                          </div>
                        )}
                      </td>
                      <td className={`${cellPadding} text-zinc-700 text-xs leading-relaxed`}>
                        {v.delay_reason && v.delay_reason !== '-' ? v.delay_reason : '-'}
                      </td>
                      <td className={`${cellPadding} text-center whitespace-nowrap font-mono text-zinc-700 nepali-date`}>
                        {v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? formatDate(v.follow_up_date_bs).date : '-'}
                      </td>
                      <td className={`${cellPadding} text-zinc-700 text-xs leading-relaxed`}>
                        {v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '-'}
                      </td>
                      <td className={`${cellPadding} text-zinc-600 text-xs`}>
                        {v.remarks && v.remarks !== '-' ? v.remarks : '-'}
                      </td>

                      {/* Actions: Same-Day Edit vs Locked Correction Request */}
                      <td
                        className={`${cellPadding} text-center sticky right-0 z-10 bg-white group-hover:bg-police-50/40 whitespace-nowrap`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={(e) => handleOpenActionModal(v, e)}
                          aria-label={
                            v.can_direct_edit
                              ? language === 'ne'
                                ? `क्र.सं. ${v.sn} सोही दिन सम्पादन`
                                : `Edit S.N. ${v.sn}`
                              : language === 'ne'
                              ? `क्र.सं. ${v.sn} लक भएको संशोधन अनुरोध`
                              : `Request correction for S.N. ${v.sn}`
                          }
                          title={
                            v.can_direct_edit
                              ? language === 'ne'
                                ? 'सोही दिन सम्पादन (खुला)'
                                : 'Same-day Edit'
                              : language === 'ne'
                              ? '१ दिन अवधि समाप्त (स्वीकृत संशोधन अनुरोध)'
                              : 'Locked after 1 day (Request Approval)'
                          }
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition ${
                            v.can_direct_edit
                              ? 'bg-white hover:bg-police-50 text-police-800 border-police-300'
                              : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {v.can_direct_edit ? (
                            <Edit3 className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Lock className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>
                            {v.can_direct_edit
                              ? language === 'ne'
                                ? 'सम्पादन'
                                : 'Edit'
                              : language === 'ne'
                              ? 'अनुरोध'
                              : 'Locked'}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {processedVisitors.length > 0 && (
          <PaginationBar
            page={page}
            pageSize={pageSize}
            totalItems={processedVisitors.length}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
          />
        )}
      </div>

      {/* Citizen Record Dossier Inspector Modal */}
      {selectedVisitor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dossier-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg shadow-xl border border-zinc-300 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-police-700 text-white text-[11px] font-mono font-bold px-2 py-0.5 rounded">
                    {language === 'ne' ? `क्र.सं. ${formatNum(selectedVisitor.sn)}` : `S.N. ${selectedVisitor.sn}`}
                  </span>
                  <h2 id="dossier-title" className="text-sm font-bold text-police-950">
                    {selectedVisitor.visitor_name}
                  </h2>
                  {selectedVisitor.is_same_day ? (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                      {language === 'ne' ? 'सोही दिन सम्पादन खुला' : 'Same-Day Editable'}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      {language === 'ne' ? '१ दिनपछि लक (स्वीकृति आवश्यक)' : 'Locked (Approval Required)'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-600 mt-0.5">
                  {selectedVisitor.office_name || t('org_name')} | {selectedVisitor.concerned_department}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setSelectedVisitor(null)}
                className="p-1 rounded text-zinc-600 hover:text-zinc-900"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              {selectedVisitor.latest_approved_correction && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md space-y-1">
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>
                      {language === 'ne'
                        ? 'प्रणालीमा स्वीकृत अन्तिम संशोधन अभिलेख'
                        : 'Approved Correction Recorded'}
                    </span>
                  </div>
                  <p className="text-emerald-900">
                    <strong>{language === 'ne' ? 'स्वीकृति:' : 'Approved By:'}</strong>{' '}
                    {selectedVisitor.latest_approved_correction.approved_by_name} (
                    {selectedVisitor.latest_approved_correction.approved_by_designation})
                  </p>
                  <p className="text-emerald-900">
                    <strong>{language === 'ne' ? 'संशोधन कारण:' : 'Reason:'}</strong>{' '}
                    {selectedVisitor.latest_approved_correction.reason}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-zinc-50 rounded border border-zinc-200">
                <div>
                  <span className="text-zinc-600 text-[11px] block">{t('col_5_address')}</span>
                  <span className="font-semibold text-zinc-900">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-zinc-600 text-[11px] block">{t('col_6_mobile')}</span>
                  <span className="font-mono font-semibold text-zinc-900">{formatNum(selectedVisitor.mobile_number)}</span>
                </div>
                <div>
                  <span className="text-zinc-600 text-[11px] block">{t('col_2_arrival')}</span>
                  <span className="font-mono text-zinc-900 nepali-date">
                    {formatDate(selectedVisitor.arrival_date_bs, selectedVisitor.arrival_time).date}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-600 text-[11px] block">{t('col_3_departure')}</span>
                  <span className="font-mono text-zinc-900">{selectedVisitor.departure_time || t('status_on_premises')}</span>
                </div>
              </div>

              <div className="p-3.5 bg-zinc-50 rounded border border-zinc-200 space-y-2">
                <div>
                  <span className="text-zinc-600 text-[11px] block font-semibold">{t('col_8_purpose')}</span>
                  <p className="text-zinc-900 mt-0.5 leading-relaxed">{selectedVisitor.work_description}</p>
                </div>
                {selectedVisitor.ineligible_reason && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded text-rose-900">
                    <strong>{language === 'ne' ? 'नहुनुपर्ने काम कारण:' : 'Ineligible Reason:'}</strong>{' '}
                    {selectedVisitor.ineligible_reason}
                  </div>
                )}
                {selectedVisitor.delay_days > 0 && (
                  <div className="inline-flex items-center gap-1 text-rose-800 font-bold">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {language === 'ne'
                        ? `अपेक्षित समयभन्दा ${formatNum(selectedVisitor.delay_days)} दिन ढिलाइ`
                        : `${selectedVisitor.delay_days} days past expected resolution`}
                    </span>
                  </div>
                )}
              </div>

              {dossierLoading && (
                <div className="text-center text-zinc-600 py-2">
                  {language === 'ne' ? 'थप इतिहास लोड हुँदैछ...' : 'Loading case history & files...'}
                </div>
              )}

              {/* AI Completed vs Remaining Progress Advisor */}
              {selectedVisitor.progress_analysis && (
                <div className="p-3 bg-police-50/70 border border-police-200 rounded space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-police-950">
                      {language === 'ne' ? 'प्रगति सारांश (के के भयो / के के बाँकी छ)' : 'AI Progress Breakdown (Done vs Remaining)'}
                    </span>
                    <span className="font-mono font-bold text-police-900 bg-white px-2 py-0.5 rounded border border-police-200">
                      {formatNum(selectedVisitor.progress_analysis.completion_percentage)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-950">
                      <div className="font-bold mb-1">
                        {language === 'ne' ? 'सम्पन्न भएको' : 'Completed'}
                      </div>
                      <ul className="space-y-0.5">
                        {selectedVisitor.progress_analysis.completed_items.map((it: any, idx: number) => (
                          <li key={idx}>+ {language === 'ne' ? it.label_ne : it.label_en}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-950">
                      <div className="font-bold mb-1">
                        {language === 'ne' ? 'बाँकी रहेको' : 'Remaining'}
                      </div>
                      {selectedVisitor.progress_analysis.remaining_items.length > 0 ? (
                        <ul className="space-y-0.5">
                          {selectedVisitor.progress_analysis.remaining_items.map((it: any, idx: number) => (
                            <li key={idx}>* {language === 'ne' ? it.label_ne : it.label_en}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>{language === 'ne' ? 'सबै चरण पूरा भइसकेका छन्।' : 'All steps completed.'}</p>
                      )}
                    </div>
                  </div>

                  <div className="p-2 rounded bg-white border border-police-200 text-[11px] text-police-950">
                    <strong>{language === 'ne' ? 'सुझाव:' : 'Next Step Suggestion:'}</strong>{' '}
                    {language === 'ne'
                      ? selectedVisitor.progress_analysis.suggested_next_action_ne
                      : selectedVisitor.progress_analysis.suggested_next_action_en}
                  </div>
                </div>
              )}

              {/* Repeat Visit Chain */}
              {selectedVisitor.repeat_chain && selectedVisitor.repeat_chain.length > 1 && (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded space-y-1.5">
                  <div className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{language === 'ne' ? 'दोहोरिएको आगमन / फलो-अप श्रृंखला' : 'Linked Repeat Visit Chain'}</span>
                  </div>
                  {selectedVisitor.repeat_chain.map((ch: any) => (
                    <div key={ch.id} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-amber-200">
                      <span>
                        <strong className="font-mono">#{formatNum(ch.sn)}</strong> ({language === 'ne' ? `पटक ${formatNum(ch.visit_sequence)}` : `Visit #${ch.visit_sequence}`}) - {ch.arrival_date_bs}
                      </span>
                      <span className="font-semibold text-zinc-800">{ch.work_status}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Follow-up Stage Timeline */}
              {selectedVisitor.followup_logs && selectedVisitor.followup_logs.length > 0 && (
                <div className="p-3 bg-white border border-zinc-200 rounded space-y-2">
                  <div className="font-bold text-police-950">
                    {language === 'ne' ? 'प्रगति तथा मुचुल्का चरण इतिहास' : 'Follow-up Stage History'}
                  </div>
                  {selectedVisitor.followup_logs.map((fl: any) => (
                    <div key={fl.id} className="p-2 bg-zinc-50 rounded border border-zinc-200 space-y-0.5">
                      <div className="flex justify-between font-semibold text-zinc-900">
                        <span>{fl.stage_name}</span>
                        <span>{fl.outcome_status}</span>
                      </div>
                      <p className="text-zinc-700">{fl.notes}</p>
                      <div className="text-[10px] text-zinc-600">{fl.logged_by_name}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Attachments Panel */}
              <div className="p-3 bg-police-50/60 border border-police-200 rounded space-y-2">
                <div className="font-bold text-police-950 flex items-center justify-between">
                  <span>{language === 'ne' ? 'संलग्न कागजात तथा लिखित निवेदनहरू' : 'Attached Documents & Letters'}</span>
                </div>
                {selectedVisitor.attachments && selectedVisitor.attachments.length > 0 ? (
                  <div className="space-y-1">
                    {selectedVisitor.attachments.map((att: any) => (
                      <button
                        key={att.id}
                        type="button"
                        onClick={() => downloadAttachment(att.id, att.original_filename).catch((err) => showToast(err.message || 'Download failed', 'error'))}
                        className="w-full flex items-center justify-between p-2 rounded bg-white border border-police-200 hover:bg-police-50 text-police-900 font-medium text-left"
                      >
                        <span className="truncate">
                          {att.original_filename} ({att.document_category})
                        </span>
                        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-zinc-600 text-[11px]">
                    {language === 'ne' ? 'कुनै फाइल अपलोड गरिएको छैन।' : 'No documents attached yet.'}
                  </p>
                )}

                {canUpload && (
                  <div className="pt-2 border-t border-police-200 flex flex-wrap items-center gap-2">
                    <select
                      aria-label={language === 'ne' ? 'फाइल वर्ग' : 'File category'}
                      value={dossierUploadCategory}
                      onChange={(e) => setDossierUploadCategory(e.target.value)}
                      className="text-xs border border-zinc-300 rounded px-2 py-1 bg-white text-zinc-900"
                    >
                      <option value="written_complaint">{language === 'ne' ? 'लिखित निवेदन/गुनासो' : 'Written Complaint'}</option>
                      <option value="muchulka">{language === 'ne' ? 'मुचुल्का' : 'Muchulka'}</option>
                      <option value="evidence">{language === 'ne' ? 'प्रमाण' : 'Evidence'}</option>
                    </select>
                    <input
                      type="file"
                      aria-label={language === 'ne' ? 'फाइल थप्नुहोस्' : 'Select file to attach'}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                      onChange={(e) => setDossierUploadFile(e.target.files?.[0] || null)}
                      className="text-xs text-zinc-700 flex-1"
                    />
                    <button
                      type="button"
                      disabled={!dossierUploadFile}
                      onClick={handleDossierUpload}
                      className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-semibold flex items-center gap-1"
                    >
                      <FileUp className="w-3 h-3" aria-hidden="true" />
                      <span>{language === 'ne' ? 'अपलोड' : 'Upload'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Linked Grievances & Post-Visit Grievance Entry */}
              <div className="p-3 bg-white border border-zinc-200 rounded space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900 flex items-center gap-1.5">
                    <MessageSquareWarning className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    <span>{language === 'ne' ? 'यस दर्तासँग सम्बन्धित गुनासोहरू' : 'Linked Grievances'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickGrievance(!showQuickGrievance)}
                    className="text-[11px] font-semibold text-police-700 hover:underline"
                  >
                    {language === 'ne' ? '+ गुनासो थप्नुहोस्' : '+ Log Grievance'}
                  </button>
                </div>

                {selectedVisitor.grievances && selectedVisitor.grievances.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedVisitor.grievances.map((g: any) => (
                      <div key={g.id} className="p-2 rounded bg-amber-50/60 border border-amber-200">
                        <div className="flex justify-between font-bold text-amber-950">
                          <span>
                            {g.grievance_code} ({g.gist_category})
                          </span>
                          <span>{g.status}</span>
                        </div>
                        <p className="text-zinc-900 mt-0.5">{g.gist_summary}</p>
                        {g.office_justification && (
                          <p className="text-[11px] text-police-900 mt-0.5">
                            <strong>{language === 'ne' ? 'जस्टिफिकेसन:' : 'Justification:'}</strong> {g.office_justification}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-zinc-600 text-[11px]">
                    {language === 'ne' ? 'कुनै गुनासो दर्ता छैन।' : 'No grievances filed for this visit.'}
                  </p>
                )}

                {showQuickGrievance && (
                  <form onSubmit={handleQuickGrievanceSubmit} className="pt-2 border-t border-zinc-200 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label={language === 'ne' ? 'माध्यम' : 'Mode'}
                        value={quickGrievMode}
                        onChange={(e) => setQuickGrievMode(e.target.value as any)}
                        className="text-xs border border-zinc-300 rounded px-2 py-1 bg-white"
                      >
                        <option value="written">{language === 'ne' ? 'लिखित निवेदन' : 'Written'}</option>
                        <option value="verbal">{language === 'ne' ? 'मौखिक' : 'Verbal'}</option>
                      </select>
                      <select
                        aria-label={language === 'ne' ? 'मुख्य जिस्ट' : 'Gist'}
                        value={quickGrievCat}
                        onChange={(e) => setQuickGrievCat(e.target.value)}
                        className="text-xs border border-zinc-300 rounded px-2 py-1 bg-white font-semibold"
                      >
                        <option value="काम ढिलो भयो">काम ढिलो भयो</option>
                        <option value="गर्नुपर्ने काम गरेन">गर्नुपर्ने काम गरेन</option>
                        <option value="अनावश्यक दुःख दियो">अनावश्यक दुःख दियो</option>
                        <option value="घुस / अनुचित लाभ माग्यो">घुस / अनुचित लाभ माग्यो</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      value={quickGrievSummary}
                      onChange={(e) => setQuickGrievSummary(e.target.value)}
                      placeholder={language === 'ne' ? 'गुनासोको संक्षिप्त जिस्ट लेख्नुहोस्...' : 'Concise gist summary...'}
                      className="w-full text-xs border border-zinc-300 rounded px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
                    >
                      {language === 'ne' ? 'गुनासो सुरक्षित गर्नुहोस्' : 'Save Grievance'}
                    </button>
                  </form>
                )}
              </div>

              {/* Citizen Feedback & Suggestions */}
              <div className="p-3 bg-white border border-zinc-200 rounded space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900 flex items-center gap-1.5">
                    <MessageSquareHeart className="w-3.5 h-3.5 text-police-700" aria-hidden="true" />
                    <span>{language === 'ne' ? 'नागरिक सन्तुष्टि प्रतिक्रिया (Feedback)' : 'Citizen Feedback'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowQuickFeedback(!showQuickFeedback)}
                    className="text-[11px] font-semibold text-police-700 hover:underline"
                  >
                    {language === 'ne' ? '+ प्रतिक्रिया थप्नुहोस्' : '+ Log Feedback'}
                  </button>
                </div>

                {selectedVisitor.feedbacks && selectedVisitor.feedbacks.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedVisitor.feedbacks.map((fb: any) => (
                      <div key={fb.id} className="p-2 rounded bg-police-50/50 border border-police-200 space-y-1">
                        <div className="flex flex-wrap justify-between gap-2 font-bold text-police-950">
                          <span>
                            {fb.feedback_code} ({formatNum(fb.rating)}/5)
                          </span>
                          <div className="flex items-center gap-1.5 text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded border uppercase ${
                                fb.validity_status === 'valid'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : fb.validity_status === 'invalid'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-amber-50 text-amber-900 border-amber-200'
                              }`}
                            >
                              {fb.validity_status === 'valid'
                                ? language === 'ne'
                                  ? 'प्रमाणित (Valid)'
                                  : 'Valid'
                                : fb.validity_status === 'invalid'
                                ? language === 'ne'
                                  ? 'अमान्य (Invalid)'
                                  : 'Invalid'
                                : language === 'ne'
                                ? 'समीक्षा बाँकी'
                                : 'Pending Review'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-police-200 font-mono">
                              {language === 'ne'
                                ? `कार्य: ${formatNum(fb.work_progress_pct ?? 0)}%`
                                : `Work: ${fb.work_progress_pct ?? 0}%`}
                            </span>
                          </div>
                        </div>
                        <p className="text-zinc-800">{fb.comments}</p>
                        {fb.action_taken && (
                          <p className="text-[11px] text-police-900">
                            <strong>{language === 'ne' ? 'कारबाही:' : 'Action:'}</strong> {fb.action_taken}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-zinc-600 text-[11px]">
                    {language === 'ne' ? 'कुनै प्रतिक्रिया दर्ता छैन।' : 'No citizen feedback logged yet.'}
                  </p>
                )}

                {showQuickFeedback && (
                  <form onSubmit={handleQuickFeedbackSubmit} className="pt-2 border-t border-zinc-200 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label={language === 'ne' ? 'मूल्याङ्कन' : 'Rating'}
                        value={quickFbRating}
                        onChange={(e) => setQuickFbRating(Number(e.target.value))}
                        className="text-xs border border-zinc-300 rounded px-2 py-1 bg-white font-semibold"
                      >
                        <option value={5}>5 - Excellent</option>
                        <option value={4}>4 - Good</option>
                        <option value={3}>3 - Average</option>
                        <option value={2}>2 - Dissatisfied</option>
                        <option value={1}>1 - Poor</option>
                      </select>
                      <select
                        aria-label={language === 'ne' ? 'गति' : 'Speed'}
                        value={quickFbSpeed}
                        onChange={(e) => setQuickFbSpeed(e.target.value)}
                        className="text-xs border border-zinc-300 rounded px-2 py-1 bg-white"
                      >
                        <option value="fast">{language === 'ne' ? 'छिटो (Fast)' : 'Fast'}</option>
                        <option value="normal">{language === 'ne' ? 'सामान्य (Normal)' : 'Normal'}</option>
                        <option value="slow">{language === 'ne' ? 'ढिलो (Slow)' : 'Slow'}</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      required
                      value={quickFbComments}
                      onChange={(e) => setQuickFbComments(e.target.value)}
                      placeholder={language === 'ne' ? 'सेवाग्राहीको प्रतिक्रिया र सुझाव लेख्नुहोस्...' : 'Enter feedback comment...'}
                      className="w-full text-xs border border-zinc-300 rounded px-2.5 py-1.5"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
                    >
                      {language === 'ne' ? 'प्रतिक्रिया सुरक्षित गर्नुहोस्' : 'Save Feedback'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="px-6 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printVisitorSlipNow()}
                  className="px-3 py-1.5 rounded border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-white flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'ne' ? 'प्रवेश रसिद प्रिन्ट' : 'Print Gate Pass'}</span>
                </button>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVisitor(null);
                      onNavigate('corrections');
                    }}
                    className="px-3 py-1.5 rounded border border-police-300 bg-police-50 text-xs font-semibold text-police-900 hover:bg-police-100"
                  >
                    {language === 'ne' ? 'संशोधन स्वीकृति कक्ष' : 'Corrections Queue'}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedVisitor(null)}
                className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-semibold"
              >
                {t('action_close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Same-Day Direct Edit Modal */}
      {editingVisitor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-visitor-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg shadow-xl border border-zinc-300 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <div>
                <h2 id="edit-visitor-title" className="text-sm font-bold text-police-950">
                  {language === 'ne'
                    ? `सोही दिन सम्पादन: क्र.सं. ${formatNum(editingVisitor.sn)}`
                    : `Same-Day Edit: S.N. ${editingVisitor.sn}`}
                </h2>
                <p className="text-[11px] text-zinc-600">
                  {language === 'ne'
                    ? 'आजको दिनभरि मात्र प्रत्यक्ष संशोधन गर्न पाइनेछ।'
                    : 'Direct edit permitted only on the registration calendar day.'}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setEditingVisitor(null)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-3 text-xs max-h-[78vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-arr-date" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_2_arrival')} (BS)
                  </label>
                  <NepaliDatePicker
                    id="ev-arr-date"
                    value={editFormData.arrival_date_bs}
                    onChange={(val) => setEditFormData((prev) => ({ ...prev, arrival_date_bs: val }))}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="ev-arr-time" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'आएको समय' : 'Arrival Time'}
                  </label>
                  <TimePickerField
                    id="ev-arr-time"
                    value={editFormData.arrival_time}
                    onChange={(val) => setEditFormData((prev) => ({ ...prev, arrival_time: val }))}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-name" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_4_name')}
                  </label>
                  <input
                    id="ev-name"
                    type="text"
                    value={editFormData.visitor_name}
                    onChange={(e) => setEditFormData({ ...editFormData, visitor_name: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="ev-mobile" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_6_mobile')}
                  </label>
                  <input
                    id="ev-mobile"
                    type="text"
                    value={editFormData.mobile_number}
                    onChange={(e) => setEditFormData({ ...editFormData, mobile_number: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 font-mono text-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-purpose" className="block font-semibold text-zinc-800 mb-1">
                  {t('col_8_purpose')}
                </label>
                <textarea
                  id="ev-purpose"
                  rows={2}
                  value={editFormData.work_description}
                  onChange={(e) => setEditFormData({ ...editFormData, work_description: e.target.value })}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-status" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_10_status')}
                  </label>
                  <select
                    id="ev-status"
                    value={editFormData.work_status}
                    onChange={(e) => setEditFormData({ ...editFormData, work_status: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="काम भएको">{language === 'ne' ? 'काम भएको' : 'Completed'}</option>
                    <option value="काम नभएको">{language === 'ne' ? 'काम नभएको' : 'Not Completed'}</option>
                    <option value="प्रक्रियामा">{language === 'ne' ? 'प्रक्रियामा' : 'In Progress'}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ev-dept" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_9_dept')}
                  </label>
                  <input
                    id="ev-dept"
                    type="text"
                    value={editFormData.concerned_department}
                    onChange={(e) => setEditFormData({ ...editFormData, concerned_department: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-fdate" className="block font-semibold text-zinc-800 mb-1">
                  {t('col_12_next_date')}
                </label>
                <NepaliDatePicker
                  id="ev-fdate"
                  value={editFormData.follow_up_date_bs}
                  onChange={(val) => setEditFormData({ ...editFormData, follow_up_date_bs: val })}
                  allowClear
                />
              </div>

              <div>
                <label htmlFor="ev-progress" className="block font-semibold text-zinc-800 mb-1">
                  {t('col_13_followup')}
                </label>
                <textarea
                  id="ev-progress"
                  rows={2}
                  value={editFormData.follow_up_progress}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_progress: e.target.value })}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setEditingVisitor(null)}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50 font-medium"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
                >
                  {t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post-Lock Authority Correction Request Modal */}
      {correctionVisitor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="corr-req-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg shadow-xl border border-zinc-300 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <div>
                <h2 id="corr-req-title" className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-amber-800" aria-hidden="true" />
                  <span>
                    {language === 'ne'
                      ? `लक भएको दर्ता क्र.सं. ${formatNum(correctionVisitor.sn)} संशोधन अनुरोध`
                      : `Locked Record Correction Request (S.N. ${correctionVisitor.sn})`}
                  </span>
                </h2>
                <p className="text-[11px] text-amber-900">
                  {language === 'ne'
                    ? '१ दिन अवधि समाप्त भएकाले कार्यालय प्रमुखको स्वीकृति र कारण सहित मात्र संशोधन हुनेछ।'
                    : '1-day edit window expired. Submit proposed changes with reason for Office Chief approval.'}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setCorrectionVisitor(null)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitCorrectionRequest} className="p-5 space-y-3 text-xs max-h-[78vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cr-arr-date" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_2_arrival')} (BS)
                  </label>
                  <NepaliDatePicker
                    id="cr-arr-date"
                    value={corrForm.arrival_date_bs}
                    onChange={(val) => setCorrForm((prev) => ({ ...prev, arrival_date_bs: val }))}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="cr-arr-time" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'आएको समय' : 'Arrival Time'}
                  </label>
                  <TimePickerField
                    id="cr-arr-time"
                    value={corrForm.arrival_time}
                    onChange={(val) => setCorrForm((prev) => ({ ...prev, arrival_time: val }))}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cr-name" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_4_name')}
                  </label>
                  <input
                    id="cr-name"
                    type="text"
                    value={corrForm.visitor_name}
                    onChange={(e) => setCorrForm({ ...corrForm, visitor_name: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="cr-addr" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_5_address')}
                  </label>
                  <input
                    id="cr-addr"
                    type="text"
                    value={corrForm.address}
                    onChange={(e) => setCorrForm({ ...corrForm, address: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cr-mobile" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_6_mobile')}
                  </label>
                  <input
                    id="cr-mobile"
                    type="text"
                    value={corrForm.mobile_number}
                    onChange={(e) => setCorrForm({ ...corrForm, mobile_number: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 font-mono text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="cr-dept" className="block font-semibold text-zinc-800 mb-1">
                    {t('col_9_dept')}
                  </label>
                  <input
                    id="cr-dept"
                    type="text"
                    value={corrForm.concerned_department}
                    onChange={(e) => setCorrForm({ ...corrForm, concerned_department: e.target.value })}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cr-purpose" className="block font-semibold text-zinc-800 mb-1">
                  {t('col_8_purpose')}
                </label>
                <textarea
                  id="cr-purpose"
                  rows={2}
                  value={corrForm.work_description}
                  onChange={(e) => setCorrForm({ ...corrForm, work_description: e.target.value })}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900 resize-none"
                />
              </div>

              <div>
                <label htmlFor="cr-fdate" className="block font-semibold text-zinc-800 mb-1">
                  {t('col_12_next_date')}
                </label>
                <NepaliDatePicker
                  id="cr-fdate"
                  value={corrForm.follow_up_date_bs}
                  onChange={(val) => setCorrForm({ ...corrForm, follow_up_date_bs: val })}
                  allowClear
                />
              </div>

              <div>
                <label htmlFor="cr-reason" className="block font-bold text-rose-900 mb-1">
                  {language === 'ne' ? 'संशोधन गर्नुको अनिवार्य कारण *' : 'Mandatory Reason for Correction *'}
                </label>
                <textarea
                  id="cr-reason"
                  rows={2}
                  required
                  value={corrForm.reason}
                  onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
                  placeholder={language === 'ne' ? 'किन परिवर्तन आवश्यक छ भनी स्पष्ट कारण लेख्नुहोस्...' : 'Explain why this locked record needs correction...'}
                  className="w-full border border-rose-300 rounded p-2 bg-rose-50/30 text-zinc-900 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setCorrectionVisitor(null)}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50 font-medium"
                >
                  {t('action_cancel')}
                </button>
                {canRequestCorrection && (
                  <button
                    type="submit"
                    disabled={corrSubmitting}
                    className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-semibold"
                  >
                    {corrSubmitting
                      ? language === 'ne'
                        ? 'पठाइँदैछ...'
                        : 'Submitting...'
                      : language === 'ne'
                      ? 'स्वीकृतिका लागि पठाउनुहोस्'
                      : 'Submit for Approval'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
      <PrintSlip visitor={selectedVisitor} />
    </div>
  );
};
