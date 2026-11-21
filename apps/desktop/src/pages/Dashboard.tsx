import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  ArrowRight, 
  Search, 
  LogOut,
  RefreshCw,
  BookOpen,
  Printer,
  X,
  FileSpreadsheet
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';
import { NavTab } from '../components/layout/Sidebar';

interface DashboardProps {
  onNavigate: (tab: NavTab) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'completed' | 'pending' | 'on_premises'>('all');
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorEntry | null>(null);
  const [checkoutLoadingId, setCheckoutLoadingId] = useState<string | null>(null);

  const [stats, setStats] = useState({
    total: 10,
    done: 8,
    notDone: 1,
    inProgress: 1,
    onPremises: 3
  });

  const loadData = async () => {
    setLoading(true);
    const data = await fetchVisitors(searchTerm);
    setVisitors(data.records);
    if (data.stats) {
      setStats(data.stats);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [searchTerm]);

  const handleCheckout = async (v: VisitorEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const id = v.id || String(v.sn);
    setCheckoutLoadingId(id);

    try {
      await updateVisitor(id, { checkout: true });
      await loadData();
      if (selectedVisitor && (selectedVisitor.id === id || String(selectedVisitor.sn) === id)) {
        setSelectedVisitor(prev => prev ? { ...prev, departure_time: 'भर्खरै गएको' } : null);
      }
    } catch (err: any) {
      alert(`त्रुटि: ${err.message || 'अद्यावधिक हुन सकेन'}`);
    } finally {
      setCheckoutLoadingId(null);
    }
  };

  const filteredVisitors = visitors.filter(v => {
    if (activeFilter === 'completed') {
      return v.work_status === 'काम भएको';
    }
    if (activeFilter === 'pending') {
      return v.work_status === 'काम नभएको' || v.work_status === 'प्रक्रियामा';
    }
    if (activeFilter === 'on_premises') {
      return !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '';
    }
    return true;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-200">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            कार्यसम्पादन ड्यासबोर्ड (Operational Overview)
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            सेवाग्राही दर्ता, शाखागत कार्यप्रवाह तथा प्रगति अनुगमन
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('new_entry')}
            className="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 text-white px-3 py-1.5 rounded-md text-xs font-medium shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>नयाँ दर्ता (New Entry)</span>
          </button>

          <button
            onClick={() => onNavigate('visitors')}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded-md text-xs font-medium shadow-xs transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
            <span>दर्ता पुस्तिका (14-Col)</span>
          </button>
        </div>
      </div>

      {/* 4 Minimal Metric Cards (Click to Filter Table) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Total Registered */}
        <div 
          onClick={() => setActiveFilter('all')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'all'
              ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
              : 'bg-white hover:border-zinc-300 text-zinc-900 border-zinc-200 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === 'all' ? 'text-zinc-400' : 'text-zinc-500'}`}>
              कुल दर्ता (Total)
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
              activeFilter === 'all' ? 'bg-zinc-800 text-zinc-300' : 'bg-zinc-100 text-zinc-600'
            }`}>
              १०
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight mt-1">
            {toNepaliDigits(stats.total)}
          </div>
        </div>

        {/* Completed */}
        <div 
          onClick={() => setActiveFilter('completed')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'completed'
              ? 'bg-emerald-900 text-white border-emerald-900 shadow-xs'
              : 'bg-white hover:border-zinc-300 text-zinc-900 border-zinc-200 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === 'completed' ? 'text-emerald-300' : 'text-zinc-500'}`}>
              सम्पन्न (Done)
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
              activeFilter === 'completed' ? 'bg-emerald-800 text-emerald-100' : 'bg-emerald-50 text-emerald-700'
            }`}>
              {Math.round((stats.done / (stats.total || 1)) * 100)}%
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'completed' ? 'text-white' : 'text-emerald-700'}`}>
            {toNepaliDigits(stats.done)}
          </div>
        </div>

        {/* Pending Delays */}
        <div 
          onClick={() => setActiveFilter('pending')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'pending'
              ? 'bg-rose-900 text-white border-rose-900 shadow-xs'
              : 'bg-white hover:border-zinc-300 text-zinc-900 border-zinc-200 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === 'pending' ? 'text-rose-300' : 'text-zinc-500'}`}>
              बाँकी / ढिलाइ (Pending)
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
              activeFilter === 'pending' ? 'bg-rose-800 text-rose-100' : 'bg-rose-50 text-rose-700'
            }`}>
              {stats.notDone}
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'pending' ? 'text-white' : 'text-rose-700'}`}>
            {toNepaliDigits(stats.notDone)}
          </div>
        </div>

        {/* Active In Office */}
        <div 
          onClick={() => setActiveFilter('on_premises')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'on_premises'
              ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
              : 'bg-white hover:border-zinc-300 text-zinc-900 border-zinc-200 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-medium ${activeFilter === 'on_premises' ? 'text-blue-300' : 'text-zinc-500'}`}>
              कार्यालय भित्र (Inside)
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
              activeFilter === 'on_premises' ? 'bg-blue-800 text-blue-100' : 'bg-blue-50 text-blue-700'
            }`}>
              {stats.onPremises}
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'on_premises' ? 'text-white' : 'text-blue-700'}`}>
            {toNepaliDigits(stats.onPremises)}
          </div>
        </div>
      </div>

      {/* Main Table Section */}
      <div className="bg-white rounded-lg border border-zinc-200 shadow-2xs overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="p-3 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-zinc-50/50">
          <div className="flex items-center gap-1.5">
            {[
              { key: 'all', label: 'सबै (All)', count: stats.total },
              { key: 'completed', label: 'सम्पन्न (Done)', count: stats.done },
              { key: 'pending', label: 'बाँकी (Pending)', count: stats.notDone },
              { key: 'on_premises', label: 'कार्यालय भित्र (Inside)', count: stats.onPremises },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key as any)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  activeFilter === tab.key
                    ? 'bg-white text-zinc-900 border border-zinc-300 shadow-2xs font-semibold'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                {tab.label} <span className="text-[10px] text-zinc-600 font-mono">({toNepaliDigits(tab.count)})</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="खोजी गर्नुहोस्..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-7 py-1 text-xs border border-zinc-200 rounded-md w-48 focus:outline-none focus:border-zinc-800 bg-white"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-2 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              onClick={() => onNavigate('visitors')}
              className="text-xs font-medium text-zinc-600 hover:text-zinc-900 flex items-center gap-1 px-2 py-1 rounded hover:bg-zinc-100 transition"
            >
              <span>पूर्ण तालिका</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Minimal Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-zinc-50 text-zinc-600 font-medium border-b border-zinc-200 select-none">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center font-mono">क्र.सं.</th>
                <th className="py-2.5 px-3 w-28">मिति र समय</th>
                <th className="py-2.5 px-3 w-40">सेवाग्राहीको नाम</th>
                <th className="py-2.5 px-3 w-28 font-mono">सम्पर्क</th>
                <th className="py-2.5 px-3 min-w-[200px]">काम (उद्देश्य/व्यहोरा)</th>
                <th className="py-2.5 px-3 w-36">सम्बन्धित शाखा</th>
                <th className="py-2.5 px-3 w-24 text-center">स्थिति</th>
                <th className="py-2.5 px-3 w-24 text-center">प्रस्थान</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-1.5 text-zinc-500" />
                    विवरण लोड हुँदैछ...
                  </td>
                </tr>
              ) : filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    कुनै दर्ता रेकर्ड भेटिएन।
                  </td>
                </tr>
              ) : (
                filteredVisitors.map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isPending = v.work_status === 'काम नभएको';
                  const isOnPremises = !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '';
                  const isCheckingOut = checkoutLoadingId === (v.id || String(v.sn));

                  return (
                    <tr 
                      key={v.id || v.sn}
                      onClick={() => setSelectedVisitor(v)}
                      className="hover:bg-zinc-50 transition-colors cursor-pointer group"
                    >
                      {/* S.N. */}
                      <td className="py-2 px-3 text-center font-mono font-medium text-zinc-500">
                        {toNepaliDigits(v.sn)}
                      </td>

                      {/* Date & Time */}
                      <td className="py-2 px-3">
                        <div className="font-medium text-zinc-900">{v.arrival_date_bs}</div>
                        <div className="text-[10px] text-zinc-400 font-mono">{v.arrival_time}</div>
                      </td>

                      {/* Visitor Name */}
                      <td className="py-2 px-3">
                        <div className="font-semibold text-zinc-900 group-hover:text-zinc-600 transition">
                          {v.visitor_name}
                        </div>
                        <div className="text-[10px] text-zinc-400 truncate max-w-[140px]">
                          {v.address}
                        </div>
                      </td>

                      {/* Mobile */}
                      <td className="py-2 px-3 font-mono text-zinc-600">
                        {v.mobile_number}
                      </td>

                      {/* Purpose */}
                      <td className="py-2 px-3 text-zinc-700 leading-snug">
                        {v.work_description}
                      </td>

                      {/* Department */}
                      <td className="py-2 px-3">
                        <div className="font-medium text-zinc-800">{v.concerned_department}</div>
                        {v.concerned_officer && v.concerned_officer !== '-' && (
                          <div className="text-[10px] text-zinc-600">{v.concerned_officer}</div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${
                          isDone 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50' 
                            : isPending 
                            ? 'bg-rose-50 text-rose-700 border border-rose-200/50' 
                            : 'bg-amber-50 text-amber-700 border border-amber-200/50'
                        }`}>
                          {v.work_status}
                        </span>
                      </td>

                      {/* Checkout */}
                      <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        {isOnPremises ? (
                          <button
                            onClick={(e) => handleCheckout(v, e)}
                            disabled={isCheckingOut}
                            title="प्रस्थान समय प्रमाणित गर्नुहोस्"
                            className="text-amber-800 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-medium transition"
                          >
                            {isCheckingOut ? '...' : 'प्रस्थान'}
                          </button>
                        ) : (
                          <span className="font-mono text-zinc-500 text-[11px]">
                            {v.departure_time}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-over Inspector Drawer for Selected Visitor */}
      {selectedVisitor && (
        <div className="fixed inset-0 bg-zinc-900/30 backdrop-blur-2xs flex justify-end z-50 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-lg h-full shadow-xl border-l border-zinc-200 flex flex-col justify-between animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
              <div>
                <span className="text-[10px] font-mono font-medium text-zinc-500 uppercase tracking-wider">
                  दर्ता विवरण पत्र (Slip) #{selectedVisitor.sn}
                </span>
                <h3 className="text-sm font-semibold text-zinc-900 mt-0.5">
                  {selectedVisitor.visitor_name}
                </h3>
              </div>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="p-1 text-zinc-400 hover:text-zinc-700 rounded hover:bg-zinc-200/60 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-zinc-50 rounded-lg border border-zinc-200">
                <div>
                  <span className="text-[10px] text-zinc-600 block">सम्पर्क नम्बर</span>
                  <span className="font-mono font-medium text-zinc-900">{selectedVisitor.mobile_number}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-600 block">ठेगाना</span>
                  <span className="font-medium text-zinc-900">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-600 block">सवारी साधन</span>
                  <span className="text-zinc-800">{selectedVisitor.vehicle_used || '-'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-600 block">आएको मिति / समय</span>
                  <span className="font-medium text-zinc-900">{selectedVisitor.arrival_date_bs} ({selectedVisitor.arrival_time})</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                  काम (उद्देश्य / व्यहोरा)
                </span>
                <div className="p-3 bg-white border border-zinc-200 rounded-lg text-zinc-800 leading-relaxed">
                  {selectedVisitor.work_description}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                    सम्बन्धित शाखा
                  </span>
                  <div className="font-semibold text-zinc-900">{selectedVisitor.concerned_department}</div>
                  {selectedVisitor.concerned_officer && selectedVisitor.concerned_officer !== '-' && (
                    <div className="text-[11px] text-zinc-500">{selectedVisitor.concerned_officer}</div>
                  )}
                </div>

                <div>
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                    कार्य स्थिति
                  </span>
                  <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium ${
                    selectedVisitor.work_status === 'काम भएको' 
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50' 
                      : selectedVisitor.work_status === 'काम नभएको' 
                      ? 'bg-rose-50 text-rose-700 border border-rose-200/50' 
                      : 'bg-amber-50 text-amber-700 border border-amber-200/50'
                  }`}>
                    {selectedVisitor.work_status}
                  </span>
                </div>
              </div>

              {selectedVisitor.delay_reason && selectedVisitor.delay_reason !== '-' && (
                <div>
                  <span className="text-[10px] font-semibold text-rose-600 uppercase tracking-wider block mb-1">
                    काम नहुनको कारण (Delay Reason)
                  </span>
                  <div className="p-2.5 bg-rose-50 border border-rose-100 rounded-lg text-rose-800 font-medium">
                    {selectedVisitor.delay_reason}
                  </div>
                </div>
              )}

              {selectedVisitor.follow_up_progress && selectedVisitor.follow_up_progress !== '-' && (
                <div>
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                    फलो-अप प्रगति / समाधान
                  </span>
                  <div className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800">
                    {selectedVisitor.follow_up_progress}
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="p-3 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded-md text-xs font-medium transition"
              >
                <Printer className="w-3.5 h-3.5 text-zinc-500" />
                <span>प्रिन्ट गर्नुहोस्</span>
              </button>

              <div className="flex items-center gap-2">
                {(!selectedVisitor.departure_time || selectedVisitor.departure_time === '-') && (
                  <button
                    onClick={() => handleCheckout(selectedVisitor)}
                    className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-md text-xs font-medium transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>प्रस्थान प्रमाणित</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedVisitor(null)}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-900 text-white text-xs font-medium rounded-md transition"
                >
                  बन्द
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
