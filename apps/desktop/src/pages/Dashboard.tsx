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
  BookOpen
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
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'on_premises'>('all');
  const [stats, setStats] = useState({
    total: 8,
    done: 6,
    notDone: 1,
    inProgress: 1,
    onPremises: 2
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

  const handleCheckout = async (v: VisitorEntry) => {
    if (confirm(`सेवाग्राही ${v.visitor_name} को प्रस्थान समय प्रमाणित गर्ने हो?`)) {
      await updateVisitor(v.id || String(v.sn), { checkout: true });
      loadData();
    }
  };

  const filteredVisitors = visitors.filter(v => {
    if (activeFilter === 'pending') {
      return v.work_status === 'काम नभएको' || v.work_status === 'प्रक्रियामा';
    }
    if (activeFilter === 'on_premises') {
      return !v.departure_time || v.departure_time === '-';
    }
    return true;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Citizen Service – Operational Dashboard
            </h1>
            <span className="bg-rose-100 text-crimson-800 text-[11px] font-semibold px-2 py-0.5 rounded border border-rose-200">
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
            className="flex items-center gap-1.5 bg-crimson-800 hover:bg-crimson-900 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Entry</span>
          </button>
          <button
            onClick={() => onNavigate('visitors')}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <BookOpen className="w-4 h-4 text-slate-500" />
            <span>Full Ledger</span>
          </button>
        </div>
      </div>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Registered */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Registered</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1">
              {toNepaliDigits(stats.total)} <span className="text-sm font-normal text-slate-400">({stats.total})</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">Total ledger rows</p>
          </div>
          <div className="p-2 bg-slate-50 text-slate-600 rounded-lg border border-slate-100">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Completed */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-emerald-700">Completed</p>
            <h3 className="text-2xl font-bold text-emerald-700 mt-1">
              {toNepaliDigits(stats.done)} <span className="text-sm font-normal text-emerald-500">({stats.done})</span>
            </h3>
            <p className="text-[11px] text-emerald-600/80 mt-1">Resolved per request</p>
          </div>
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg border border-emerald-100">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Delays */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-amber-700">Pending Delays</p>
            <h3 className="text-2xl font-bold text-amber-700 mt-1">
              {toNepaliDigits(stats.notDone)} <span className="text-sm font-normal text-amber-500">({stats.notDone})</span>
            </h3>
            <p className="text-[11px] text-amber-600/80 mt-1">Pending documentation</p>
          </div>
          <div className="p-2 bg-amber-50 text-amber-600 rounded-lg border border-amber-100">
            <ClockAlert className="w-5 h-5" />
          </div>
        </div>

        {/* Active In Office */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-blue-700">Active In Office</p>
            <h3 className="text-2xl font-bold text-blue-700 mt-1">
              {toNepaliDigits(stats.onPremises)} <span className="text-sm font-normal text-blue-500">({stats.onPremises})</span>
            </h3>
            <p className="text-[11px] text-blue-600/80 mt-1">Currently inside</p>
          </div>
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg border border-blue-100">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3 Quick Action Banners */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Banner 1: Register */}
        <div 
          onClick={() => onNavigate('new_entry')}
          className="bg-crimson-800 hover:bg-crimson-900 text-white p-4 rounded-xl cursor-pointer shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h4 className="text-sm font-bold flex items-center gap-1.5">
              <span>+ Register New Visitor</span>
            </h4>
            <p className="text-xs text-rose-200 mt-0.5">
              Official 14-column digital ledger
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-rose-300 group-hover:translate-x-1 transition" />
        </div>

        {/* Banner 2: Pending Follow-ups */}
        <div 
          onClick={() => onNavigate('pending_delays')}
          className="bg-amber-50 hover:bg-amber-100/80 border border-amber-200 p-4 rounded-xl cursor-pointer shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h4 className="text-sm font-bold text-amber-900 flex items-center gap-1.5">
              <ClockAlert className="w-4 h-4 text-amber-600" />
              <span>Pending Follow-up Cases</span>
            </h4>
            <p className="text-xs text-amber-700 mt-0.5">
              {toNepaliDigits(stats.notDone)} cases pending documentation
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-amber-600 group-hover:translate-x-1 transition" />
        </div>

        {/* Banner 3: AI Semantic Intelligence */}
        <div 
          onClick={() => onNavigate('ai_intelligence')}
          className="bg-indigo-50 hover:bg-indigo-100/80 border border-indigo-200 p-4 rounded-xl cursor-pointer shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h4 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>AI Semantic Intelligence</span>
            </h4>
            <p className="text-xs text-indigo-700 mt-0.5">
              Semantic similarity using pgvector
            </p>
          </div>
          <Sparkles className="w-5 h-5 text-indigo-500 group-hover:scale-110 transition" />
        </div>
      </div>

      {/* Main Ledger Table Panel */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Filter & Search Controls */}
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-slate-800">
              Visitor Register Ledger
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              ({toNepaliDigits(filteredVisitors.length)} entries)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Pills */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  activeFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setActiveFilter('pending')}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  activeFilter === 'pending' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setActiveFilter('on_premises')}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  activeFilter === 'on_premises' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                On Premises
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg w-48 focus:outline-none focus:ring-1 focus:ring-crimson-800"
              />
            </div>

            <button
              onClick={() => onNavigate('visitors')}
              className="text-xs font-semibold text-crimson-800 hover:text-crimson-900 flex items-center gap-1"
            >
              <span>Full View</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/80 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">क्र.सं.</th>
                <th className="py-2.5 px-3 w-28">मिति र समय</th>
                <th className="py-2.5 px-3 w-40">सेवाग्राहीको नाम/थर</th>
                <th className="py-2.5 px-3 w-28">सम्पर्क नम्बर</th>
                <th className="py-2.5 px-3 w-24">सवारी साधन</th>
                <th className="py-2.5 px-3 min-w-[200px]">काम (उद्देश्य / व्यहोरा)</th>
                <th className="py-2.5 px-3 w-36">सम्बन्धित शाखा</th>
                <th className="py-2.5 px-3 w-24 text-center">स्थिति</th>
                <th className="py-2.5 px-3 min-w-[180px]">कारण / फलो-अप</th>
                <th className="py-2.5 px-3 w-20 text-center">प्रस्थान</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
                    लोड हुँदैछ...
                  </td>
                </tr>
              ) : filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400">
                    कुनै दर्ता रेकर्ड फेला परेन।
                  </td>
                </tr>
              ) : (
                filteredVisitors.map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isPending = v.work_status === 'काम नभएको';
                  const isOnPremises = !v.departure_time || v.departure_time === '-';

                  return (
                    <tr key={v.id || v.sn} className="hover:bg-slate-50 transition">
                      <td className="py-2 px-3 text-center font-mono font-bold text-slate-600">
                        {toNepaliDigits(v.sn)}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-800">{v.arrival_date_bs}</div>
                        <div className="text-[10px] text-slate-400">{v.arrival_time}</div>
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900">
                        {v.visitor_name}
                        <div className="text-[10px] font-normal text-slate-400 truncate max-w-[140px]">
                          {v.address}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600">
                        {v.mobile_number}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {v.vehicle_used || '-'}
                      </td>
                      <td className="py-2 px-3 text-slate-800 font-medium line-clamp-2">
                        {v.work_description}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-800">{v.concerned_department}</div>
                        {v.concerned_officer && v.concerned_officer !== '-' && (
                          <div className="text-[10px] text-slate-400">{v.concerned_officer}</div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                          isDone 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                            : isPending 
                            ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}>
                          {v.work_status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-500 text-[11px]">
                        {isPending ? (
                          <span className="text-rose-600 font-medium">{v.delay_reason}</span>
                        ) : v.follow_up_progress && v.follow_up_progress !== '-' ? (
                          <span>{v.follow_up_progress}</span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-center">
                        {isOnPremises ? (
                          <button
                            onClick={() => handleCheckout(v)}
                            title="Record Departure / प्रस्थान समय राख्नुहोस्"
                            className="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded text-[11px] font-medium transition flex items-center gap-1 mx-auto"
                          >
                            <LogOut className="w-3 h-3 text-amber-600" />
                            <span>गएको</span>
                          </button>
                        ) : (
                          <span className="text-slate-600 font-mono text-[11px]">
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
    </div>
  );
};
