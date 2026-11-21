import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Search, 
  Filter, 
  Download, 
  Printer, 
  RefreshCw, 
  Edit3, 
  X,
  LogOut,
  ArrowUpDown,
  Maximize2,
  Minimize2,
  CheckCircle,
  ClockAlert,
  UserCheck,
  ChevronDown
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';

export const Visitors: React.FC = () => {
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
        setSelectedVisitor(prev => prev ? { ...prev, departure_time: 'भर्खरै गएको' } : null);
      }
    } catch (err: any) {
      alert(`त्रुटि: ${err.message || 'अद्यावधिक गर्न सकिएन'}`);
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
    const headers = [
      "क्र.सं.", "आएको मिति", "आएको समय", "गएको समय", "सेवाग्राहीको नाम/थर", 
      "ठेगाना", "मोबाइल नं.", "सवारी साधन", "काम (उद्देश्य/व्यहोरा)", 
      "सम्बन्धित शाखा", "सम्बन्धित अधिकारी", "काम भए/नभएको", 
      "काम नहुनको कारण", "पुनः आउने मिति", "FOLLOW UP प्रगति", "कै."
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
    link.setAttribute("download", `nagarik_register_14col_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const cellPadding = tableDensity === 'compact' ? 'py-1.5 px-2.5' : 'py-3 px-3';

  return (
    <div className="p-4 md:p-6 max-w-full mx-auto space-y-4">
      {/* Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              आधिकारिक नागरिक दर्ता पुस्तिका (१४ स्तम्भ डिजिटल लेजर)
            </h1>
            <span className="bg-crimson-800 text-white text-[10px] font-bold px-2.5 py-0.5 rounded uppercase tracking-wide">
              14-Column Ledger
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            प्रहरी कार्यालयको सक्कल हस्तलिखित दर्ता किताब अनुसारको पूर्ण १४ स्तम्भीय आधिकारिक डिजिटल लेजर
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Table Density Switcher */}
          <button
            onClick={() => setTableDensity(tableDensity === 'comfortable' ? 'compact' : 'comfortable')}
            title={tableDensity === 'comfortable' ? 'Switch to Compact View (सघन ढाँचा)' : 'Switch to Comfortable View (विस्तृत ढाँचा)'}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition"
          >
            {tableDensity === 'comfortable' ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{tableDensity === 'comfortable' ? 'सघन (Compact)' : 'विस्तृत (Spacious)'}</span>
          </button>

          <button
            onClick={loadVisitors}
            title="Refresh Ledger"
            className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-xs hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Print</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar with Interactive Tabs */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Interactive Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs font-bold'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>सबै (All)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusFilter === 'all' ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {toNepaliDigits(stats.total)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('काम भएको')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              statusFilter === 'काम भएको'
                ? 'bg-emerald-700 text-white shadow-xs font-bold'
                : 'text-emerald-700 hover:bg-emerald-50'
            }`}
          >
            <span>काम भएको (Done)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusFilter === 'काम भएको' ? 'bg-emerald-800 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
              {toNepaliDigits(stats.completed)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('काम नभएको')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              statusFilter === 'काम नभएको'
                ? 'bg-rose-700 text-white shadow-xs font-bold'
                : 'text-rose-700 hover:bg-rose-50'
            }`}
          >
            <span>काम नभएको (Delayed)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusFilter === 'काम नभएको' ? 'bg-rose-800 text-white' : 'bg-rose-100 text-rose-800'}`}>
              {toNepaliDigits(stats.delayed)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('प्रक्रियामा')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              statusFilter === 'प्रक्रियामा'
                ? 'bg-amber-700 text-white shadow-xs font-bold'
                : 'text-amber-700 hover:bg-amber-50'
            }`}
          >
            <span>प्रक्रियामा (In Progress)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusFilter === 'प्रक्रियामा' ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-800'}`}>
              {toNepaliDigits(stats.inProgress)}
            </span>
          </button>

          <button
            onClick={() => setStatusFilter('on_premises')}
            className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
              statusFilter === 'on_premises'
                ? 'bg-blue-700 text-white shadow-xs font-bold'
                : 'text-blue-700 hover:bg-blue-50'
            }`}
          >
            <span>कार्यालय भित्र (On Premises)</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusFilter === 'on_premises' ? 'bg-blue-800 text-white' : 'bg-blue-100 text-blue-800'}`}>
              {toNepaliDigits(stats.onPremises)}
            </span>
          </button>
        </div>

        {/* Live Search */}
        <div className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="नाम, फोन, ठेगाना, काम वा शाखा..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-7 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-crimson-800 bg-white"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 14-Column Ledger Table with Sticky Columns and Responsive Horizontal Scroll */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden relative">
        <div className="overflow-x-auto max-h-[calc(100vh-250px)]">
          <table className="w-full text-left text-xs border-collapse">
            {/* Sticky Header */}
            <thead className="bg-slate-100/95 text-slate-800 font-bold border-b border-slate-300 select-none sticky top-0 z-30 backdrop-blur-xs">
              <tr className="divide-x divide-slate-200 shadow-xs">
                {/* 1. S.N. (Sticky Left) */}
                <th 
                  onClick={() => toggleSort('sn')}
                  className="py-3 px-2 text-center w-12 sticky left-0 z-30 bg-slate-100 cursor-pointer hover:bg-slate-200 transition"
                  title="Sort by S.N."
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>१. क्र.सं.</span>
                    {sortField === 'sn' && (
                      <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 2. Arrival Date & Time */}
                <th 
                  onClick={() => toggleSort('arrival_date_bs')}
                  className="py-3 px-3 w-32 cursor-pointer hover:bg-slate-200 transition"
                  title="Sort by Date"
                >
                  <div className="flex items-center gap-1">
                    <span>२. आएको मिति, समय</span>
                    {sortField === 'arrival_date_bs' && (
                      <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 3. Departure Time */}
                <th className="py-3 px-2 text-center w-28">३. गएको समय</th>

                {/* 4. Visitor Name (Sticky Left with Drop-shadow) */}
                <th 
                  onClick={() => toggleSort('visitor_name')}
                  className="py-3 px-3 w-48 sticky left-12 z-30 bg-slate-100 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] cursor-pointer hover:bg-slate-200 transition"
                  title="Sort by Name"
                >
                  <div className="flex items-center gap-1">
                    <span>४. सेवाग्राहीको नाम/थर</span>
                    {sortField === 'visitor_name' && (
                      <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 5. Address */}
                <th className="py-3 px-3 w-36">५. ठेगाना</th>

                {/* 6. Mobile No. */}
                <th className="py-3 px-3 w-32 font-mono">६. मोबाइल नं.</th>

                {/* 7. Vehicle */}
                <th className="py-3 px-2 text-center w-24">७. सवारी साधन</th>

                {/* 8. Work Purpose / Details */}
                <th className="py-3 px-3 min-w-[240px]">८. काम (उद्देश्य/व्यहोरा)</th>

                {/* 9. Concerned Branch / Officer */}
                <th className="py-3 px-3 w-44">९. सम्बन्धित शाखा / अधिकारी</th>

                {/* 10. Work Status */}
                <th 
                  onClick={() => toggleSort('work_status')}
                  className="py-3 px-2 text-center w-28 cursor-pointer hover:bg-slate-200 transition"
                  title="Sort by Status"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>१०. काम भए/नभएको</span>
                    {sortField === 'work_status' && (
                      <span className="text-[10px]">{sortAsc ? '▲' : '▼'}</span>
                    )}
                  </div>
                </th>

                {/* 11. Delay Reason */}
                <th className="py-3 px-3 min-w-[190px]">११. काम नहुनको कारण</th>

                {/* 12. Next Date */}
                <th className="py-3 px-2 text-center w-28">१२. पुनः आउने मिति</th>

                {/* 13. Follow-up Progress */}
                <th className="py-3 px-3 min-w-[200px]">१३. FOLLOW UP प्रगति / समाधान</th>

                {/* 14. Remarks */}
                <th className="py-3 px-2 text-center w-20">१४. कै.</th>

                {/* 15. Actions (Sticky Right) */}
                <th className="py-3 px-2 text-center w-16 sticky right-0 z-30 bg-slate-100 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                  कार्य
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-14 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-crimson-800" />
                    दर्ता पुस्तिका लोड हुँदैछ...
                  </td>
                </tr>
              ) : processedVisitors.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-14 text-center text-slate-400">
                    कुनै दर्ता रेकर्ड भेटिएन।
                  </td>
                </tr>
              ) : (
                processedVisitors.map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isPending = v.work_status === 'काम नभएको';
                  const isOnPremises = !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '';

                  return (
                    <tr 
                      key={v.id || v.sn}
                      onClick={() => setSelectedVisitor(v)}
                      className="hover:bg-slate-50 transition-colors duration-100 cursor-pointer divide-x divide-slate-100 group"
                    >
                      {/* 1. S.N. (Sticky Left) */}
                      <td className={`${cellPadding} text-center font-bold text-slate-700 bg-white group-hover:bg-slate-50 sticky left-0 z-10 font-mono`}>
                        {toNepaliDigits(v.sn)}
                      </td>

                      {/* 2. Arrival Date & Time */}
                      <td className={cellPadding}>
                        <div className="font-bold text-slate-900">{v.arrival_date_bs}</div>
                        <div className="text-[11px] text-slate-500 font-mono font-medium">{v.arrival_time}</div>
                      </td>

                      {/* 3. Departure Time */}
                      <td className={`${cellPadding} text-center`} onClick={(e) => e.stopPropagation()}>
                        {isOnPremises ? (
                          <button
                            onClick={(e) => handleCheckout(v, e)}
                            title="Record Departure / प्रस्थान प्रमाणित गर्नुहोस्"
                            className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 px-2 py-0.5 rounded text-[10px] font-bold transition shadow-2xs active:scale-95"
                          >
                            प्रस्थान
                          </button>
                        ) : (
                          <span className="font-mono text-slate-800 font-semibold text-[11px]">
                            {v.departure_time}
                          </span>
                        )}
                      </td>

                      {/* 4. Visitor Name (Sticky Left with Drop-shadow) */}
                      <td className={`${cellPadding} font-bold text-slate-900 sticky left-12 z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] group-hover:text-crimson-800 transition`}>
                        {v.visitor_name}
                      </td>

                      {/* 5. Address */}
                      <td className={`${cellPadding} text-slate-600`}>
                        {v.address}
                      </td>

                      {/* 6. Mobile No. */}
                      <td className={`${cellPadding} font-mono font-medium text-slate-800`}>
                        {v.mobile_number}
                      </td>

                      {/* 7. Vehicle */}
                      <td className={`${cellPadding} text-center text-slate-500 text-[11px]`}>
                        {v.vehicle_used || '-'}
                      </td>

                      {/* 8. Work Purpose / Details */}
                      <td className={`${cellPadding} text-slate-800 font-medium leading-relaxed`}>
                        {v.work_description}
                      </td>

                      {/* 9. Concerned Branch / Officer */}
                      <td className={cellPadding}>
                        <div className="font-bold text-slate-900">{v.concerned_department}</div>
                        {v.concerned_officer && v.concerned_officer !== '-' && (
                          <div className="text-[11px] text-slate-600 font-medium">{v.concerned_officer}</div>
                        )}
                      </td>

                      {/* 10. Work Status Badge */}
                      <td className={`${cellPadding} text-center`}>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isDone 
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                            : isPending 
                            ? 'bg-rose-100 text-rose-800 border border-rose-300' 
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isDone ? 'bg-emerald-500' : isPending ? 'bg-rose-500' : 'bg-amber-500 animate-pulse'}`} />
                          {v.work_status}
                        </span>
                      </td>

                      {/* 11. Delay Reason */}
                      <td className={`${cellPadding} text-[11px]`}>
                        {isPending ? (
                          <span className="text-rose-700 font-bold">{v.delay_reason}</span>
                        ) : (
                          <span className="text-slate-400">{v.delay_reason || '-'}</span>
                        )}
                      </td>

                      {/* 12. Next Date */}
                      <td className={`${cellPadding} text-center font-mono text-[11px] font-semibold text-slate-800`}>
                        {v.follow_up_date_bs || '-'}
                      </td>

                      {/* 13. Follow-up Progress */}
                      <td className={`${cellPadding} text-[11px] text-slate-700`}>
                        {v.follow_up_progress || '-'}
                      </td>

                      {/* 14. Remarks */}
                      <td className={`${cellPadding} text-center text-slate-500 text-[11px]`}>
                        {v.remarks || '-'}
                      </td>

                      {/* 15. Actions (Sticky Right) */}
                      <td className={`${cellPadding} text-center sticky right-0 z-10 bg-white group-hover:bg-slate-50 shadow-[-2px_0_5px_-2px_rgba(0,0,0,0.1)]`} onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={(e) => handleOpenEdit(v, e)}
                          title="सम्पादन गर्नुहोस् (Edit Record)"
                          className="p-1.5 text-slate-600 hover:text-crimson-800 hover:bg-slate-100 rounded-md transition"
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

        {/* Footer Ledger Bar with Count */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-600">
          <div>
            <span>कुल प्रविष्टिहरू: </span>
            <span className="font-bold text-slate-900">{toNepaliDigits(processedVisitors.length)}</span>
            <span className="text-slate-400 ml-1">({processedVisitors.length} rows displayed)</span>
          </div>
          <div className="text-[11px] text-slate-500">
            * कुनै पनि पङ्क्तिमा क्लिक गरी विस्तृत आधिकारिक दर्ता पत्र हेर्न सक्नुहुन्छ।
          </div>
        </div>
      </div>

      {/* Citizen Record Sheet Modal (Full 14-Column Slip) */}
      {selectedVisitor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-crimson-950 via-crimson-900 to-crimson-950 text-white flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="bg-white/20 text-white text-[11px] font-mono font-bold px-2 py-0.5 rounded">
                    क्र.सं. {toNepaliDigits(selectedVisitor.sn)}
                  </span>
                  <h3 className="text-base font-bold">नागरिक दर्ता विवरण पत्र (14-Column Ledger Sheet)</h3>
                </div>
                <p className="text-xs text-crimson-200 mt-0.5">नेपाल प्रहरी | नागरिक सहायता तथा सेवाग्राही अभिलेख</p>
              </div>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="p-1 rounded-lg text-crimson-200 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sheet Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Citizen Details */}
              <div className="grid grid-cols-2 gap-4 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 text-[11px] block font-semibold">४. सेवाग्राहीको नाम/थर</span>
                  <span className="font-bold text-slate-900 text-sm">{selectedVisitor.visitor_name}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block font-semibold">५. ठेगाना</span>
                  <span className="font-semibold text-slate-800">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block font-semibold">६. मोबाइल नम्बर</span>
                  <span className="font-mono font-bold text-slate-800">{selectedVisitor.mobile_number}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block font-semibold">७. सवारी साधन</span>
                  <span className="font-semibold text-slate-800">{selectedVisitor.vehicle_used || '-'}</span>
                </div>
              </div>

              {/* Time Details */}
              <div className="grid grid-cols-2 gap-4 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 text-[11px] block font-semibold">२. आएको मिति र समय</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.arrival_date_bs} ({selectedVisitor.arrival_time})</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block font-semibold">३. गएको समय (Departure)</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.departure_time || 'कार्यालय भित्रै (On Premises)'}</span>
                </div>
              </div>

              {/* Purpose & Branch */}
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-600 text-[11px] block font-bold mb-1">८. काम (उद्देश्य / व्यहोरा)</span>
                  <div className="p-3 bg-white border border-slate-200 rounded-lg text-slate-800 font-medium leading-relaxed shadow-2xs">
                    {selectedVisitor.work_description}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-slate-600 text-[11px] block font-bold">९. सम्बन्धित शाखा / अधिकृत</span>
                    <span className="font-bold text-slate-900">{selectedVisitor.concerned_department}</span>
                    {selectedVisitor.concerned_officer && selectedVisitor.concerned_officer !== '-' && (
                      <span className="block text-slate-600 font-medium">{selectedVisitor.concerned_officer}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-600 text-[11px] block font-bold">१०. काम भए/नभएको</span>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold mt-0.5 ${
                      selectedVisitor.work_status === 'काम भएको' 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : selectedVisitor.work_status === 'काम नभएको' 
                        ? 'bg-rose-100 text-rose-800' 
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {selectedVisitor.work_status}
                    </span>
                  </div>
                </div>

                {selectedVisitor.delay_reason && selectedVisitor.delay_reason !== '-' && (
                  <div>
                    <span className="text-rose-700 text-[11px] block font-bold mb-1">११. काम नहुनको कारण (Delay Reason)</span>
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-900 font-semibold">
                      {selectedVisitor.delay_reason}
                    </div>
                  </div>
                )}

                {selectedVisitor.follow_up_date_bs && selectedVisitor.follow_up_date_bs !== '-' && (
                  <div>
                    <span className="text-amber-800 text-[11px] block font-bold mb-1">१२. पुनः आउने मिति</span>
                    <div className="font-mono font-bold text-slate-800">
                      {selectedVisitor.follow_up_date_bs}
                    </div>
                  </div>
                )}

                {selectedVisitor.follow_up_progress && selectedVisitor.follow_up_progress !== '-' && (
                  <div>
                    <span className="text-slate-700 text-[11px] block font-bold mb-1">१३. FOLLOW UP प्रगति / समाधान</span>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                      {selectedVisitor.follow_up_progress}
                    </div>
                  </div>
                )}

                {selectedVisitor.remarks && selectedVisitor.remarks !== '-' && (
                  <div>
                    <span className="text-slate-500 text-[11px] block font-semibold mb-1">१४. कै. (Remarks)</span>
                    <div className="text-slate-700">{selectedVisitor.remarks}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-3.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-2xs transition"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" />
                <span>रसिद प्रिन्ट गर्नुहोस्</span>
              </button>

              <div className="flex items-center gap-2">
                {(!selectedVisitor.departure_time || selectedVisitor.departure_time === '-') && (
                  <button
                    onClick={() => handleCheckout(selectedVisitor)}
                    className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-2xs transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>प्रस्थान प्रमाणित गर्नुहोस्</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedVisitor(null)}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition"
                >
                  बन्द गर्नुहोस्
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Record Modal */}
      {editingVisitor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  दर्ता क्र.सं. {toNepaliDigits(editingVisitor.sn)} अद्यावधिक
                </h3>
                <p className="text-[11px] text-slate-300">
                  {editingVisitor.visitor_name} ({editingVisitor.concerned_department})
                </p>
              </div>
              <button 
                onClick={() => setEditingVisitor(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १०. काम भए/नभएको (Work Status)
                </label>
                <select
                  value={editFormData.work_status}
                  onChange={(e) => setEditFormData({ ...editFormData, work_status: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none bg-white font-medium"
                >
                  <option value="काम भएको">काम भएको (Completed)</option>
                  <option value="काम नभएको">काम नभएको (Not Completed / Delayed)</option>
                  <option value="प्रक्रियामा">प्रक्रियामा (In Progress)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ११. काम नहुनको कारण (Reason if Delayed/Pending)
                </label>
                <textarea
                  rows={2}
                  value={editFormData.delay_reason}
                  onChange={(e) => setEditFormData({ ...editFormData, delay_reason: e.target.value })}
                  placeholder="कागजात अपुग वा कारण..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १२. पुनः आउने मिति (Next Follow-up Date BS)
                </label>
                <input
                  type="text"
                  value={editFormData.follow_up_date_bs}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_date_bs: e.target.value })}
                  placeholder="२०८१।०६।०२"
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १३. FOLLOW UP प्रगति / समाधान (Follow-up Progress)
                </label>
                <textarea
                  rows={2}
                  value={editFormData.follow_up_progress}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_progress: e.target.value })}
                  placeholder="सम्पादित काम, सहमति वा समाधान विवरण..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ९. सम्बन्धित शाखा
                  </label>
                  <input
                    type="text"
                    value={editFormData.concerned_department}
                    onChange={(e) => setEditFormData({ ...editFormData, concerned_department: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    १४. कै. (Remarks)
                  </label>
                  <input
                    type="text"
                    value={editFormData.remarks}
                    onChange={(e) => setEditFormData({ ...editFormData, remarks: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingVisitor(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  रद्द गर्नुहोस्
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-crimson-800 hover:bg-crimson-900 text-white text-xs font-bold shadow-sm transition"
                >
                  सुरक्षित गर्नुहोस् (Save)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
