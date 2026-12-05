import React, { useState, useEffect } from 'react';
import {
  Search,
  CheckCircle,
  Calendar,
  Phone,
  RefreshCw,
  FileText,
  X,
  Clock,
  FileUp,
} from 'lucide-react';
import { VisitorEntry, CaseProgressAnalysis } from '../lib/types';
import { fetchVisitors, logVisitorFollowUp, uploadAttachment, fetchCaseInsights } from '../lib/api';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { NepaliDatePicker } from '../components/common/DateTimePickers';

export const FollowUps: React.FC = () => {
  const { language, t, formatNum, formatDate } = useLanguage();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canUpdateFollowup = hasPermission('can_update_followup');
  const canUpload = hasPermission('can_upload_files');

  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all_active');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedVisitor, setSelectedVisitor] = useState<VisitorEntry | null>(null);
  const [stageName, setStageName] = useState('फलो-अप समन्वय तथा समाधान');
  const [progressText, setProgressText] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [newStatus, setNewStatus] = useState('काम भएको');
  const [newOutcomeCategory, setNewOutcomeCategory] = useState('completed');
  const [ineligibleReason, setIneligibleReason] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [caseInsights, setCaseInsights] = useState<CaseProgressAnalysis | null>(null);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchVisitors();
    setVisitors(data.records || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedVisitor(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleOpenResolve = (v: VisitorEntry) => {
    setSelectedVisitor(v);
    setCaseInsights(null);
    if (v.id) {
      fetchCaseInsights(v.id).then((res) => {
        if (res) setCaseInsights(res);
      });
    }
    setStageName(
      v.workflow_type === 'muchulka_field'
        ? 'स्थलगत मुचुल्का प्रगति'
        : v.workflow_type === 'jaheri_darta'
        ? 'जाहेरी दर्ता / अनुसन्धान चरण'
        : 'फलो-अप समाधान'
    );
    setProgressText(v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '');
    setNextDate(v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '');
    setNewStatus('काम भएको');
    setNewOutcomeCategory('completed');
    setIneligibleReason('');
    setAttachedFile(null);
  };

  const handleSaveResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitor) return;
    if (newOutcomeCategory === 'ineligible_closed' && !ineligibleReason.trim()) {
      showToast(language === 'ne' ? 'नहुनुपर्ने काम भनी बन्द गर्दा कारण उल्लेख गर्नुहोस्।' : 'Please enter reason for closing as ineligible.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await logVisitorFollowUp(selectedVisitor.id || String(selectedVisitor.sn), {
        stage_name: stageName,
        notes:
          progressText ||
          (language === 'ne' ? 'फलो-अप कार्य सम्पन्न भई काम भएको' : 'Follow-up completed and resolved'),
        outcome_status: newOutcomeCategory === 'ineligible_closed' ? 'काम नभएको' : newStatus,
        outcome_category: newOutcomeCategory,
        ineligible_reason: newOutcomeCategory === 'ineligible_closed' ? ineligibleReason : undefined,
        next_follow_up_date_bs: nextDate || '-',
      });

      if (attachedFile) {
        await uploadAttachment('visitor_register', selectedVisitor.id, attachedFile, 'muchulka');
      }

      setSelectedVisitor(null);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Could not update follow-up', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openPending = visitors.filter(
    (r) =>
      (r.work_status === 'काम नभएको' || r.work_status === 'प्रक्रियामा') &&
      r.outcome_category !== 'ineligible_closed'
  );
  const immediateReturns = openPending.filter((r) => r.gate_action === 'immediate_return');
  const inProgressList = openPending.filter((r) => r.work_status === 'प्रक्रियामा');
  const ineligibleClosed = visitors.filter((r) => r.outcome_category === 'ineligible_closed');

  const sourceList =
    statusFilter === 'ineligible_closed'
      ? ineligibleClosed
      : statusFilter === 'immediate_return'
      ? immediateReturns
      : statusFilter === 'प्रक्रियामा'
      ? inProgressList
      : statusFilter === 'काम नभएको'
      ? openPending.filter((r) => r.work_status === 'काम नभएको')
      : openPending;

  const filteredVisitors = sourceList.filter((v) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      v.visitor_name.toLowerCase().includes(q) ||
      v.work_description.toLowerCase().includes(q) ||
      v.mobile_number.includes(searchQuery)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans">
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight">{t('followup_title')}</h1>
          <p className="text-xs text-zinc-600 mt-0.5">{t('followup_subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded text-xs font-medium transition flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t('action_refresh')}</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          {[
            { id: 'all_active', ne: 'सबै बाँकी काम', en: 'All Active Pending', count: openPending.length },
            {
              id: 'immediate_return',
              ne: 'गेटबाट तत्काल फिर्ता',
              en: 'Immediate Gate Return',
              count: immediateReturns.length,
            },
            {
              id: 'काम नभएको',
              ne: 'काम नभएको (बाँकी)',
              en: 'Legitimate Pending',
              count: openPending.filter((r) => r.work_status === 'काम नभएको').length,
            },
            {
              id: 'प्रक्रियामा',
              ne: 'प्रक्रियामा (जाहेरी/मुचुल्का)',
              en: 'In Progress / Field',
              count: inProgressList.length,
            },
            {
              id: 'ineligible_closed',
              ne: 'नहुनुपर्ने (बन्द)',
              en: 'Ineligible Closed',
              count: ineligibleClosed.length,
            },
          ].map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md transition font-semibold ${
                statusFilter === tab.id
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'bg-police-50 border border-police-200 text-police-900 hover:bg-police-100'
              }`}
            >
              {language === 'ne' ? tab.ne : tab.en} ({formatNum(tab.count)})
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" aria-hidden="true" />
          <input
            type="text"
            aria-label={language === 'ne' ? 'फलो-अप खोज्नुहोस्' : 'Search follow-ups'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={language === 'ne' ? 'नाम, फोन वा व्यहोरा खोज्नुहोस्...' : 'Search name, phone, purpose...'}
            className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-300 rounded text-zinc-900"
          />
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-600 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-police-700" aria-hidden="true" />
            {language === 'ne' ? 'बाँकी केसहरू लोड हुँदैछन्...' : 'Loading pending cases...'}
          </div>
        ) : filteredVisitors.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <CheckCircle className="w-6 h-6 text-zinc-500 mx-auto mb-2" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-800">
              {language === 'ne' ? 'यस वर्गमा कुनै बाँकी केस भेटिएन' : 'No cases found in this category'}
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              {language === 'ne'
                ? 'अन्य ट्याब छान्नुहोस् वा नयाँ सेवाग्राही दर्ता गर्नुहोस्।'
                : 'Select another filter tab or register a new visitor.'}
            </p>
          </div>
        ) : (
          filteredVisitors.map((v) => (
            <div
              key={v.id || v.sn}
              className="bg-white rounded-lg border border-police-200 p-4 space-y-3 flex flex-col justify-between hover:border-police-400 transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-police-800">#{formatNum(v.sn)}</span>
                    <span className="font-bold text-xs text-zinc-900">{v.visitor_name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(v.delay_days || 0) > 0 && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                        +{formatNum(v.delay_days || 0)}d
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        v.outcome_category === 'ineligible_closed'
                          ? 'bg-zinc-100 text-zinc-800 border-zinc-300'
                          : v.work_status === 'काम नभएको'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {v.outcome_category === 'ineligible_closed'
                        ? language === 'ne'
                          ? 'नहुनुपर्ने (बन्द)'
                          : 'Ineligible Closed'
                        : v.work_status === 'काम नभएको'
                        ? t('status_delayed')
                        : t('status_in_progress')}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="text-zinc-800 leading-relaxed">{v.work_description}</p>
                  <p className="text-zinc-600 text-[11px]">
                    {t('col_9_dept')}: <strong className="text-zinc-900">{v.concerned_department}</strong>
                  </p>
                  {v.gate_action === 'immediate_return' && (
                    <div className="px-2 py-1 rounded bg-amber-100 text-amber-950 text-[11px] font-bold">
                      {language === 'ne'
                        ? 'प्राथमिकता: गेटबाट तत्काल फिर्ता पठाई समाधान'
                        : 'Priority: Immediate Gate Return to Branch'}
                    </div>
                  )}
                  {v.delay_reason && v.delay_reason !== '-' && (
                    <div className="p-2 bg-zinc-50 border border-zinc-200 rounded text-[11px] text-zinc-800">
                      <span className="font-semibold text-zinc-900">{t('col_11_delay_reason')}: </span>
                      <span>{v.delay_reason}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-600">
                  <span className="flex items-center gap-1 font-mono">
                    <Phone className="w-3 h-3 text-zinc-500" aria-hidden="true" />
                    <span>{formatNum(v.mobile_number)}</span>
                  </span>
                  <span className="flex items-center gap-1 font-medium text-zinc-800 nepali-date">
                    <Calendar className="w-3 h-3 text-zinc-500" aria-hidden="true" />
                    <span>
                      {t('col_12_next_date')}:{' '}
                      {v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? formatDate(v.follow_up_date_bs).date : '-'}
                    </span>
                  </span>
                </div>

                {v.outcome_category !== 'ineligible_closed' && canUpdateFollowup && (
                  <button
                    type="button"
                    onClick={() => handleOpenResolve(v)}
                    className="w-full bg-police-700 hover:bg-police-800 text-white font-semibold text-xs py-1.5 px-3 rounded transition flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('followup_update_btn')}</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Follow-up Stage Resolution Modal */}
      {selectedVisitor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="followup-modal-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <div>
                <h2 id="followup-modal-title" className="text-sm font-bold text-police-950">
                  {t('followup_modal_title')} (#{formatNum(selectedVisitor.sn)})
                </h2>
                <p className="text-xs text-zinc-600">
                  {selectedVisitor.visitor_name} ({formatNum(selectedVisitor.mobile_number)})
                </p>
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

            <form onSubmit={handleSaveResolution} className="p-5 space-y-3.5 text-xs">
              {caseInsights && (
                <div className="p-2.5 rounded bg-police-50 border border-police-200 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between font-bold text-police-950">
                    <span>{language === 'ne' ? 'प्रगति (भएको / बाँकी)' : 'Progress (Done vs Remaining)'}</span>
                    <span className="font-mono">{formatNum(caseInsights.completion_percentage)}%</span>
                  </div>
                  <div className="text-emerald-900">
                    <strong>{language === 'ne' ? 'सम्पन्न:' : 'Done:'}</strong>{' '}
                    {caseInsights.completed_items.map((i) => (language === 'ne' ? i.label_ne : i.label_en)).join(', ')}
                  </div>
                  {caseInsights.remaining_items.length > 0 && (
                    <div className="text-amber-950">
                      <strong>{language === 'ne' ? 'बाँकी:' : 'Remaining:'}</strong>{' '}
                      {caseInsights.remaining_items.map((i) => (language === 'ne' ? i.label_ne : i.label_en)).join(', ')}
                    </div>
                  )}
                  <div className="text-police-900 font-semibold">
                    {language === 'ne' ? caseInsights.suggested_next_action_ne : caseInsights.suggested_next_action_en}
                  </div>
                </div>
              )}
              <div>
                <label htmlFor="fu-stage" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'कार्य चरण / स्टेज नाम *' : 'Stage / Milestone Name *'}
                </label>
                <input
                  id="fu-stage"
                  type="text"
                  required
                  value={stageName}
                  onChange={(e) => setStageName(e.target.value)}
                  className="w-full bg-white border border-zinc-300 rounded p-2 text-zinc-900"
                />
              </div>

              <div>
                <label htmlFor="fu-outcome" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'अद्यावधिक परिणाम' : 'Updated Outcome'}
                </label>
                <select
                  id="fu-outcome"
                  value={newOutcomeCategory}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewOutcomeCategory(val);
                    if (val === 'completed') setNewStatus('काम भएको');
                    else if (val === 'in_progress') setNewStatus('प्रक्रियामा');
                    else setNewStatus('काम नभएको');
                  }}
                  className="w-full bg-white border border-zinc-300 rounded p-2 text-zinc-900 font-semibold"
                >
                  <option value="completed">{language === 'ne' ? 'काम भएको (सम्पन्न / समाधान)' : 'Completed / Resolved'}</option>
                  <option value="in_progress">{language === 'ne' ? 'प्रक्रियामा (अनुसन्धान / मुचुल्का जारी)' : 'In Progress / Investigation'}</option>
                  <option value="legitimate_pending">{language === 'ne' ? 'अझै बाँकी (फलो-अप जारी)' : 'Still Pending Follow-up'}</option>
                  <option value="ineligible_closed">{language === 'ne' ? 'नहुनुपर्ने काम (कारण सहित बन्द)' : 'Close as Ineligible'}</option>
                </select>
              </div>

              {newOutcomeCategory === 'ineligible_closed' && (
                <div>
                  <label htmlFor="fu-inelig" className="block font-bold text-rose-900 mb-1">
                    {language === 'ne' ? 'नहुनुपर्ने कामको कारण *' : 'Reason for Ineligible Closure *'}
                  </label>
                  <textarea
                    id="fu-inelig"
                    rows={2}
                    required
                    value={ineligibleReason}
                    onChange={(e) => setIneligibleReason(e.target.value)}
                    className="w-full bg-rose-50/40 border border-rose-300 rounded p-2 text-zinc-900 resize-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="fu-notes" className="block font-semibold text-zinc-800 mb-1">
                  {t('followup_progress_label')} *
                </label>
                <textarea
                  id="fu-notes"
                  rows={3}
                  value={progressText}
                  onChange={(e) => setProgressText(e.target.value)}
                  placeholder={language === 'ne' ? 'मुचुल्का प्राप्त, जाहेरी दर्ता वा समाधान विवरण...' : 'Follow-up progress notes...'}
                  className="w-full bg-white border border-zinc-300 rounded p-2 text-zinc-900 resize-none"
                  required
                />
              </div>

              {newOutcomeCategory !== 'completed' && newOutcomeCategory !== 'ineligible_closed' && (
                <div>
                  <label htmlFor="fu-next" className="block font-semibold text-zinc-800 mb-1">
                    {t('followup_next_date_label')}
                  </label>
                  <NepaliDatePicker
                    id="fu-next"
                    value={nextDate}
                    onChange={(val) => setNextDate(val)}
                    allowClear
                  />
                </div>
              )}

              {canUpload && (
                <div>
                  <label htmlFor="fu-file" className="block font-semibold text-zinc-800 mb-1 flex items-center gap-1">
                    <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{language === 'ne' ? 'मुचुल्का / प्रगति कागजात अपलोड' : 'Upload Muchulka / Proof File'}</span>
                  </label>
                  <input
                    id="fu-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt"
                    onChange={(e) => setAttachedFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-zinc-700"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setSelectedVisitor(null)}
                  className="px-3 py-1.5 rounded border border-zinc-300 text-zinc-700 hover:bg-zinc-50 font-medium"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white font-semibold transition"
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
