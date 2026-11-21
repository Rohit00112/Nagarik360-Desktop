import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  RefreshCw, 
  BookOpen, 
  Printer, 
  X,
  UserCheck
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { NavTab } from '../components/layout/Sidebar';

interface DashboardProps {
  onNavigate: (tab: NavTab) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { language, t, formatNum, formatDate } = useLanguage();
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
        setSelectedVisitor(prev => prev ? { ...prev, departure_time: language === 'ne' ? 'भर्खरै गएको' : 'Just Departed' } : null);
      }
    } catch (err: any) {
      alert(`Error: ${err.message || 'Could not update'}`);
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
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-200">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            {language === 'ne' ? 'कार्यसम्पादन ड्यासबोर्ड (Operational Overview)' : 'Operational Dashboard'}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {language === 'ne' ? 'सेवाग्राही दर्ता, शाखागत कार्यप्रवाह तथा प्रगति अनुगमन' : 'Citizen visitor log, departmental allocations and follow-ups'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('new_entry')}
            className="flex items-center gap-1.5 bg-police-700 hover:bg-police-800 text-white px-3 py-1.5 rounded-md text-xs font-medium shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('dash_quick_register')}</span>
          </button>

          <button
            onClick={() => onNavigate('visitors')}
            className="flex items-center gap-1.5 bg-white hover:bg-police-50 text-police-900 border border-police-200 px-3 py-1.5 rounded-md text-xs font-medium shadow-xs transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-police-600" />
            <span>{t('dash_full_ledger')}</span>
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
              ? 'bg-police-700 text-white border-police-800 shadow-md ring-2 ring-police-700/30'
              : 'bg-white hover:border-police-400 text-zinc-900 border-police-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'all' ? 'text-white' : 'text-zinc-600'}`}>
              {t('metric_total')}
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
              activeFilter === 'all' ? 'bg-police-900 text-gold-400 border border-police-800' : 'bg-police-50 text-police-900 border border-police-200'
            }`}>
              {formatNum(stats.total)}
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'all' ? 'text-white' : 'text-police-950'}`}>
            {formatNum(stats.total)}
          </div>
        </div>

        {/* Completed */}
        <div 
          onClick={() => setActiveFilter('completed')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'completed'
              ? 'bg-police-700 text-white border-police-800 shadow-md ring-2 ring-police-700/30'
              : 'bg-white hover:border-police-400 text-zinc-900 border-police-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'completed' ? 'text-white' : 'text-zinc-600'}`}>
              {t('metric_completed')}
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
              activeFilter === 'completed' ? 'bg-police-900 text-gold-400 border border-police-800' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}>
              {Math.round((stats.done / (stats.total || 1)) * 100)}%
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'completed' ? 'text-white' : 'text-emerald-700'}`}>
            {formatNum(stats.done)}
          </div>
        </div>

        {/* Pending Delays */}
        <div 
          onClick={() => setActiveFilter('pending')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'pending'
              ? 'bg-police-700 text-white border-police-800 shadow-md ring-2 ring-police-700/30'
              : 'bg-white hover:border-police-400 text-zinc-900 border-police-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'pending' ? 'text-white' : 'text-zinc-600'}`}>
              {t('metric_delayed')}
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
              activeFilter === 'pending' ? 'bg-police-900 text-gold-400 border border-police-800' : 'bg-crimson-50 text-crimson-700 border border-crimson-200'
            }`}>
              {formatNum(stats.notDone)}
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'pending' ? 'text-white' : 'text-crimson-700'}`}>
            {formatNum(stats.notDone)}
          </div>
        </div>

        {/* Active In Office */}
        <div 
          onClick={() => setActiveFilter('on_premises')}
          className={`p-3.5 rounded-lg border cursor-pointer transition ${
            activeFilter === 'on_premises'
              ? 'bg-police-700 text-white border-police-800 shadow-md ring-2 ring-police-700/30'
              : 'bg-white hover:border-police-400 text-zinc-900 border-police-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'on_premises' ? 'text-white' : 'text-zinc-600'}`}>
              {t('metric_active')}
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
              activeFilter === 'on_premises' ? 'bg-police-900 text-gold-400 border border-police-800' : 'bg-police-50 text-police-900 border border-police-200'
            }`}>
              {formatNum(stats.onPremises)}
            </span>
          </div>
          <div className={`text-2xl font-bold tracking-tight mt-1 ${activeFilter === 'on_premises' ? 'text-white' : 'text-police-700'}`}>
            {formatNum(stats.onPremises)}
          </div>
        </div>
      </div>

      {/* Main Table Section */}
      <div className="bg-white rounded-lg border border-police-200/90 shadow-xs overflow-hidden">
        {/* Table Filter Toolbar */}
        <div className="p-3 border-b border-police-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-police-50/50">
          <div className="flex items-center gap-1 bg-police-100/70 p-0.5 rounded-md border border-police-200">
            {[
              { key: 'all', label: t('tab_all'), count: stats.total },
              { key: 'completed', label: t('tab_completed'), count: stats.done },
              { key: 'pending', label: t('tab_delayed'), count: stats.notDone },
              { key: 'on_premises', label: t('tab_on_premises'), count: stats.onPremises },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key as any)}
                className={`px-3 py-1 rounded text-xs font-semibold transition flex items-center gap-1.5 ${
                  activeFilter === tab.key
                    ? 'bg-police-700 text-white font-bold shadow-xs'
                    : 'text-police-900 hover:text-police-950 hover:bg-police-200/60 font-semibold'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[10px] font-mono px-1 rounded font-bold ${
                  activeFilter === tab.key ? 'bg-police-900 text-gold-400' : 'bg-white text-police-900 border border-police-200'
                }`}>
                  ({formatNum(tab.count)})
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder={language === 'ne' ? 'सेवाग्राही खोज्नुहोस्...' : 'Search visitor...'}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1 text-xs border border-zinc-200 rounded-md bg-white outline-none focus:border-zinc-400 w-48 text-zinc-900"
              />
            </div>
            <button
              onClick={loadData}
              title={t('action_refresh')}
              className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded-md transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Live Ledger Table with Subtle Security Watermark */}
        <div className="overflow-x-auto relative min-h-[380px]">
          {/* Subtle Nepal Police Security Watermark over table ("not that dark, only lightly") */}
          <div 
            className="absolute inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
            aria-hidden="true"
          >
            <img 
              src="/logo.png" 
              alt="Nepal Police Table Watermark" 
              className="w-80 h-80 max-w-[50vw] max-h-[50vh] object-contain opacity-[0.055] pointer-events-none"
            />
          </div>

          <table className="w-full text-left text-xs border-collapse relative z-10 bg-transparent">
            <thead className="bg-police-100/90 text-police-950 font-bold border-b border-police-200">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center whitespace-nowrap">{t('col_1_sn')}</th>
                <th className="py-2.5 px-3 min-w-[130px] whitespace-nowrap">{t('col_2_arrival')}</th>
                <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">{t('col_4_name')}</th>
                <th className="py-2.5 px-3 min-w-[110px] whitespace-nowrap">{t('col_6_mobile')}</th>
                <th className="py-2.5 px-3 min-w-[200px]">{t('col_8_purpose')}</th>
                <th className="py-2.5 px-3 min-w-[140px] whitespace-nowrap">{t('col_9_dept')}</th>
                <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">{t('col_10_status')}</th>
                <th className="py-2.5 px-3 w-24 text-center whitespace-nowrap">{t('col_3_departure')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
                    {language === 'ne' ? 'डेटा लोड हुँदैछ...' : 'Loading data...'}
                  </td>
                </tr>
              ) : filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    {language === 'ne' ? 'कुनै रेकर्ड फेला परेन।' : 'No records found.'}
                  </td>
                </tr>
              ) : (
                filteredVisitors.map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isPending = v.work_status === 'काम नभएको';
                  const formattedArrival = formatDate(v.arrival_date_bs, v.arrival_time);

                  return (
                    <tr 
                      key={v.id || v.sn}
                      onClick={() => setSelectedVisitor(v)}
                      className="hover:bg-zinc-50 transition cursor-pointer group"
                    >
                      <td className="py-2.5 px-3 text-center font-mono font-medium text-zinc-500 whitespace-nowrap">
                        {formatNum(v.sn)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-zinc-900 nepali-date">{formattedArrival.date}</div>
                        <div className="text-[11px] text-zinc-500 font-mono">{formattedArrival.time}</div>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-zinc-900 whitespace-nowrap">
                        {v.visitor_name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-700 whitespace-nowrap">
                        {formatNum(v.mobile_number)}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-700 line-clamp-1 max-w-xs font-normal">
                        {v.work_description}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-800 whitespace-nowrap">
                        <div className="font-medium text-zinc-900">{v.concerned_department}</div>
                        {v.concerned_officer && (
                          <div className="text-[11px] text-zinc-500">{v.concerned_officer}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                          isDone 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60' 
                            : isPending 
                            ? 'bg-rose-50 text-rose-700 border-rose-200/60' 
                            : 'bg-amber-50 text-amber-700 border-amber-200/60'
                        }`}>
                          {isDone ? t('status_completed') : isPending ? t('status_delayed') : t('status_in_progress')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {v.departure_time && v.departure_time !== '-' && v.departure_time.trim() !== '' ? (
                          <span className="font-mono text-zinc-700 text-xs">
                            {formatDate('', v.departure_time).time || v.departure_time}
                          </span>
                        ) : (
                          <button
                            onClick={(e) => handleCheckout(v, e)}
                            disabled={checkoutLoadingId === (v.id || String(v.sn))}
                            className="px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 transition"
                          >
                            {checkoutLoadingId === (v.id || String(v.sn)) ? '...' : t('action_depart')}
                          </button>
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

      {/* Slide-over Inspector Drawer for Citizen Details */}
      {selectedVisitor && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl border border-zinc-200 w-full max-w-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs text-zinc-500">
                  {language === 'ne' ? `क्र.सं. ${formatNum(selectedVisitor.sn)}` : `S.N. ${formatNum(selectedVisitor.sn)}`}
                </span>
                <h3 className="text-sm font-semibold text-zinc-900">{selectedVisitor.visitor_name}</h3>
              </div>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-zinc-50 rounded border border-zinc-200">
                <div>
                  <span className="text-zinc-500 block">{t('col_5_address')}</span>
                  <span className="font-medium text-zinc-900">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t('col_6_mobile')}</span>
                  <span className="font-mono text-zinc-900">{formatNum(selectedVisitor.mobile_number)}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t('col_2_arrival')}</span>
                  <span className="font-mono text-zinc-900 nepali-date">
                    {formatDate(selectedVisitor.arrival_date_bs, selectedVisitor.arrival_time).date} ({formatDate(selectedVisitor.arrival_date_bs, selectedVisitor.arrival_time).time})
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t('col_3_departure')}</span>
                  <span className="font-mono text-zinc-900">
                    {selectedVisitor.departure_time || t('status_on_premises')}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-zinc-500 block mb-1">{t('col_8_purpose')}</span>
                <p className="p-2.5 bg-zinc-50 rounded border border-zinc-200 text-zinc-800 leading-relaxed font-normal">
                  {selectedVisitor.work_description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
                <div>
                  <span className="text-zinc-500 block">{t('col_9_dept')}</span>
                  <span className="font-medium text-zinc-900">{selectedVisitor.concerned_department}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block">{t('col_10_status')}</span>
                  <span className="font-medium text-zinc-900">{selectedVisitor.work_status}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5 text-zinc-500" />
                  <span>{t('action_print')}</span>
                </button>

                <div className="flex items-center gap-2">
                  {(!selectedVisitor.departure_time || selectedVisitor.departure_time === '-') && (
                    <button
                      type="button"
                      onClick={(e) => handleCheckout(selectedVisitor, e)}
                      className="px-3 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium"
                    >
                      {t('action_depart')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedVisitor(null)}
                    className="px-4 py-1.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-medium"
                  >
                    {t('action_close')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
