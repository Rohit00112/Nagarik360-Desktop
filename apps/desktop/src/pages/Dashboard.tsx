import React, { useState, useEffect } from 'react';
import { 
  Users, 
  CheckCircle2, 
  ClockAlert, 
  UserCheck, 
  Plus, 
  Sparkles, 
  ArrowRight, 
  Search, 
  LogOut,
  RefreshCw,
  BookOpen,
  Filter,
  Eye,
  Printer,
  X,
  Phone,
  MapPin,
  Calendar,
  Building2,
  FileText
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
      alert(`प्रस्थान त्रुटि: ${err.message || 'अद्यावधिक हुन सकेन'}`);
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
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Citizen Service – Operational Dashboard
            </h1>
            <span className="bg-rose-100 text-crimson-800 text-[11px] font-bold px-2 py-0.5 rounded border border-rose-200">
              Digital Ledger System
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Digital operational ledger: Visitor registration, branch allocations, AI intelligence & delay tracking
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('new_entry')}
            className="flex items-center gap-1.5 bg-crimson-800 hover:bg-crimson-900 text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Entry</span>
          </button>
          <button
            onClick={() => onNavigate('visitors')}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-sm transition active:scale-95"
          >
            <BookOpen className="w-4 h-4 text-slate-500" />
            <span>Full Ledger</span>
          </button>
        </div>
      </div>

      {/* 4 Interactive Stat Cards (Click to Filter Table) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Registered */}
        <div 
          onClick={() => setActiveFilter('all')}
          className={`p-4 rounded-xl border cursor-pointer transition-all duration-200 flex items-start justify-between ${
            activeFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-slate-700'
              : 'bg-white hover:bg-slate-50/80 text-slate-900 border-slate-200 shadow-sm'
          }`}
        >
          <div>
            <p className={`text-xs font-semibold ${activeFilter === 'all' ? 'text-slate-300' : 'text-slate-500'}`}>
              Total Registered
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className="text-2xl font-bold tracking-tight">
                {toNepaliDigits(stats.total)}
              </h3>
              <span className={`text-xs font-semibold ${activeFilter === 'all' ? 'text-slate-400' : 'text-slate-500'}`}>
                ({stats.total})
              </span>
            </div>
            <p className={`text-[11px] mt-1 ${activeFilter === 'all' ? 'text-slate-400' : 'text-slate-500'}`}>
              Total ledger rows
            </p>
          </div>
          <div className={`p-2.5 rounded-lg border ${
            activeFilter === 'all' ? 'bg-slate-800 text-slate-200 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-200'
          }`}>
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Completed */}
        <div 
          onClick={() => setActiveFilter('completed')}
          className={`p-4 rounded-xl border cursor-pointer transition-all duration-200 flex items-start justify-between ${
            activeFilter === 'completed'
              ? 'bg-emerald-700 text-white border-emerald-800 shadow-md ring-2 ring-emerald-500'
              : 'bg-white hover:bg-emerald-50/40 text-slate-900 border-slate-200 shadow-sm'
          }`}
        >
          <div>
            <p className={`text-xs font-semibold ${activeFilter === 'completed' ? 'text-emerald-100' : 'text-emerald-700'}`}>
              Completed
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className={`text-2xl font-bold tracking-tight ${activeFilter === 'completed' ? 'text-white' : 'text-emerald-700'}`}>
                {toNepaliDigits(stats.done)}
              </h3>
              <span className={`text-xs font-semibold ${activeFilter === 'completed' ? 'text-emerald-200' : 'text-emerald-600'}`}>
                ({stats.done})
              </span>
            </div>
            <p className={`text-[11px] mt-1 ${activeFilter === 'completed' ? 'text-emerald-200' : 'text-emerald-600/90'}`}>
              Resolved per request
            </p>
          </div>
          <div className={`p-2.5 rounded-lg border ${
            activeFilter === 'completed' ? 'bg-emerald-800 text-emerald-100 border-emerald-600' : 'bg-emerald-50 text-emerald-600 border-emerald-100'
          }`}>
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Delays */}
        <div 
          onClick={() => setActiveFilter('pending')}
          className={`p-4 rounded-xl border cursor-pointer transition-all duration-200 flex items-start justify-between ${
            activeFilter === 'pending'
              ? 'bg-rose-700 text-white border-rose-800 shadow-md ring-2 ring-rose-500'
              : 'bg-white hover:bg-rose-50/40 text-slate-900 border-slate-200 shadow-sm'
          }`}
        >
          <div>
            <p className={`text-xs font-semibold ${activeFilter === 'pending' ? 'text-rose-100' : 'text-rose-700'}`}>
              Pending Delays
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className={`text-2xl font-bold tracking-tight ${activeFilter === 'pending' ? 'text-white' : 'text-rose-700'}`}>
                {toNepaliDigits(stats.notDone)}
              </h3>
              <span className={`text-xs font-semibold ${activeFilter === 'pending' ? 'text-rose-200' : 'text-rose-600'}`}>
                ({stats.notDone})
              </span>
            </div>
            <p className={`text-[11px] mt-1 ${activeFilter === 'pending' ? 'text-rose-200' : 'text-rose-600/90'}`}>
              Pending documentation
            </p>
          </div>
          <div className={`p-2.5 rounded-lg border ${
            activeFilter === 'pending' ? 'bg-rose-800 text-rose-100 border-rose-600' : 'bg-rose-50 text-rose-600 border-rose-100'
          }`}>
            <ClockAlert className="w-5 h-5" />
          </div>
        </div>

        {/* Active In Office */}
        <div 
          onClick={() => setActiveFilter('on_premises')}
          className={`p-4 rounded-xl border cursor-pointer transition-all duration-200 flex items-start justify-between ${
            activeFilter === 'on_premises'
              ? 'bg-blue-700 text-white border-blue-800 shadow-md ring-2 ring-blue-500'
              : 'bg-white hover:bg-blue-50/40 text-slate-900 border-slate-200 shadow-sm'
          }`}
        >
          <div>
            <p className={`text-xs font-semibold ${activeFilter === 'on_premises' ? 'text-blue-100' : 'text-blue-700'}`}>
              Active In Office
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <h3 className={`text-2xl font-bold tracking-tight ${activeFilter === 'on_premises' ? 'text-white' : 'text-blue-700'}`}>
                {toNepaliDigits(stats.onPremises)}
              </h3>
              <span className={`text-xs font-semibold ${activeFilter === 'on_premises' ? 'text-blue-200' : 'text-blue-600'}`}>
                ({stats.onPremises})
              </span>
            </div>
            <p className={`text-[11px] mt-1 ${activeFilter === 'on_premises' ? 'text-blue-200' : 'text-blue-600/90'}`}>
              Currently inside
            </p>
          </div>
          <div className={`p-2.5 rounded-lg border ${
            activeFilter === 'on_premises' ? 'bg-blue-800 text-blue-100 border-blue-600' : 'bg-blue-50 text-blue-600 border-blue-100'
          }`}>
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3 Quick Action Banners */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Banner 1: Register New Visitor */}
        <div 
          onClick={() => onNavigate('new_entry')}
          className="bg-gradient-to-r from-crimson-900 to-crimson-800 hover:from-crimson-950 hover:to-crimson-900 text-white p-4 rounded-xl cursor-pointer shadow-sm hover:shadow-md transition-all duration-150 flex items-center justify-between group border border-crimson-950"
        >
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold flex items-center gap-1.5">
              <span>+ Register New Visitor</span>
            </h4>
            <p className="text-xs text-rose-200">
              Official 14-column digital ledger
            </p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center group-hover:translate-x-1 transition">
            <ArrowRight className="w-4 h-4 text-white" />
          </div>
        </div>

        {/* Banner 2: Pending Follow-up Cases */}
        <div 
          onClick={() => onNavigate('pending_delays')}
          className="bg-amber-50/80 hover:bg-amber-100/80 border border-amber-300 p-4 rounded-xl cursor-pointer shadow-sm hover:shadow transition-all duration-150 flex items-center justify-between group"
        >
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
              <ClockAlert className="w-4 h-4 text-amber-600" />
              <span>Pending Follow-up Cases</span>
            </h4>
            <p className="text-xs text-amber-800 font-medium">
              {toNepaliDigits(stats.notDone)} cases pending documentation
            </p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-200/50 flex items-center justify-center group-hover:translate-x-1 transition">
            <ArrowRight className="w-4 h-4 text-amber-700" />
          </div>
        </div>

        {/* Banner 3: AI Semantic Intelligence */}
        <div 
          onClick={() => onNavigate('ai_intelligence')}
          className="bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200 p-4 rounded-xl cursor-pointer shadow-sm hover:shadow transition-all duration-150 flex items-center justify-between group"
        >
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>AI Semantic Intelligence</span>
            </h4>
            <p className="text-xs text-indigo-700 font-medium">
              Semantic similarity using pgvector
            </p>
          </div>
          <div className="w-8 h-8 rounded-lg bg-indigo-200/50 flex items-center justify-center group-hover:scale-110 transition">
            <Sparkles className="w-4 h-4 text-indigo-600" />
          </div>
        </div>
      </div>

      {/* Main Ledger Table Panel */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Filter & Search Controls */}
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-800">
              Visitor Register Ledger
            </h3>
            <span className="text-xs font-bold text-crimson-800 bg-rose-100 px-2 py-0.5 rounded-full border border-rose-200">
              {toNepaliDigits(filteredVisitors.length)} entries
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Tabs */}
            <div className="flex items-center bg-slate-200/70 p-1 rounded-lg text-xs font-semibold">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1 rounded-md transition ${
                  activeFilter === 'all' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setActiveFilter('completed')}
                className={`px-3 py-1 rounded-md transition ${
                  activeFilter === 'completed' ? 'bg-white text-emerald-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Completed
              </button>
              <button
                onClick={() => setActiveFilter('pending')}
                className={`px-3 py-1 rounded-md transition ${
                  activeFilter === 'pending' ? 'bg-white text-rose-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setActiveFilter('on_premises')}
                className={`px-3 py-1 rounded-md transition ${
                  activeFilter === 'on_premises' ? 'bg-white text-blue-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                On Premises
              </button>
            </div>

            {/* Search Input with Clear Button */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-7 py-1 text-xs border border-slate-300 rounded-lg w-48 focus:outline-none focus:ring-1 focus:ring-crimson-800 bg-white"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              onClick={() => onNavigate('visitors')}
              className="text-xs font-bold text-crimson-800 hover:text-crimson-900 flex items-center gap-1 bg-white hover:bg-slate-100 border border-slate-300 px-2.5 py-1 rounded-lg transition"
            >
              <span>Full View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 select-none">
              <tr className="divide-x divide-slate-200">
                <th className="py-2.5 px-3 w-12 text-center">क्र.सं.</th>
                <th className="py-2.5 px-3 w-28">मिति र समय</th>
                <th className="py-2.5 px-3 w-44">सेवाग्राहीको नाम/थर</th>
                <th className="py-2.5 px-3 w-32 font-mono">सम्पर्क नम्बर</th>
                <th className="py-2.5 px-3 w-24">सवारी साधन</th>
                <th className="py-2.5 px-3 min-w-[220px]">काम (उद्देश्य / व्यहोरा)</th>
                <th className="py-2.5 px-3 w-40">सम्बन्धित शाखा</th>
                <th className="py-2.5 px-3 w-24 text-center">स्थिति</th>
                <th className="py-2.5 px-3 min-w-[190px]">कारण / फलो-अप</th>
                <th className="py-2.5 px-3 w-24 text-center">प्रस्थान</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
                    विवरण लोड हुँदैछ...
                  </td>
                </tr>
              ) : filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    कुनै दर्ता रेकर्ड फेला परेन।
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
                      className="hover:bg-slate-50/80 transition cursor-pointer divide-x divide-slate-100 group"
                    >
                      {/* S.N. */}
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700 bg-slate-50/60 font-mono">
                        {toNepaliDigits(v.sn)}
                      </td>

                      {/* Date & Time */}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{v.arrival_date_bs}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{v.arrival_time}</div>
                      </td>

                      {/* Visitor Name & Address */}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 group-hover:text-crimson-800 transition">
                          {v.visitor_name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[160px]">
                          {v.address}
                        </div>
                      </td>

                      {/* Mobile */}
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-700">
                        {v.mobile_number}
                      </td>

                      {/* Vehicle */}
                      <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                        {v.vehicle_used || '-'}
                      </td>

                      {/* Purpose / Statement */}
                      <td className="py-2.5 px-3 text-slate-800 font-medium leading-relaxed">
                        {v.work_description}
                      </td>

                      {/* Department & Officer */}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{v.concerned_department}</div>
                        {v.concerned_officer && v.concerned_officer !== '-' && (
                          <div className="text-[11px] text-slate-500 font-medium">{v.concerned_officer}</div>
                        )}
                      </td>

                      {/* Work Status Badge */}
                      <td className="py-2.5 px-3 text-center">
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

                      {/* Delay Cause / Follow-up */}
                      <td className="py-2.5 px-3 text-[11px]">
                        {isPending ? (
                          <span className="text-rose-700 font-semibold">{v.delay_reason}</span>
                        ) : v.follow_up_progress && v.follow_up_progress !== '-' ? (
                          <span className="text-slate-700">{v.follow_up_progress}</span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Departure Checkout Button */}
                      <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                        {isOnPremises ? (
                          <button
                            onClick={(e) => handleCheckout(v, e)}
                            disabled={isCheckingOut}
                            title="प्रस्थान समय प्रमाणित गर्नुहोस् (Record Departure)"
                            className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-400 px-2.5 py-1 rounded-md text-[11px] font-bold transition flex items-center gap-1 mx-auto shadow-xs active:scale-95"
                          >
                            <LogOut className="w-3 h-3 text-amber-700" />
                            <span>{isCheckingOut ? '...' : 'गएको'}</span>
                          </button>
                        ) : (
                          <span className="font-mono text-slate-700 font-semibold text-[11px]">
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

      {/* Citizen Record Sheet Modal (Interactive Row Inspection) */}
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
                  <h3 className="text-base font-bold">नागरिक दर्ता विवरण पत्र (Official Citizen Slip)</h3>
                </div>
                <p className="text-xs text-crimson-200 mt-0.5">नेपाल प्रहरी | नागरिक सहायता कक्ष</p>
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
              <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block">सेवाग्राहीको नाम/थर</span>
                  <span className="font-bold text-slate-900 text-sm">{selectedVisitor.visitor_name}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[11px] block">ठेगाना</span>
                  <span className="font-semibold text-slate-800">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[11px] block">मोबाइल नम्बर</span>
                  <span className="font-mono font-semibold text-slate-800">{selectedVisitor.mobile_number}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[11px] block">सवारी साधन</span>
                  <span className="font-semibold text-slate-800">{selectedVisitor.vehicle_used || '-'}</span>
                </div>
              </div>

              {/* Time Details */}
              <div className="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block">आएको मिति र समय</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.arrival_date_bs} ({selectedVisitor.arrival_time})</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[11px] block">प्रस्थान समय (Departure)</span>
                  <span className="font-bold text-slate-900">{selectedVisitor.departure_time || 'कार्यालय भित्रै (Active In Office)'}</span>
                </div>
              </div>

              {/* Purpose & Branch */}
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block font-semibold mb-0.5">८. काम (उद्देश्य / व्यहोरा)</span>
                  <div className="p-3 bg-white border border-slate-200 rounded-lg text-slate-800 font-medium leading-relaxed">
                    {selectedVisitor.work_description}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-slate-400 text-[11px] block font-semibold">९. सम्बन्धित शाखा / अधिकृत</span>
                    <span className="font-bold text-slate-900">{selectedVisitor.concerned_department}</span>
                    {selectedVisitor.concerned_officer && selectedVisitor.concerned_officer !== '-' && (
                      <span className="block text-slate-500 font-medium">{selectedVisitor.concerned_officer}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px] block font-semibold">१०. काम भए/नभएको</span>
                    <span className={`inline-block px-2.5 py-0.5 rounded text-xs font-bold mt-0.5 ${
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
                    <span className="text-rose-700 text-[11px] block font-bold mb-0.5">११. काम नहुनको कारण</span>
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 font-medium">
                      {selectedVisitor.delay_reason}
                    </div>
                  </div>
                )}

                {selectedVisitor.follow_up_progress && selectedVisitor.follow_up_progress !== '-' && (
                  <div>
                    <span className="text-slate-700 text-[11px] block font-bold mb-0.5">१३. FOLLOW UP प्रगति / समाधान</span>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                      {selectedVisitor.follow_up_progress}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-6 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" />
                <span>रसिद प्रिन्ट गर्नुहोस्</span>
              </button>

              <div className="flex items-center gap-2">
                {(!selectedVisitor.departure_time || selectedVisitor.departure_time === '-') && (
                  <button
                    onClick={() => handleCheckout(selectedVisitor)}
                    className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition"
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
    </div>
  );
};
