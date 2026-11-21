import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Search, 
  Filter, 
  Plus, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  User, 
  Building2,
  RefreshCw
} from 'lucide-react';
import { CaseRequest } from '../lib/types';
import { fetchRequests } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';

export const Requests: React.FC = () => {
  const [requests, setRequests] = useState<CaseRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  const loadRequests = async () => {
    setLoading(true);
    const data = await fetchRequests(statusFilter !== 'all' ? statusFilter : undefined);
    setRequests(data);
    setLoading(false);
  };

  useEffect(() => {
    loadRequests();
  }, [statusFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'resolved':
      case 'closed':
        return <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">सम्पन्न (Resolved)</span>;
      case 'waiting_for_info':
      case 'on_hold':
        return <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded">कागजात अपुग (Waiting Info)</span>;
      case 'in_progress':
        return <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded">प्रक्रियामा (In Progress)</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 text-[10px] font-bold px-2 py-0.5 rounded">दर्ता (Registered)</span>;
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-crimson-800" />
            <span>उजुरी तथा निवेदन केस फाइलहरू (Case Complaints & Applications)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            नागरिक सहायता कक्षबाट दर्ता भई सम्बन्धित शाखामा सम्प्रेषण गरिएका औपचारिक निवेदन तथा उजुरीहरूको अनुगमन
          </p>
        </div>

        <button
          onClick={loadRequests}
          className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 bg-white p-2 rounded-xl border border-slate-200 shadow-sm text-xs overflow-x-auto">
        <Filter className="w-3.5 h-3.5 text-slate-400 ml-2" />
        {['all', 'registered', 'in_progress', 'waiting_for_info', 'resolved'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap ${
              statusFilter === s 
                ? 'bg-crimson-800 text-white font-semibold' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {s === 'all' && 'सबै केसहरू (All)'}
            {s === 'registered' && 'नयाँ दर्ता (Registered)'}
            {s === 'in_progress' && 'कारबाही प्रक्रियामा (In Progress)'}
            {s === 'waiting_for_info' && 'कागजात अपुग (Waiting Info)'}
            {s === 'resolved' && 'फछ्र्यौट / सम्पन्न (Resolved)'}
          </button>
        ))}
      </div>

      {/* Requests Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
            केसहरू लोड हुँदैछ...
          </div>
        ) : requests.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-xl border border-slate-200 text-slate-400">
            कुनै केस फेला परेन।
          </div>
        ) : (
          requests.map((r) => (
            <div
              key={r.id || r.case_id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 hover:border-slate-300 transition"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                    {r.case_id}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    दर्ता मिति: {r.registration_date_bs}
                  </span>
                </div>
                {getStatusBadge(r.status)}
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  {r.title}
                </h3>
                <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                  {r.description}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                <div>
                  <span className="text-slate-400">सेवाग्राही: </span>
                  <span className="font-semibold text-slate-800">{r.citizen_name}</span>
                </div>
                <div>
                  <span className="text-slate-400">सम्पर्क: </span>
                  <span className="font-mono text-slate-800">{r.citizen_phone}</span>
                </div>
                <div>
                  <span className="text-slate-400">शाखा: </span>
                  <span className="font-semibold text-slate-800">{r.department_name || 'प्रशासन शाखा'}</span>
                </div>
                <div>
                  <span className="text-slate-400">अधिकृत: </span>
                  <span className="font-semibold text-slate-800">{r.assigned_officer_name || 'प्रशासन अधिकृत'}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
