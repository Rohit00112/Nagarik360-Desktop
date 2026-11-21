import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Search, 
  Download, 
  Printer, 
  RefreshCw, 
  Edit3, 
  X,
  Maximize2,
  Minimize2,
  CheckCircle,
  ClockAlert
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';

export const Visitors: React.FC = () => {
  const { language, t, formatNum, formatDate } = useLanguage();
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'काम भएको' | 'काम नभएको' | 'प्रक्रियामा' | 'on_premises'>('all');
  const [tableDensity, setTableDensity] = useState<'comfortable' | 'compact'>('comfortable');

  // Sorting state
  const [sortField, setSortField] = useState<'sn' | 'arrival_date_bs' | 'visitor_name' | 'work_status'>('sn');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Modals
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorEntry | null>(null);
  const [editingVisitor, setEditingVisitor] = useState<VisitorEntry | null>(null);
  const [editFormData, setEditFormData] = useState({
    work_status: 'काम भएको',
    delay_reason: '',
    follow_up_date_bs: '',
    follow_up_progress: '',
    remarks: '',
    concerned_department: '',
    concerned_officer: ''
  });

  const loadVisitors = async () => {
    setLoading(true);
    const data = await fetchVisitors(search);
    setVisitors(data.records);
    setLoading(false);
  };

  useEffect(() => {
    loadVisitors();
  }, [search]);

  const handleCheckout = async (v: VisitorEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const id = v.id || String(v.sn);
    try {
      await updateVisitor(id, { checkout: true });
      loadVisitors();
      if (selectedVisitor && (selectedVisitor.id === id || String(selectedVisitor.sn) === id)) {
        setSelectedVisitor(prev => prev ? { ...prev, departure_time: language === 'ne' ? 'भर्खरै गएको' : 'Just Departed' } : null);
      }
    } catch (err: any) {
      alert(`Error: ${err.message || 'Could not update'}`);
    }
  };

  const handleOpenEdit = (v: VisitorEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingVisitor(v);
    setEditFormData({
      work_status: v.work_status,
      delay_reason: v.delay_reason && v.delay_reason !== '-' ? v.delay_reason : '',
      follow_up_date_bs: v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '',
      follow_up_progress: v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '',
      remarks: v.remarks && v.remarks !== '-' ? v.remarks : '',
      concerned_department: v.concerned_department,
      concerned_officer: v.concerned_officer || ''
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisitor) return;

    await updateVisitor(editingVisitor.id || String(editingVisitor.sn), {
      work_status: editFormData.work_status,
      delay_reason: editFormData.delay_reason || '-',
      follow_up_date_bs: editFormData.follow_up_date_bs || '-',
      follow_up_progress: editFormData.follow_up_progress || '-',
      remarks: editFormData.remarks || '-',
      concerned_department: editFormData.concerned_department,
      concerned_officer: editFormData.concerned_officer || '-'
    });

    setEditingVisitor(null);
    loadVisitors();
  };

  // Filtered & Sorted Records
  const processedVisitors = useMemo(() => {
    let result = visitors.filter(v => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'on_premises') {
        return !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '';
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
    const total = visitors.length;
    const completed = visitors.filter(v => v.work_status === 'काम भएको').length;
    const delayed = visitors.filter(v => v.work_status === 'काम नभएको').length;
    const inProgress = visitors.filter(v => v.work_status === 'प्रक्रियामा').length;
    const onPremises = visitors.filter(v => !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '').length;
    return { total, completed, delayed, inProgress, onPremises };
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
    const headers = language === 'ne' ? [
      "क्र.सं.", "आएको मिति", "आएको समय", "गएको समय", "सेवाग्राहीको नाम/थर", 
      "ठेगाना", "मोबाइल नं.", "सवारी साधन", "काम (उद्देश्य/व्यहोरा)", 
      "सम्बन्धित शाखा", "सम्बन्धित अधिकारी", "काम भए/नभएको", 
      "काम नहुनको कारण", "पुनः आउने मिति", "FOLLOW UP प्रगति", "कै."
    ] : [
      "S.N.", "Arrival Date", "Arrival Time", "Departure Time", "Visitor Name",
      "Address", "Mobile No.", "Vehicle Used", "Purpose / Description",
      "Concerned Department", "Concerned Officer", "Work Status",
      "Delay Reason", "Next Date BS", "Follow-up Progress", "Remarks"
    ];

    const rows = processedVisitors.map(v => [
      v.sn,
      v.arrival_date_bs,
      v.arrival_time,
      v.departure_time || "-",
      `"${v.visitor_name.replace(/"/g, '""')}"`,
      `"${v.address.replace(/"/g, '""')}"`,
      v.mobile_number,
      v.vehicle_used || "-",
      `"${v.work_description.replace(/"/g, '""')}"`,
      `"${v.concerned_department.replace(/"/g, '""')}"`,
      `"${(v.concerned_officer || "-").replace(/"/g, '""')}"`,
      v.work_status,
      `"${(v.delay_reason || "-").replace(/"/g, '""')}"`,
      v.follow_up_date_bs || "-",
      `"${(v.follow_up_progress || "-").replace(/"/g, '""')}"`,
      `"${(v.remarks || "-").replace(/"/g, '""')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nagarik360_ledger_14col_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const cellPadding = tableDensity === 'compact' ? 'py-2 px-2.5' : 'py-3 px-3.5';

  return (
    <div className="p-4 md:p-6 max-w-full mx-auto space-y-4 font-sans">
      {/* Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-police-950 tracking-tight">
              {t('ledger_title')}
            </h1>
            <span className="bg-police-50 text-police-800 text-[10px] font-semibold px-2 py-0.5 rounded border border-police-200">
              {t('ledger_badge')}
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            {t('ledger_subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Table Density Switcher */}
          <button
            onClick={() => setTableDensity(tableDensity === 'comfortable' ? 'compact' : 'comfortable')}
            title={tableDensity === 'comfortable' ? t('density_compact') : t('density_spacious')}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            {tableDensity === 'comfortable' ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">
              {tableDensity === 'comfortable' ? t('density_compact') : t('density_spacious')}
            </span>
          </button>

          <button
            onClick={loadVisitors}
            title={t('action_refresh')}
            className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Download className="w-3.5 h-3.5 text-zinc-500" />
            <span className="hidden sm:inline">{t('action_export_csv')}</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-500" />
            <span className="hidden sm:inline">{t('action_print')}</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar with Interactive Tabs */}
      <div className="bg-white p-3 rounded-lg border border-zinc-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Interactive Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'all'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200 font-semibold'
            }`}
          >
            <span>{t('tab_all')}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              statusFilter === 'all' ? 'bg-police-900 text-gold-400' : 'bg-white text-police-900 border border-police-200'
            }`}>
              {formatNum(stats.total)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('काम भएको')}
            className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'काम भएको'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-emerald-800 hover:bg-emerald-100 bg-emerald-50 border border-emerald-200 font-semibold'
            }`}
          >
            <span>{t('tab_completed')}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              statusFilter === 'काम भएको' ? 'bg-police-900 text-emerald-300' : 'bg-white text-emerald-800 border border-emerald-200'
            }`}>
              {formatNum(stats.completed)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('काम नभएको')}
            className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'काम नभएको'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-crimson-800 hover:bg-crimson-100 bg-crimson-50 border border-crimson-200 font-semibold'
            }`}
          >
            <span>{t('tab_delayed')}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              statusFilter === 'काम नभएको' ? 'bg-police-900 text-gold-400' : 'bg-white text-crimson-700 border border-crimson-200'
            }`}>
              {formatNum(stats.delayed)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('प्रक्रियामा')}
            className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'प्रक्रियामा'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-amber-800 hover:bg-amber-100 bg-amber-50 border border-amber-200 font-semibold'
            }`}
          >
            <span>{t('tab_in_progress')}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              statusFilter === 'प्रक्रियामा' ? 'bg-police-900 text-amber-300' : 'bg-white text-amber-800 border border-amber-200'
            }`}>
              {formatNum(stats.inProgress)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('on_premises')}
            className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
              statusFilter === 'on_premises'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'text-police-900 hover:bg-police-100 bg-police-50 border border-police-200 font-semibold'
            }`}
          >
            <span>{t('tab_on_premises')}</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
              statusFilter === 'on_premises' ? 'bg-police-900 text-gold-400' : 'bg-white text-police-900 border border-police-200'
            }`}>
              {formatNum(stats.onPremises)}
            </span>
          </button>
        </div>

        {/* Live Search */}
        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder={language === 'ne' ? 'नाम, फोन, ठेगाना, काम वा शाखा...' : 'Search name, phone, address, purpose...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-7 py-1.5 text-xs border border-zinc-200 rounded outline-none focus:border-zinc-400 bg-white text-zinc-900"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2 text-zinc-400 hover:text-zinc-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 14-Column Precision Physical Ledger Table with Security Watermark */}
      <div className="bg-white rounded-lg border border-police-200/90 shadow-xs overflow-hidden relative">
        <div className="overflow-x-auto max-h-[70vh] relative min-h-[420px]">
          {/* Subtle Nepal Police Security Watermark over table ("not that dark, only lightly") */}
          <div 
            className="absolute inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
            aria-hidden="true"
          >
            <img 
              src="/logo.png" 
              alt="Nepal Police Table Watermark" 
              className="w-96 h-96 max-w-[50vw] max-h-[50vh] object-contain opacity-[0.055] pointer-events-none"
            />
          </div>

          <table className="w-full text-left text-xs border-collapse relative z-10 bg-transparent">
            {/* Sticky Header */}
            <thead className="bg-police-50/90 text-police-950 font-bold border-b border-police-200 sticky top-0 z-20 shadow-xs">
              <tr className="divide-x divide-police-100">
                {/* 1. S.N. (Sticky Left) */}
                <th 
                  onClick={() => toggleSort('sn')}
                  className="py-2.5 px-2 w-14 text-center sticky left-0 z-30 bg-police-100/90 text-police-950 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] cursor-pointer hover:bg-police-200 transition whitespace-nowrap"
                  title="Sort by SN"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>{t('col_1_sn')}</span>
                    {sortField === 'sn' && (
                      <span className="text-[10px] text-police-800">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 2. Arrival Date & Time */}
                <th 
                  onClick={() => toggleSort('arrival_date_bs')}
                  className="py-2.5 px-3 min-w-[140px] w-36 cursor-pointer hover:bg-police-100 transition whitespace-nowrap text-police-950"
                  title="Sort by Date"
                >
                  <div className="flex items-center gap-1">
                    <span>{t('col_2_arrival')}</span>
                    {sortField === 'arrival_date_bs' && (
                      <span className="text-[10px] text-police-800">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 3. Departure Time */}
                <th className="py-2.5 px-2 text-center min-w-[110px] w-28 whitespace-nowrap text-police-950">
                  {t('col_3_departure')}
                </th>

                {/* 4. Visitor Name (Sticky Left with Drop-shadow) */}
                <th 
                  onClick={() => toggleSort('visitor_name')}
                  className="py-2.5 px-3 min-w-[160px] w-44 sticky left-14 z-30 bg-police-100/90 text-police-950 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] cursor-pointer hover:bg-police-200 transition whitespace-nowrap"
                  title="Sort by Name"
                >
                  <div className="flex items-center gap-1">
                    <span>{t('col_4_name')}</span>
                    {sortField === 'visitor_name' && (
                      <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 5. Address */}
                <th className="py-2.5 px-3 min-w-[140px] w-36 whitespace-nowrap">{t('col_5_address')}</th>

                {/* 6. Mobile No. */}
                <th className="py-2.5 px-3 min-w-[125px] w-32 font-mono whitespace-nowrap">{t('col_6_mobile')}</th>

                {/* 7. Vehicle */}
                <th className="py-2.5 px-2 text-center min-w-[110px] w-28 whitespace-nowrap">{t('col_7_vehicle')}</th>

                {/* 8. Work Purpose / Details */}
                <th className="py-2.5 px-3 min-w-[260px] max-w-[360px]">{t('col_8_purpose')}</th>

                {/* 9. Concerned Branch / Officer */}
                <th className="py-2.5 px-3 min-w-[160px] w-44 whitespace-nowrap">{t('col_9_dept')}</th>

                {/* 10. Work Status */}
                <th 
                  onClick={() => toggleSort('work_status')}
                  className="py-2.5 px-2 text-center min-w-[120px] w-32 cursor-pointer hover:bg-zinc-200 transition whitespace-nowrap"
                  title="Sort by Status"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>{t('col_10_status')}</span>
                    {sortField === 'work_status' && (
                      <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 11. Delay Reason */}
                <th className="py-2.5 px-3 min-w-[200px] max-w-[300px]">{t('col_11_delay_reason')}</th>

                {/* 12. Next Date */}
                <th className="py-2.5 px-2 text-center min-w-[120px] w-32 whitespace-nowrap">{t('col_12_next_date')}</th>

                {/* 13. Follow-up Progress */}
                <th className="py-2.5 px-3 min-w-[220px] max-w-[320px]">{t('col_13_followup')}</th>

                {/* 14. Remarks */}
                <th className="py-2.5 px-2 text-center min-w-[120px] w-28 whitespace-nowrap">{t('col_14_remarks')}</th>

                {/* 15. Actions (Sticky Right) */}
                <th className="py-2.5 px-2 text-center w-16 sticky right-0 z-30 bg-zinc-100 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap">
                  {t('col_actions')}
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-zinc-200 text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-14 text-center text-zinc-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-zinc-500" />
                    {language === 'ne' ? 'दर्ता पुस्तिका लोड हुँदैछ...' : 'Loading Visitors Ledger...'}
                  </td>
                </tr>
              ) : processedVisitors.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-14 text-center text-zinc-400">
                    {language === 'ne' ? 'कुनै दर्ता रेकर्ड भेटिएन।' : 'No visitor records found.'}
                  </td>
                </tr>
              ) : (
                processedVisitors.map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isPending = v.work_status === 'काम नभएको';
                  const formattedArrival = formatDate(v.arrival_date_bs, v.arrival_time);

                  return (
                    <tr 
                      key={v.id || v.sn}
                      onClick={() => setSelectedVisitor(v)}
                      className="hover:bg-zinc-50 transition-colors duration-100 cursor-pointer divide-x divide-zinc-100 group"
                    >
                      {/* 1. S.N. (Sticky Left) */}
                      <td className={`${cellPadding} text-center font-semibold text-zinc-700 bg-white group-hover:bg-zinc-50 sticky left-0 z-10 font-mono whitespace-nowrap`}>
                        {formatNum(v.sn)}
                      </td>

                      {/* 2. Arrival Date & Time (No Wrap) */}
                      <td className={`${cellPadding} whitespace-nowrap`}>
                        <div className="font-medium text-zinc-900 nepali-date">{formattedArrival.date}</div>
                        <div className="text-[11px] text-zinc-500 font-mono">{formattedArrival.time}</div>
                      </td>

                      {/* 3. Departure Time */}
                      <td className={`${cellPadding} text-center whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                        {v.departure_time && v.departure_time !== '-' && v.departure_time.trim() !== '' ? (
                          <span className="font-mono text-zinc-700 text-xs">
                            {formatDate('', v.departure_time).time || v.departure_time}
                          </span>
                        ) : (
                          <button
                            onClick={(e) => handleCheckout(v, e)}
                            title={language === 'ne' ? 'प्रस्थान समय दर्ता गर्नुहोस्' : 'Check out visitor'}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 transition"
                          >
                            <span>{t('action_depart')}</span>
                          </button>
                        )}
                      </td>

                      {/* 4. Visitor Name (Sticky Left) */}
                      <td className={`${cellPadding} font-semibold text-zinc-900 sticky left-14 z-10 bg-white group-hover:bg-zinc-50 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap`}>
                        {v.visitor_name}
                      </td>

                      {/* 5. Address */}
                      <td className={`${cellPadding} text-zinc-600 whitespace-nowrap`}>
                        {v.address}
                      </td>

                      {/* 6. Mobile No. */}
                      <td className={`${cellPadding} font-mono font-medium text-zinc-800 whitespace-nowrap`}>
                        {formatNum(v.mobile_number)}
                      </td>

                      {/* 7. Vehicle */}
                      <td className={`${cellPadding} text-center text-zinc-600 text-[11px] whitespace-nowrap`}>
                        {v.vehicle_used || '-'}
                      </td>

                      {/* 8. Work Purpose / Details */}
                      <td className={`${cellPadding} text-zinc-800 font-normal leading-relaxed`}>
                        {v.work_description}
                      </td>

                      {/* 9. Concerned Branch / Officer */}
                      <td className={`${cellPadding} text-zinc-800`}>
                        <div className="font-medium text-zinc-900">{v.concerned_department}</div>
                        {v.concerned_officer && (
                          <div className="text-[11px] text-zinc-500">{v.concerned_officer}</div>
                        )}
                      </td>

                      {/* 10. Work Status Badge */}
                      <td className={`${cellPadding} text-center whitespace-nowrap`}>
                        <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium border ${
                          isDone 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60' 
                            : isPending 
                            ? 'bg-rose-50 text-rose-700 border-rose-200/60' 
                            : 'bg-amber-50 text-amber-700 border-amber-200/60'
                        }`}>
                          {isDone ? t('status_completed') : isPending ? t('status_delayed') : t('status_in_progress')}
                        </span>
                      </td>

                      {/* 11. Delay Reason */}
                      <td className={`${cellPadding} text-zinc-700 text-xs leading-relaxed`}>
                        {v.delay_reason && v.delay_reason !== '-' ? (
                          <span className="text-zinc-700">{v.delay_reason}</span>
                        ) : (
                          <span className="text-zinc-400">-</span>
                        )}
                      </td>

                      {/* 12. Next Visit Date (No Multi-line Wrap) */}
                      <td className={`${cellPadding} text-center whitespace-nowrap font-mono text-zinc-700 nepali-date`}>
                        {v.follow_up_date_bs && v.follow_up_date_bs !== '-' 
                          ? formatDate(v.follow_up_date_bs).date 
                          : '-'}
                      </td>

                      {/* 13. Follow-up Progress */}
                      <td className={`${cellPadding} text-zinc-700 text-xs leading-relaxed`}>
                        {v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '-'}
                      </td>

                      {/* 14. Remarks */}
                      <td className={`${cellPadding} text-zinc-500 text-xs`}>
                        {v.remarks && v.remarks !== '-' ? v.remarks : '-'}
                      </td>

                      {/* 15. Actions (Sticky Right) */}
                      <td className={`${cellPadding} text-center sticky right-0 z-10 bg-white group-hover:bg-zinc-50 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) => handleOpenEdit(v, e)}
                          title={t('action_edit')}
                          className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Citizen Record Sheet Modal (Full 14-Column Slip) */}
      {selectedVisitor && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl border border-zinc-200 w-full max-w-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 bg-white border-b border-zinc-200 text-zinc-900 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="bg-zinc-100 text-zinc-700 text-[11px] font-mono font-medium px-2 py-0.5 rounded border border-zinc-200">
                    {language === 'ne' ? `क्र.सं. ${formatNum(selectedVisitor.sn)}` : `S.N. ${formatNum(selectedVisitor.sn)}`}
                  </span>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {language === 'ne' ? 'नागरिक दर्ता विवरण पत्र (14-Column Ledger Sheet)' : 'Citizen Ledger Entry Dossier'}
                  </h3>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">{t('org_name')} | {t('dept_name')}</p>
              </div>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="p-1 rounded text-zinc-400 hover:text-zinc-700 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sheet Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Citizen Details */}
              <div className="grid grid-cols-2 gap-4 p-3.5 bg-zinc-50 rounded border border-zinc-200 text-xs">
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_4_name')}</span>
                  <span className="font-semibold text-zinc-900 text-sm">{selectedVisitor.visitor_name}</span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_5_address')}</span>
                  <span className="font-medium text-zinc-800">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_6_mobile')}</span>
                  <span className="font-mono text-zinc-800">{formatNum(selectedVisitor.mobile_number)}</span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_7_vehicle')}</span>
                  <span className="text-zinc-800">{selectedVisitor.vehicle_used || '-'}</span>
                </div>
              </div>

              {/* Timing */}
              <div className="grid grid-cols-2 gap-4 p-3.5 bg-zinc-50 rounded border border-zinc-200 text-xs">
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_2_arrival')}</span>
                  <span className="font-mono text-zinc-800 nepali-date">
                    {formatDate(selectedVisitor.arrival_date_bs, selectedVisitor.arrival_time).date} ({formatDate(selectedVisitor.arrival_date_bs, selectedVisitor.arrival_time).time})
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_3_departure')}</span>
                  <span className="font-mono text-zinc-800">
                    {selectedVisitor.departure_time || (language === 'ne' ? 'कार्यालय भित्र उपस्थित' : 'Inside Office')}
                  </span>
                </div>
              </div>

              {/* Purpose & Department */}
              <div className="p-3.5 bg-zinc-50 rounded border border-zinc-200 text-xs space-y-2">
                <div>
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_8_purpose')}</span>
                  <p className="text-zinc-900 mt-0.5 leading-relaxed font-normal">{selectedVisitor.work_description}</p>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-zinc-200/60">
                  <div>
                    <span className="text-zinc-500 text-[11px] block font-medium">{t('col_9_dept')}</span>
                    <span className="font-medium text-zinc-900">{selectedVisitor.concerned_department}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 text-[11px] block font-medium">{t('col_10_status')}</span>
                    <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                      selectedVisitor.work_status === 'काम भएको'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                        : selectedVisitor.work_status === 'काम नभएको'
                        ? 'bg-rose-50 text-rose-700 border-rose-200/60'
                        : 'bg-amber-50 text-amber-700 border-amber-200/60'
                    }`}>
                      {selectedVisitor.work_status === 'काम भएको' ? t('status_completed') : selectedVisitor.work_status === 'काम नभएको' ? t('status_delayed') : t('status_in_progress')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Delay and Follow-up */}
              {(selectedVisitor.delay_reason || selectedVisitor.follow_up_progress) && (
                <div className="p-3.5 bg-zinc-50 rounded border border-zinc-200 text-xs space-y-2">
                  {selectedVisitor.delay_reason && selectedVisitor.delay_reason !== '-' && (
                    <div>
                      <span className="text-zinc-500 text-[11px] block font-medium">{t('col_11_delay_reason')}</span>
                      <p className="text-zinc-900 font-normal">{selectedVisitor.delay_reason}</p>
                    </div>
                  )}
                  {selectedVisitor.follow_up_date_bs && selectedVisitor.follow_up_date_bs !== '-' && (
                    <div>
                      <span className="text-zinc-500 text-[11px] block font-medium">{t('col_12_next_date')}</span>
                      <p className="font-mono text-zinc-800 nepali-date">{formatDate(selectedVisitor.follow_up_date_bs).date}</p>
                    </div>
                  )}
                  {selectedVisitor.follow_up_progress && selectedVisitor.follow_up_progress !== '-' && (
                    <div>
                      <span className="text-zinc-500 text-[11px] block font-medium">{t('col_13_followup')}</span>
                      <p className="text-zinc-900 font-normal">{selectedVisitor.follow_up_progress}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Remarks */}
              {selectedVisitor.remarks && selectedVisitor.remarks !== '-' && (
                <div className="p-3 bg-zinc-50 rounded border border-zinc-200 text-xs">
                  <span className="text-zinc-500 text-[11px] block font-medium">{t('col_14_remarks')}</span>
                  <span className="text-zinc-800">{selectedVisitor.remarks}</span>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
              <div className="text-[11px] text-zinc-500">
                {t('org_name')} — {t('dept_name')}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-white transition flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{t('action_print')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVisitor(null)}
                  className="px-4 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition"
                >
                  {t('action_close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Record Modal */}
      {editingVisitor && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl border border-zinc-200 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-zinc-200 text-zinc-900 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  {language === 'ne' ? `दर्ता क्र.सं. ${formatNum(editingVisitor.sn)} अद्यावधिक` : `Update Entry S.N. ${formatNum(editingVisitor.sn)}`}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {editingVisitor.visitor_name} ({editingVisitor.concerned_department})
                </p>
              </div>
              <button 
                onClick={() => setEditingVisitor(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t('col_10_status')}
                </label>
                <select
                  value={editFormData.work_status}
                  onChange={(e) => setEditFormData({ ...editFormData, work_status: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none bg-white font-medium text-zinc-900"
                >
                  <option value="काम भएको">{language === 'ne' ? 'काम भएको (Completed)' : 'Completed'}</option>
                  <option value="काम नभएको">{language === 'ne' ? 'काम नभएको (Not Completed / Delayed)' : 'Not Completed / Delayed'}</option>
                  <option value="प्रक्रियामा">{language === 'ne' ? 'प्रक्रियामा (In Progress)' : 'In Progress'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t('col_11_delay_reason')}
                </label>
                <textarea
                  rows={2}
                  value={editFormData.delay_reason}
                  onChange={(e) => setEditFormData({ ...editFormData, delay_reason: e.target.value })}
                  placeholder={language === 'ne' ? 'कागजात अपुग वा कारण...' : 'Reason for delay...'}
                  className="w-full text-xs border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t('col_12_next_date')}
                </label>
                <input
                  type="text"
                  value={editFormData.follow_up_date_bs}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_date_bs: e.target.value })}
                  placeholder="2081/06/02"
                  className="w-full text-xs border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none font-mono text-zinc-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t('col_13_followup')}
                </label>
                <textarea
                  rows={2}
                  value={editFormData.follow_up_progress}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_progress: e.target.value })}
                  placeholder={language === 'ne' ? 'सम्पादित काम, सहमति वा समाधान विवरण...' : 'Progress description...'}
                  className="w-full text-xs border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900 resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {t('col_9_dept')}
                  </label>
                  <input
                    type="text"
                    value={editFormData.concerned_department}
                    onChange={(e) => setEditFormData({ ...editFormData, concerned_department: e.target.value })}
                    className="w-full text-xs border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {t('col_14_remarks')}
                  </label>
                  <input
                    type="text"
                    value={editFormData.remarks}
                    onChange={(e) => setEditFormData({ ...editFormData, remarks: e.target.value })}
                    className="w-full text-xs border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditingVisitor(null)}
                  className="px-3.5 py-1.5 rounded border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition"
                >
                  {t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
