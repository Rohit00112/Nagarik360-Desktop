import React, { useState, useEffect } from 'react';
import { Plus, Search, RefreshCw, BookOpen, Printer, X, MessageSquareWarning, FileCheck2, Clock, CheckCircle2 } from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStationConfig } from '../context/StationConfigContext';
import { getCurrentDateBsFormatted, getCurrentTime } from '../lib/nepaliDate';
import { PrintSlip, printVisitorSlipNow } from '../components/common/PrintSlip';
import { QueryErrorBanner } from '../components/common/QueryErrorBanner';
import { NavTab } from '../components/layout/Sidebar';

interface DashboardProps {
  onNavigate: (tab: NavTab) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { language, t, formatNum, formatDate } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const { stationConfig } = useStationConfig();
  const canRegister = hasPermission('can_register_visitor');

  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [quickTokenInput, setQuickTokenInput] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'completed' | 'pending' | 'on_premises'>('all');
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorEntry | null>(null);
  const [checkoutLoadingId, setCheckoutLoadingId] = useState<string | null>(null);

  const [stats, setStats] = useState({
    total: 0,
    done: 0,
    notDone: 0,
    inProgress: 0,
    onPremises: 0,
    ineligibleClosed: 0,
    repeatVisits: 0,
    immediateGateReturns: 0,
  });

  const loadData = async () => {
    setLoading(true);
    const data = await fetchVisitors(searchTerm);
    setLoadError(data.error || null);
    setVisitors(data.records || []);
    if (data.stats) {
      setStats(data.stats);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [searchTerm]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedVisitor(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCheckout = async (v: VisitorEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const id = v.id || String(v.sn);
    setCheckoutLoadingId(id);

    try {
      await updateVisitor(id, { checkout: true });
      await loadData();
      if (selectedVisitor && (selectedVisitor.id === id || String(selectedVisitor.sn) === id)) {
        setSelectedVisitor((prev) =>
          prev ? { ...prev, departure_time: language === 'ne' ? 'भर्खरै गएको' : 'Just Departed' } : null
        );
      }
    } catch (err: any) {
      showToast(err.message || 'Could not update', 'error');
    } finally {
      setCheckoutLoadingId(null);
    }
  };

  const filteredVisitors = visitors.filter((v) => {
    if (activeFilter === 'completed') return v.work_status === 'काम भएको';
    if (activeFilter === 'pending') return v.work_status === 'काम नभएको' || v.work_status === 'प्रक्रियामा';
    if (activeFilter === 'on_premises') {
      return !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === '';
    }
    return true;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-zinc-200">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight">
            {language === 'ne' ? 'कार्यसम्पादन ड्यासबोर्ड (Operational Overview)' : 'Operational Dashboard'}
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? 'सेवाग्राही दर्ता, शाखागत कार्यप्रवाह, गुनासो जिस्ट तथा ३-तह अनुगमन'
              : 'Citizen visitor log, branch routing, grievance tracking, and hierarchy monitoring'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRegister && (
            <button
              type="button"
              onClick={() => onNavigate('new_entry')}
              className="flex items-center gap-1.5 bg-police-700 hover:bg-police-800 text-white px-3 py-1.5 rounded-md text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('dash_quick_register')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('visitors')}
            className="flex items-center gap-1.5 bg-white hover:bg-police-50 text-police-900 border border-police-300 px-3 py-1.5 rounded-md text-xs font-semibold transition"
          >
            <BookOpen className="w-3.5 h-3.5 text-police-700" aria-hidden="true" />
            <span>{t('dash_full_ledger')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('grievances')}
            className="flex items-center gap-1.5 bg-white hover:bg-police-50 text-police-900 border border-police-300 px-3 py-1.5 rounded-md text-xs font-semibold transition"
          >
            <MessageSquareWarning className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
            <span>{t('nav_grievances')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('corrections')}
            className="flex items-center gap-1.5 bg-white hover:bg-police-50 text-police-900 border border-police-300 px-3 py-1.5 rounded-md text-xs font-semibold transition"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-police-700" aria-hidden="true" />
            <span>{t('nav_corrections')}</span>
          </button>
        </div>
      </div>

      {/* Query Error & Proactive SLA / Quick Gate Check-Out Strip */}
      <QueryErrorBanner message={loadError} onRetry={loadData} />

      {(() => {
        const todayBs = getCurrentDateBsFormatted();
        const dueToday = visitors.filter(
          (v) => v.follow_up_date_bs === todayBs && v.work_status !== 'काम भएको' && v.outcome_category !== 'ineligible_closed'
        );
        const overdue = visitors.filter(
          (v) => (v.delay_days || 0) > 0 && v.work_status !== 'काम भएको' && v.outcome_category !== 'ineligible_closed'
        );
        const insideList = visitors.filter(
          (v) => !v.departure_time || v.departure_time === '-' || v.departure_time.trim() === ''
        );

        const handleQuickTokenCheckout = async (e: React.FormEvent) => {
          e.preventDefault();
          const q = quickTokenInput.trim().toLowerCase();
          if (!q) return;
          const match = insideList.find(
            (v) =>
              String(v.sn) === q ||
              (v.registration_code && v.registration_code.toLowerCase().includes(q)) ||
              v.mobile_number.endsWith(q)
          );
          if (!match) {
            showToast(
              language === 'ne'
                ? 'कार्यालय भित्र उपस्थित मिल्दो क्र.सं. वा फोन भेटिएन।'
                : 'No active on-premises visitor matched that S.N., token, or phone.',
              'warning'
            );
            return;
          }
          await updateVisitor(match.id, { departure_time: getCurrentTime() });
          setQuickTokenInput('');
          showToast(
            language === 'ne'
              ? `क्र.सं. #${formatNum(match.sn)} (${match.visitor_name}) प्रस्थान दर्ता भयो।`
              : `Recorded departure for S.N. #${match.sn} (${match.visitor_name}).`,
            'success'
          );
          await loadData();
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 no-print">
            <div className="lg:col-span-7 bg-white px-4 py-2.5 rounded-lg border border-police-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1.5 font-semibold text-police-950">
                  <Clock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  <span>
                    {language === 'ne' ? 'आजको फलो-अप मिति:' : 'Due Today:'}{' '}
                    <strong className="text-police-800">{formatNum(dueToday.length)}</strong>
                  </span>
                </span>
                <span className="text-zinc-300">|</span>
                <span className="font-semibold text-rose-800">
                  {language === 'ne' ? 'म्याद नाघेका बाँकी केस:' : 'Overdue SLA Cases:'}{' '}
                  <strong>{formatNum(overdue.length)}</strong>
                </span>
              </div>
              {(dueToday.length > 0 || overdue.length > 0) && (
                <button
                  type="button"
                  onClick={() => onNavigate('pending_delays')}
                  className="px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-semibold text-[11px]"
                >
                  {language === 'ne' ? 'फलो-अप सूची हेर्नुहोस्' : 'Review Follow-ups'}
                </button>
              )}
            </div>

            <form
              onSubmit={handleQuickTokenCheckout}
              className="lg:col-span-5 bg-white px-3.5 py-2 rounded-lg border border-police-200 flex items-center gap-2 text-xs"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={quickTokenInput}
                onChange={(e) => setQuickTokenInput(e.target.value)}
                placeholder={
                  language === 'ne'
                    ? 'द्रुत प्रस्थान: क्र.सं., कोड वा फोनको अन्तिम ४ अंक...'
                    : 'Quick Gate Check-Out: S.N., code, or last 4 phone digits...'
                }
                className="flex-1 bg-zinc-50 border border-zinc-300 rounded px-2.5 py-1 text-xs text-zinc-900"
              />
              <button
                type="submit"
                disabled={!quickTokenInput.trim()}
                className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-semibold text-[11px] shrink-0"
              >
                {language === 'ne' ? 'प्रस्थान दर्ता' : 'Check Out'}
              </button>
            </form>
          </div>
        );
      })()}

      {/* 4 Filter Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { key: 'all', title: t('metric_total'), val: stats.total, sub: `${formatNum(stats.repeatVisits)} ${language === 'ne' ? 'दोहोरिएको' : 'repeat'}` },
          { key: 'completed', title: t('metric_completed'), val: stats.done, sub: `${Math.round((stats.done / (stats.total || 1)) * 100)}%` },
          { key: 'pending', title: t('metric_delayed'), val: stats.notDone, sub: `${formatNum(stats.ineligibleClosed)} ${language === 'ne' ? 'नहुनुपर्ने बन्द' : 'ineligible'}` },
          { key: 'on_premises', title: t('metric_active'), val: stats.onPremises, sub: `${formatNum(stats.immediateGateReturns)} ${language === 'ne' ? 'तत्काल फिर्ता' : 'gate return'}` },
        ].map((card) => {
          const isActive = activeFilter === card.key;
          return (
            <button
              type="button"
              key={card.key}
              onClick={() => setActiveFilter(card.key as any)}
              className={`p-3.5 rounded-lg border text-left transition ${
                isActive
                  ? 'bg-police-700 text-white border-police-800 shadow-sm'
                  : 'bg-white hover:border-police-400 text-zinc-900 border-police-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${isActive ? 'text-white' : 'text-zinc-700'}`}>
                  {card.title}
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                    isActive
                      ? 'bg-police-900 text-gold-400'
                      : 'bg-police-50 text-police-900 border border-police-200'
                  }`}
                >
                  {card.sub}
                </span>
              </div>
              <div className={`text-2xl font-bold tracking-tight mt-1 ${isActive ? 'text-white' : 'text-police-950'}`}>
                {formatNum(card.val)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Table Section */}
      <div className="bg-white rounded-lg border border-police-200 shadow-xs overflow-hidden">
        <div className="p-3 border-b border-police-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-police-50/50">
          <div className="flex flex-wrap items-center gap-1 bg-police-100/70 p-0.5 rounded-md border border-police-200">
            {[
              { key: 'all', label: t('tab_all'), count: stats.total },
              { key: 'completed', label: t('tab_completed'), count: stats.done },
              { key: 'pending', label: t('tab_delayed'), count: stats.notDone },
              { key: 'on_premises', label: t('tab_on_premises'), count: stats.onPremises },
            ].map((tab) => (
              <button
                type="button"
                key={tab.key}
                onClick={() => setActiveFilter(tab.key as any)}
                className={`px-3 py-1 rounded text-xs font-semibold transition flex items-center gap-1.5 ${
                  activeFilter === tab.key
                    ? 'bg-police-700 text-white font-bold shadow-xs'
                    : 'text-police-900 hover:bg-police-200/60'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono px-1 rounded font-bold ${
                    activeFilter === tab.key ? 'bg-police-900 text-gold-400' : 'bg-white text-police-900 border border-police-200'
                  }`}
                >
                  ({formatNum(tab.count)})
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
              <input
                type="text"
                aria-label={language === 'ne' ? 'सेवाग्राही खोज्नुहोस्' : 'Search visitor'}
                placeholder={language === 'ne' ? 'सेवाग्राही खोज्नुहोस्...' : 'Search visitor...'}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1 text-xs border border-zinc-300 rounded-md bg-white w-48 text-zinc-900"
              />
            </div>
            <button
              type="button"
              onClick={loadData}
              aria-label={t('action_refresh')}
              className="p-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded-md transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto relative">
          <table className="w-full text-left text-xs border-collapse relative z-10 bg-transparent">
            <thead className="bg-police-100 text-police-950 font-bold border-b border-police-200">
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
                  <td colSpan={8} className="py-10 text-center text-zinc-600">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
                    {language === 'ne' ? 'डेटा लोड हुँदैछ...' : 'Loading data...'}
                  </td>
                </tr>
              ) : filteredVisitors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-600">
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
                      className="hover:bg-police-50/40 transition cursor-pointer group"
                    >
                      <td className="py-2.5 px-3 text-center font-mono font-semibold text-zinc-700 whitespace-nowrap">
                        {formatNum(v.sn)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-zinc-900 nepali-date">{formattedArrival.date}</div>
                        <div className="text-[11px] text-zinc-600 font-mono">{formattedArrival.time}</div>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-zinc-900 whitespace-nowrap">{v.visitor_name}</td>
                      <td className="py-2.5 px-3 font-mono text-zinc-700 whitespace-nowrap">{formatNum(v.mobile_number)}</td>
                      <td className="py-2.5 px-3 text-zinc-700 line-clamp-1 max-w-xs">{v.work_description}</td>
                      <td className="py-2.5 px-3 text-zinc-800 whitespace-nowrap">
                        <div className="font-medium text-zinc-900">{v.concerned_department}</div>
                        {v.office_name && <div className="text-[10px] text-police-700">{v.office_name}</div>}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : isPending
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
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
                            type="button"
                            onClick={(e) => handleCheckout(v, e)}
                            disabled={checkoutLoadingId === (v.id || String(v.sn))}
                            className="px-2 py-0.5 rounded text-[11px] font-semibold bg-police-50 hover:bg-police-100 text-police-900 border border-police-200 transition"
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

      {/* Quick Detail Modal */}
      {selectedVisitor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dash-vis-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg shadow-xl border border-zinc-300 w-full max-w-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-police-50">
              <div>
                <span className="font-mono text-xs text-police-800 font-bold">
                  {language === 'ne' ? `क्र.सं. ${formatNum(selectedVisitor.sn)}` : `S.N. ${selectedVisitor.sn}`}
                </span>
                <h2 id="dash-vis-title" className="text-sm font-bold text-police-950">
                  {selectedVisitor.visitor_name}
                </h2>
              </div>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setSelectedVisitor(null)}
                className="text-zinc-600 hover:text-zinc-900 p-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-zinc-50 rounded border border-zinc-200">
                <div>
                  <span className="text-zinc-600 block">{t('col_5_address')}</span>
                  <span className="font-semibold text-zinc-900">{selectedVisitor.address}</span>
                </div>
                <div>
                  <span className="text-zinc-600 block">{t('col_6_mobile')}</span>
                  <span className="font-mono font-semibold text-zinc-900">{formatNum(selectedVisitor.mobile_number)}</span>
                </div>
                <div>
                  <span className="text-zinc-600 block">{t('col_2_arrival')}</span>
                  <span className="font-mono text-zinc-900 nepali-date">
                    {formatDate(selectedVisitor.arrival_date_bs, selectedVisitor.arrival_time).date}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-600 block">{t('col_3_departure')}</span>
                  <span className="font-mono text-zinc-900">{selectedVisitor.departure_time || t('status_on_premises')}</span>
                </div>
              </div>

              <div>
                <span className="text-zinc-600 block mb-1">{t('col_8_purpose')}</span>
                <p className="p-2.5 bg-zinc-50 rounded border border-zinc-200 text-zinc-900 leading-relaxed">
                  {selectedVisitor.work_description}
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => printVisitorSlipNow()}
                  className="px-3 py-1.5 rounded border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'ne' ? 'प्रवेश रसिद प्रिन्ट' : 'Print Gate Pass'}</span>
                </button>

                <div className="flex items-center gap-2">
                  {(!selectedVisitor.departure_time || selectedVisitor.departure_time === '-') && (
                    <button
                      type="button"
                      onClick={(e) => handleCheckout(selectedVisitor, e)}
                      className="px-3 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-semibold"
                    >
                      {t('action_depart')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedVisitor(null)}
                    className="px-4 py-1.5 rounded bg-zinc-200 hover:bg-zinc-300 text-zinc-900 text-xs font-semibold"
                  >
                    {t('action_close')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      <PrintSlip visitor={selectedVisitor} />
    </div>
  );
};
