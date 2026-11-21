import React, { useState, useEffect } from 'react';
import { 
  Search, 
  CheckCircle, 
  Calendar, 
  Phone, 
  RefreshCw,
  FileText,
  X
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { PageWatermark } from '../components/common/PageWatermark';

export const FollowUps: React.FC = () => {
  const { language, t, formatNum, formatDate } = useLanguage();
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'काम नभएको' | 'प्रक्रियामा'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorEntry | null>(null);
  const [progressText, setProgressText] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [newStatus, setNewStatus] = useState('काम भएको');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchVisitors();
    const pending = data.records.filter(r => r.work_status === 'काम नभएको' || r.work_status === 'प्रक्रियामा');
    setVisitors(pending);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenResolve = (v: VisitorEntry) => {
    setSelectedVisitor(v);
    setProgressText(v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '');
    setNextDate(v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '');
    setNewStatus('काम भएको');
  };

  const handleSaveResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitor) return;

    setSubmitting(true);
    await updateVisitor(selectedVisitor.id || String(selectedVisitor.sn), {
      work_status: newStatus,
      follow_up_progress: progressText || (language === 'ne' ? 'फलो-अप कार्य सम्पन्न भई काम भएको' : 'Follow-up completed and resolved'),
      follow_up_date_bs: nextDate || '-',
      remarks: language === 'ne' ? 'फलो-अप कक्षबाट अद्यावधिक' : 'Updated from follow-up desk'
    });

    setSubmitting(false);
    setSelectedVisitor(null);
    loadData();
  };

  const filteredVisitors = visitors.filter(v => {
    const matchesFilter = statusFilter === 'all' || v.work_status === statusFilter;
    const matchesSearch = !searchQuery || 
      v.visitor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.work_description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.mobile_number.includes(searchQuery);
    return matchesFilter && matchesSearch;
  });

  const delayedCount = visitors.filter(v => v.work_status === 'काम नभएको').length;
  const inProgressCount = visitors.filter(v => v.work_status === 'प्रक्रियामा').length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans relative min-h-[600px]">
      <PageWatermark />
      {/* Title & Toolbar */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            {t('followup_title')}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {t('followup_subtitle')}
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded text-xs font-medium transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('action_refresh')}</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              statusFilter === 'all'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'bg-police-50 border border-police-200 text-police-900 hover:bg-police-100'
            }`}
          >
            {t('tab_all')} ({formatNum(visitors.length)})
          </button>
          <button
            onClick={() => setStatusFilter('काम नभएको')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              statusFilter === 'काम नभएको'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'bg-crimson-50 border border-crimson-200 text-crimson-800 hover:bg-crimson-100'
            }`}
          >
            {t('status_delayed')} ({formatNum(delayedCount)})
          </button>
          <button
            onClick={() => setStatusFilter('प्रक्रियामा')}
            className={`px-3 py-1.5 rounded-md transition font-semibold ${
              statusFilter === 'प्रक्रियामा'
                ? 'bg-police-700 text-white font-bold shadow-xs'
                : 'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100'
            }`}
          >
            {t('status_in_progress')} ({formatNum(inProgressCount)})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'ne' ? 'नाम, फोन वा व्यहोरा खोज्नुहोस्...' : 'Search name, phone, purpose...'}
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-200 rounded outline-none focus:border-zinc-400 text-zinc-900"
          />
        </div>
      </div>

      {/* Grid of Delayed Cases */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-400 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
            {language === 'ne' ? 'बाँकी केसहरू लोड हुँदैछन्...' : 'Loading pending cases...'}
          </div>
        ) : filteredVisitors.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <CheckCircle className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-zinc-700">
              {language === 'ne' ? 'कुनै पनि बाँकी वा रोकिएका केस भेटिएन' : 'No delayed or pending cases found'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {language === 'ne' ? 'सबै सेवाग्राहीका काम सम्पन्न वा दर्ता भएका छन्।' : 'All registered cases are currently resolved.'}
            </p>
          </div>
        ) : (
          filteredVisitors.map((v) => (
            <div 
              key={v.id || v.sn}
              className="bg-white rounded-lg border border-zinc-200 p-4 space-y-3 flex flex-col justify-between hover:border-zinc-300 transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-zinc-500">
                      #{formatNum(v.sn)}
                    </span>
                    <span className="font-semibold text-xs text-zinc-900">{v.visitor_name}</span>
                  </div>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${
                    v.work_status === 'काम नभएको' 
                      ? 'bg-rose-50 text-rose-700 border-rose-200/50' 
                      : 'bg-amber-50 text-amber-700 border-amber-200/50'
                  }`}>
                    {v.work_status === 'काम नभएको' ? t('status_delayed') : t('status_in_progress')}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="text-zinc-700 font-normal leading-relaxed">
                    {v.work_description}
                  </p>
                  <p className="text-zinc-500 text-[11px]">
                    {t('col_9_dept')}: <strong className="text-zinc-800 font-medium">{v.concerned_department}</strong>
                  </p>
                  {v.delay_reason && v.delay_reason !== '-' && (
                    <div className="p-2 bg-zinc-50 border border-zinc-200 rounded text-[11px] text-zinc-700">
                      <span className="font-medium text-zinc-900">{t('col_11_delay_reason')}: </span>
                      <span>{v.delay_reason}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="flex items-center gap-1 font-mono">
                    <Phone className="w-3 h-3 text-zinc-400" />
                    <span>{formatNum(v.mobile_number)}</span>
                  </span>
                  <span className="flex items-center gap-1 font-medium text-zinc-700 nepali-date">
                    <Calendar className="w-3 h-3 text-zinc-400" />
                    <span>{t('col_12_next_date')}: {v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? formatDate(v.follow_up_date_bs).date : '-'}</span>
                  </span>
                </div>

                <button
                  onClick={() => handleOpenResolve(v)}
                  className="w-full bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs py-1.5 px-3 rounded transition flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t('followup_update_btn')}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Resolution Modal */}
      {selectedVisitor && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-zinc-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3 border-b border-zinc-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  {t('followup_modal_title')} (#{formatNum(selectedVisitor.sn)})
                </h3>
                <p className="text-xs text-zinc-500">
                  {selectedVisitor.visitor_name} ({formatNum(selectedVisitor.mobile_number)})
                </p>
              </div>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveResolution} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t('col_10_status')}
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900"
                >
                  <option value="काम भएको">{language === 'ne' ? 'काम भएको (Completed / Resolved)' : 'Completed / Resolved'}</option>
                  <option value="प्रक्रियामा">{language === 'ne' ? 'प्रक्रियामा (In Progress)' : 'In Progress'}</option>
                  <option value="काम नभएको">{language === 'ne' ? 'काम नभएको (Still Delayed)' : 'Still Delayed'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  {t('followup_progress_label')} *
                </label>
                <textarea
                  rows={3}
                  value={progressText}
                  onChange={(e) => setProgressText(e.target.value)}
                  placeholder={language === 'ne' ? 'कागजात प्राप्त भई सिफारिस जारी गरिएको वा छलफल सम्पन्न भएको...' : 'Follow-up action taken and resolution notes...'}
                  className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900 resize-none"
                  required
                />
              </div>

              {newStatus !== 'काम भएको' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    {t('followup_next_date_label')}
                  </label>
                  <input
                    type="text"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    placeholder="2081/06/05"
                    className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded p-2 focus:border-zinc-400 outline-none text-zinc-900 font-mono"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setSelectedVisitor(null)}
                  className="px-3 py-1.5 rounded border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition"
                >
                  {submitting ? (language === 'ne' ? 'सुरक्षित गर्दै...' : 'Saving...') : t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
