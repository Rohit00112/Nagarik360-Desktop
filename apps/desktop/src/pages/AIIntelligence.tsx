import React, { useState, useEffect } from 'react';
import {
  Search,
  Send,
  ShieldCheck,
  Database,
  CheckCircle2,
  Copy,
  Check,
  ListChecks,
  Clock,
  Lightbulb,
  MessageSquareHeart,
  Layers,
  RefreshCw,
  Star,
  Plus,
  X,
} from 'lucide-react';
import {
  fetchAISuggestions,
  askPoliceAI,
  fetchAIInsights,
  fetchOffices,
  fetchFeedback,
  createFeedback,
  updateFeedbackAction,
} from '../lib/api';
import {
  AISuggestionResponse,
  PortfolioAIInsights,
  Office,
  CitizenFeedbackItem,
  GrievanceCategoryOption,
} from '../lib/types';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';

type AITab = 'progress' | 'feedback' | 'search';

export const AIIntelligence: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AITab>('progress');

  const [offices, setOffices] = useState<Office[]>([]);
  const [officeFilter, setOfficeFilter] = useState<string>('all');
  const [insights, setInsights] = useState<PortfolioAIInsights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(true);

  // Feedback feed & creation state
  const [feedbacks, setFeedbacks] = useState<CitizenFeedbackItem[]>([]);
  const [fbCategories, setFbCategories] = useState<GrievanceCategoryOption[]>([]);
  const [sentimentFilter, setSentimentFilter] = useState<string>('all');
  const [validityFilter, setValidityFilter] = useState<string>('all');
  const [showFbModal, setShowFbModal] = useState(false);
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [actionDrafts, setActionDrafts] = useState<Record<string, string>>({});
  const [workPctDrafts, setWorkPctDrafts] = useState<Record<string, number>>({});
  const [fbForm, setFbForm] = useState({
    visitor_register_id: '',
    citizen_name: '',
    citizen_phone: '',
    concerned_department: 'प्रशासन शाखा',
    rating: 4,
    service_speed: 'normal',
    staff_behavior: 'polite',
    feedback_category: 'सेवा गुणस्तर',
    comments: '',
  });

  // Semantic search & Q&A state
  const [semanticQuery, setSemanticQuery] = useState('');
  const [similarityResults, setSimilarityResults] = useState<AISuggestionResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [askQuery, setAskQuery] = useState('');
  const [qaAnswer, setQaAnswer] = useState<string | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const loadAll = async () => {
    setLoadingInsights(true);
    const [insRes, offRes, fbRes] = await Promise.all([
      fetchAIInsights(officeFilter),
      fetchOffices(),
      fetchFeedback(sentimentFilter, undefined, validityFilter),
    ]);
    if (insRes) setInsights(insRes);
    setOffices(offRes.offices || []);
    setFeedbacks(fbRes.feedbacks || []);
    setFbCategories(fbRes.categories || []);
    setLoadingInsights(false);
  };

  useEffect(() => {
    loadAll();
  }, [officeFilter, sentimentFilter, validityFilter]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowFbModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCreateFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbForm.citizen_name.trim() || !fbForm.comments.trim()) return;
    setFbSubmitting(true);
    try {
      await createFeedback({
        visitor_register_id: fbForm.visitor_register_id.trim() || undefined,
        concerned_department: fbForm.concerned_department,
        citizen_name: fbForm.citizen_name,
        citizen_phone: fbForm.citizen_phone || undefined,
        rating: fbForm.rating,
        service_speed: fbForm.service_speed,
        staff_behavior: fbForm.staff_behavior,
        feedback_category: fbForm.feedback_category,
        comments: fbForm.comments,
      });
      setShowFbModal(false);
      setFbForm({
        visitor_register_id: '',
        citizen_name: '',
        citizen_phone: '',
        concerned_department: 'प्रशासन शाखा',
        rating: 4,
        service_speed: 'normal',
        staff_behavior: 'polite',
        feedback_category: 'सेवा गुणस्तर',
        comments: '',
      });
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Could not save feedback', 'error');
    } finally {
      setFbSubmitting(false);
    }
  };

  const handleSaveFeedbackAction = async (fb: CitizenFeedbackItem) => {
    const text = (actionDrafts[fb.id] ?? fb.action_taken ?? '').trim();
    const pct = workPctDrafts[fb.id] ?? fb.work_progress_pct ?? 0;
    const wkStatus = pct >= 100 ? 'completed' : pct > 0 ? 'in_progress' : 'not_started';
    try {
      await updateFeedbackAction(fb.id, {
        action_taken: text || undefined,
        work_progress_pct: pct,
        work_status: wkStatus,
      });
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Could not update feedback progress', 'error');
    }
  };

  const handleSetFeedbackValidity = async (
    fb: CitizenFeedbackItem,
    validityStatus: 'valid' | 'invalid' | 'pending_review'
  ) => {
    try {
      await updateFeedbackAction(fb.id, {
        validity_status: validityStatus,
      });
      await loadAll();
    } catch (err: any) {
      showToast(err.message || 'Could not update feedback validity', 'error');
    }
  };

  const handleSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semanticQuery.trim()) return;
    setIsSearching(true);
    const res = await fetchAISuggestions(semanticQuery);
    setSimilarityResults(res);
    setIsSearching(false);
  };

  const handleAskAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askQuery.trim()) return;
    setIsAsking(true);
    const res = await askPoliceAI(askQuery, officeFilter);
    setQaAnswer(res.answer);
    setIsAsking(false);
  };

  const handleCopyPrecedent = (sn: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(sn);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const prog = insights?.progress_summary;
  const fbInsights = insights?.feedback_insights;
  const topicGroups = insights?.topic_groups || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5 font-sans">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight">
            {language === 'ne' ? 'ए.आई. प्रगति, सुझाव तथा नागरिक प्रतिक्रिया विश्लेषण' : 'AI Progress Advisor, Feedback Insights & Precedents'}
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? 'के के सम्पन्न भयो, के के बाँकी छ, विषयगत समूह विश्लेषण र नागरिक प्रतिक्रियामा आधारित स्मार्ट सुझावहरू'
              : 'Completed vs remaining progress breakdowns, topic clusters, citizen feedback analysis, and next-step recommendations'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {offices.length > 1 && (
            <select
              aria-label={language === 'ne' ? 'कार्यालय छान्नुहोस्' : 'Filter by office'}
              value={officeFilter}
              onChange={(e) => setOfficeFilter(e.target.value)}
              className="text-xs bg-police-50 border border-police-300 rounded px-2.5 py-1.5 font-semibold text-police-950"
            >
              <option value="all">{language === 'ne' ? 'सबै कार्यालय' : 'All Monitored Offices'}</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {language === 'ne' ? o.name_ne : o.name_en}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={loadAll}
            aria-label={t('action_refresh')}
            className="px-3 py-1.5 rounded border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingInsights ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('action_refresh')}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="AI views" className="flex flex-wrap gap-2 border-b border-zinc-200 pb-2">
        {[
          {
            id: 'progress' as AITab,
            icon: ListChecks,
            ne: 'प्रगति र सुझाव (Completed vs Remaining)',
            en: 'Progress & Next Suggestions',
          },
          {
            id: 'feedback' as AITab,
            icon: MessageSquareHeart,
            ne: 'नागरिक प्रतिक्रिया र ए.आई. सुझाव',
            en: 'Feedback & AI Insights',
          },
          {
            id: 'search' as AITab,
            icon: Search,
            ne: 'नजिर खोजी र प्रश्नोत्तर',
            en: 'Precedent Search & Q&A',
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 border transition ${
                active
                  ? 'bg-police-700 text-white border-police-700 shadow-xs'
                  : 'bg-white text-zinc-700 border-zinc-300 hover:bg-police-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'ne' ? tab.ne : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: COMPLETED VS REMAINING PROGRESS & TOPIC GROUPING */}
      {activeTab === 'progress' && (
        <div className="space-y-5">
          {/* Overall Completion & Bottleneck Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white p-4 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-zinc-700">
                {language === 'ne' ? 'समग्र प्रगति दर' : 'Overall Progress'}
              </div>
              <div className="text-2xl font-bold text-police-950 mt-1">
                {formatNum(prog?.overall_completion_pct ?? 0)}%
              </div>
              <div className="w-full h-1.5 bg-zinc-200 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-police-700 rounded-full"
                  style={{ width: `${prog?.overall_completion_pct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="bg-white p-4 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-emerald-800">
                {language === 'ne' ? 'के के सम्पन्न भयो' : 'Completed Cases'}
              </div>
              <div className="text-2xl font-bold text-emerald-800 mt-1">
                {formatNum(prog?.completed_count ?? 0)}
              </div>
              <p className="text-[11px] text-zinc-600 mt-1">
                {language === 'ne' ? `कुल ${formatNum(prog?.total ?? 0)} मध्ये` : `Out of ${prog?.total ?? 0} total`}
              </p>
            </div>

            <div className="bg-white p-4 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-amber-800">
                {language === 'ne' ? 'के के बाँकी छ' : 'Remaining / In Progress'}
              </div>
              <div className="text-2xl font-bold text-amber-800 mt-1">
                {formatNum(prog?.pending_count ?? 0)}
              </div>
              <p className="text-[11px] text-rose-700 font-semibold mt-1">
                {language === 'ne'
                  ? `म्याद नाघेको: ${formatNum(prog?.overdue_count ?? 0)}`
                  : `Overdue: ${prog?.overdue_count ?? 0}`}
              </p>
            </div>

            <div className="bg-white p-4 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-zinc-700">
                {language === 'ne' ? 'प्रस्थान समय बाँकी' : 'Missing Checkout'}
              </div>
              <div className="text-2xl font-bold text-police-800 mt-1">
                {formatNum(prog?.missing_checkout_count ?? 0)}
              </div>
              <p className="text-[11px] text-zinc-600 mt-1">
                {language === 'ne' ? 'गेटबाट प्रस्थान अभिलेख गर्न बाँकी' : 'Awaiting departure log'}
              </p>
            </div>

            <div className="bg-white p-4 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-zinc-700">
                {language === 'ne' ? 'प्रतिक्रिया औसत' : 'Citizen Rating'}
              </div>
              <div className="text-2xl font-bold text-police-950 mt-1">
                {formatNum(fbInsights?.avg_rating ?? 0)}/5
              </div>
              <p className="text-[11px] text-zinc-600 mt-1">
                {language === 'ne'
                  ? `${formatNum(fbInsights?.total_feedback ?? 0)} प्रतिक्रिया`
                  : `${fbInsights?.total_feedback ?? 0} feedback logged`}
              </p>
            </div>
          </div>

          {/* AI Prioritized Suggestions */}
          {fbInsights && fbInsights.ai_recommendations.length > 0 && (
            <div className="bg-white p-4 rounded-lg border border-police-200 space-y-2.5">
              <h2 className="text-xs font-bold text-police-950 flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-amber-600" aria-hidden="true" />
                <span>
                  {language === 'ne'
                    ? 'ए.आई. द्वारा सिफरिस गरिएका तत्काल सुधार तथा कार्य सुझावहरू'
                    : 'AI Prioritized Next-Step Suggestions (Progress & Feedback)'}
                </span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {fbInsights.ai_recommendations.map((rec, i) => (
                  <div
                    key={i}
                    className={`p-3 rounded-md border text-xs space-y-1 ${
                      rec.priority === 'high'
                        ? 'bg-rose-50/70 border-rose-200'
                        : rec.priority === 'medium'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-emerald-50/70 border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-zinc-900">
                      <span>{language === 'ne' ? rec.area_ne : rec.area_en}</span>
                      <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-white border border-zinc-300">
                        {rec.priority}
                      </span>
                    </div>
                    <p className="text-zinc-800 leading-relaxed">
                      {language === 'ne' ? rec.suggestion_ne : rec.suggestion_en}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Two-Column Breakdown: Completed Highlights vs Remaining Actionable Items */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Remaining / Needs Attention (7 cols) */}
            <div className="lg:col-span-7 bg-white p-4 rounded-lg border border-police-200 space-y-3">
              <h2 className="text-xs font-bold text-police-950 flex items-center gap-1.5 pb-2 border-b border-zinc-200">
                <Clock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>
                  {language === 'ne'
                    ? 'के के बाँकी छ र अर्को चरण सुझाव (केसगत प्रगति विवरण)'
                    : 'What Is Remaining & Case-Level Progress Breakdown'}
                </span>
              </h2>

              {!prog || prog.remaining_priorities.length === 0 ? (
                <p className="text-xs text-zinc-600 py-6 text-center">
                  {language === 'ne' ? 'सबै दर्ता केसहरू सम्पन्न भइसकेका छन्।' : 'No pending or incomplete steps remain.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {prog.remaining_priorities.map((c) => (
                    <div key={c.visitor_id} className="p-3 rounded-md border border-zinc-200 bg-zinc-50/50 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-police-950">
                          #{formatNum(c.sn)} {c.visitor_name}{' '}
                          <span className="font-normal text-zinc-600">({c.concerned_department})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {c.delay_days > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                              {language === 'ne' ? `${formatNum(c.delay_days)} दिन ढिलाइ` : `${c.delay_days}d overdue`}
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-police-100 text-police-900 font-mono font-bold text-[11px]">
                            {formatNum(c.completion_percentage)}%
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <div className="p-2 rounded bg-emerald-50/70 border border-emerald-200">
                          <div className="font-bold text-emerald-900 text-[11px] mb-1">
                            {language === 'ne' ? 'सम्पन्न भएको (Completed)' : 'Completed So Far'}
                          </div>
                          <ul className="space-y-0.5 text-[11px] text-emerald-950">
                            {c.completed_items.slice(0, 4).map((item, idx) => (
                              <li key={idx}>+ {language === 'ne' ? item.label_ne : item.label_en}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-2 rounded bg-amber-50/70 border border-amber-200">
                          <div className="font-bold text-amber-950 text-[11px] mb-1">
                            {language === 'ne' ? 'बाँकी रहेको (Remaining)' : 'Remaining Steps'}
                          </div>
                          <ul className="space-y-0.5 text-[11px] text-amber-950">
                            {c.remaining_items.slice(0, 4).map((item, idx) => (
                              <li key={idx}>* {language === 'ne' ? item.label_ne : item.label_en}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="p-2 rounded bg-police-50 border border-police-200 text-police-950 text-[11px]">
                        <strong>{language === 'ne' ? 'सुझाव:' : 'Suggested Action:'}</strong>{' '}
                        {language === 'ne' ? c.suggested_next_action_ne : c.suggested_next_action_en}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Completed Highlights + Topic Clusters (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white p-4 rounded-lg border border-police-200 space-y-2.5">
                <h2 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5 pb-2 border-b border-zinc-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>{language === 'ne' ? 'हालै सम्पन्न कार्यहरू (Completed)' : 'Recently Completed Highlights'}</span>
                </h2>
                {prog && prog.completed_highlights.length > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    {prog.completed_highlights.map((h) => (
                      <div key={h.sn} className="flex items-center justify-between p-2 rounded bg-emerald-50/50 border border-emerald-200">
                        <div>
                          <span className="font-bold text-zinc-900">
                            #{formatNum(h.sn)} {h.visitor_name}
                          </span>
                          <span className="block text-[11px] text-zinc-600">{h.concerned_department}</span>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-emerald-800">
                          {formatNum(h.completion_percentage)}% ({formatNum(h.completed_count)})
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-600">{language === 'ne' ? 'कुनै सम्पन्न अभिलेख छैन।' : 'No completed entries yet.'}</p>
                )}
              </div>

              <div className="bg-white p-4 rounded-lg border border-police-200 space-y-2.5">
                <h2 className="text-xs font-bold text-police-950 flex items-center gap-1.5 pb-2 border-b border-zinc-200">
                  <Layers className="w-4 h-4 text-police-700" aria-hidden="true" />
                  <span>
                    {language === 'ne' ? 'समान विषय समूह विश्लेषण (Topic Clusters)' : 'AI Grouped Service Categories'}
                  </span>
                </h2>
                <div className="space-y-2">
                  {topicGroups.map((tg) => (
                    <div key={tg.cluster_id} className="p-2.5 rounded border border-zinc-200 text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-zinc-900">
                        <span>{language === 'ne' ? tg.topic_ne : tg.topic_en}</span>
                        <span className="font-mono text-[11px] text-police-800">
                          {formatNum(tg.completed)}/{formatNum(tg.total)} ({formatNum(tg.avg_completion_pct)}%)
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600">
                        {language === 'ne' ? tg.suggested_action_ne : tg.suggested_action_en}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CITIZEN FEEDBACK & AI INSIGHTS */}
      {activeTab === 'feedback' && (
        <div className="space-y-5">
          {/* Valid Feedback Work Progress Summary KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-emerald-800">
                {language === 'ne' ? 'प्रमाणित प्रतिक्रिया (Valid)' : 'Valid Feedback'}
              </div>
              <div className="text-xl font-bold text-emerald-800 mt-0.5">
                {formatNum(fbInsights?.valid_count ?? 0)}{' '}
                <span className="text-xs font-normal text-zinc-600">
                  / {formatNum(fbInsights?.total_feedback ?? 0)}
                </span>
              </div>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                {language === 'ne'
                  ? `समीक्षा बाँकी: ${formatNum(fbInsights?.pending_review_count ?? 0)} | अमान्य: ${formatNum(fbInsights?.invalid_count ?? 0)}`
                  : `Pending: ${fbInsights?.pending_review_count ?? 0} | Invalid: ${fbInsights?.invalid_count ?? 0}`}
              </p>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-police-900">
                {language === 'ne' ? 'Valid प्रतिक्रियामा काम प्रगति' : 'Work Done on Valid Feedback'}
              </div>
              <div className="text-xl font-bold text-police-950 mt-0.5">
                {formatNum(fbInsights?.valid_avg_work_pct ?? 0)}%
              </div>
              <div className="w-full h-1.5 bg-zinc-200 rounded-full mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-police-700 rounded-full"
                  style={{ width: `${fbInsights?.valid_avg_work_pct ?? 0}%` }}
                />
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-zinc-700">
                {language === 'ne' ? 'काम सम्पन्न / प्रक्रियामा' : 'Completed / In Progress'}
              </div>
              <div className="text-xl font-bold text-zinc-900 mt-0.5">
                {formatNum(fbInsights?.valid_work_completed ?? 0)}{' '}
                <span className="text-xs font-semibold text-amber-800">
                  / {formatNum(fbInsights?.valid_work_in_progress ?? 0)}
                </span>
              </div>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                {language === 'ne'
                  ? `सुरु हुन बाँकी: ${formatNum(fbInsights?.valid_work_not_started ?? 0)}`
                  : `Not started: ${fbInsights?.valid_work_not_started ?? 0}`}
              </p>
            </div>

            <div className="bg-white p-3.5 rounded-lg border border-police-200">
              <div className="text-[11px] font-semibold text-zinc-700">
                {language === 'ne' ? 'औसत सन्तुष्टि मूल्याङ्कन' : 'Average Rating'}
              </div>
              <div className="text-xl font-bold text-police-950 mt-0.5">
                {formatNum(fbInsights?.avg_rating ?? 0)} / 5
              </div>
              <p className="text-[11px] text-zinc-600 mt-0.5">
                {language === 'ne'
                  ? `सकारात्मक: ${formatNum(fbInsights?.sentiment_counts?.positive ?? 0)}`
                  : `Positive: ${fbInsights?.sentiment_counts?.positive ?? 0}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  { key: 'all', ne: 'सबै अवस्था', en: 'All Validity' },
                  { key: 'valid', ne: 'प्रमाणित (Valid)', en: 'Valid Only' },
                  { key: 'pending_review', ne: 'समीक्षा बाँकी', en: 'Pending Review' },
                  { key: 'invalid', ne: 'अमान्य (Invalid)', en: 'Invalid' },
                ].map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setValidityFilter(v.key)}
                    className={`px-2.5 py-1.5 rounded border font-semibold ${
                      validityFilter === v.key
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                    }`}
                  >
                    {language === 'ne' ? v.ne : v.en}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  { key: 'all', ne: 'सबै भाव', en: 'All Sentiment' },
                  { key: 'positive', ne: 'सकारात्मक', en: 'Positive' },
                  { key: 'neutral', ne: 'तटस्थ', en: 'Neutral' },
                  { key: 'negative', ne: 'सुधार आवश्यक', en: 'Negative' },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setSentimentFilter(s.key)}
                    className={`px-2.5 py-1.5 rounded border font-semibold ${
                      sentimentFilter === s.key
                        ? 'bg-police-700 text-white border-police-700'
                        : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                    }`}
                  >
                    {language === 'ne' ? s.ne : s.en}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowFbModal(true)}
              className="px-3.5 py-2 rounded bg-police-700 hover:bg-police-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'ne' ? 'नयाँ नागरिक प्रतिक्रिया थप्नुहोस्' : 'Record Citizen Feedback'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Feedback List (7 cols) */}
            <div className="lg:col-span-7 space-y-3">
              {feedbacks.length === 0 ? (
                <div className="bg-white p-8 rounded-lg border border-zinc-200 text-center text-xs text-zinc-600">
                  {language === 'ne' ? 'कुनै नागरिक प्रतिक्रिया फेला परेन।' : 'No citizen feedback records found.'}
                </div>
              ) : (
                feedbacks.map((fb) => {
                  const draftPct = workPctDrafts[fb.id] ?? fb.work_progress_pct ?? 0;
                  return (
                    <div key={fb.id} className="bg-white p-4 rounded-lg border border-police-200 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-police-900">{fb.feedback_code}</span>{' '}
                          <span className="font-bold text-zinc-900">{fb.citizen_name}</span>
                          {fb.visitor_sn && (
                            <span className="ml-1.5 text-[11px] font-mono text-zinc-700">
                              (#{formatNum(fb.visitor_sn)}{fb.linked_case_status ? ` - ${fb.linked_case_status}` : ''})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gold-100 text-police-950 font-bold text-[11px]">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-600" aria-hidden="true" />
                            {formatNum(fb.rating)}/5
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                              fb.validity_status === 'valid'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : fb.validity_status === 'invalid'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {fb.validity_status === 'valid'
                              ? language === 'ne'
                                ? 'प्रमाणित (Valid)'
                                : 'Valid'
                              : fb.validity_status === 'invalid'
                              ? language === 'ne'
                                ? 'अमान्य (Invalid)'
                                : 'Invalid'
                              : language === 'ne'
                              ? 'समीक्षा बाँकी'
                              : 'Pending Review'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              fb.ai_sentiment === 'positive'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : fb.ai_sentiment === 'negative'
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-zinc-100 text-zinc-800 border border-zinc-200'
                            }`}
                          >
                            {fb.ai_sentiment}
                          </span>
                        </div>
                      </div>

                      <div className="text-[11px] text-zinc-700 flex flex-wrap gap-3">
                        <span>{fb.concerned_department || '-'}</span>
                        <span>{fb.feedback_category}</span>
                        <span>Speed: {fb.service_speed}</span>
                        <span>Conduct: {fb.staff_behavior}</span>
                      </div>

                      <p className="text-zinc-900 leading-relaxed">{fb.comments}</p>
                      {fb.validity_reason && (
                        <p className="text-[11px] text-zinc-600">
                          <strong>{language === 'ne' ? 'प्रमाणीकरण आधार:' : 'Validation note:'}</strong> {fb.validity_reason}
                        </p>
                      )}

                      {/* Feedback Work Progress Bar & Validity Controls */}
                      <div className="p-2.5 rounded bg-zinc-50 border border-zinc-200 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-zinc-800">
                            {language === 'ne'
                              ? `यस प्रतिक्रियामा भएको काम: ${formatNum(fb.work_progress_pct ?? 0)}% (${
                                  fb.work_status === 'completed'
                                    ? 'सम्पन्न'
                                    : fb.work_status === 'in_progress'
                                    ? 'प्रक्रियामा'
                                    : 'सुरु नभएको'
                                })`
                              : `Work Done on Feedback: ${fb.work_progress_pct ?? 0}% (${fb.work_status.replace('_', ' ')})`}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleSetFeedbackValidity(fb, 'valid')}
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                fb.validity_status === 'valid'
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                              }`}
                            >
                              {language === 'ne' ? 'Valid मान्नुहोस्' : 'Mark Valid'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetFeedbackValidity(fb, 'invalid')}
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                                fb.validity_status === 'invalid'
                                  ? 'bg-rose-700 text-white border-rose-700'
                                  : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
                              }`}
                            >
                              {language === 'ne' ? 'Invalid' : 'Mark Invalid'}
                            </button>
                          </div>
                        </div>

                        <div className="w-full h-1.5 bg-zinc-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              (fb.work_progress_pct ?? 0) >= 100
                                ? 'bg-emerald-600'
                                : (fb.work_progress_pct ?? 0) > 0
                                ? 'bg-police-700'
                                : 'bg-amber-500'
                            }`}
                            style={{ width: `${fb.work_progress_pct ?? 0}%` }}
                          />
                        </div>

                        {fb.action_taken && (
                          <div className="text-[11px] text-police-950">
                            <strong>{language === 'ne' ? 'लिइएको सुधार कारबाही:' : 'Corrective Action:'}</strong>{' '}
                            {fb.action_taken}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <select
                            aria-label={language === 'ne' ? 'काम प्रगति प्रतिशत' : 'Work progress percentage'}
                            value={draftPct}
                            onChange={(e) =>
                              setWorkPctDrafts((p) => ({ ...p, [fb.id]: Number(e.target.value) }))
                            }
                            className="text-[11px] border border-zinc-300 rounded px-2 py-1 bg-white font-mono text-zinc-900"
                          >
                            <option value={0}>0% (Not Started)</option>
                            <option value={25}>25% (Initiated)</option>
                            <option value={50}>50% (In Progress)</option>
                            <option value={75}>75% (Near Done)</option>
                            <option value={100}>100% (Completed)</option>
                          </select>
                          <input
                            type="text"
                            aria-label={language === 'ne' ? 'सुधार कारबाही लेख्नुहोस्' : 'Record corrective action'}
                            value={actionDrafts[fb.id] ?? fb.action_taken ?? ''}
                            onChange={(e) => setActionDrafts((p) => ({ ...p, [fb.id]: e.target.value }))}
                            placeholder={
                              language === 'ne'
                                ? 'यस प्रतिक्रियामा भएको काम / कारबाही लेख्नुहोस्...'
                                : 'Update work done / corrective action...'
                            }
                            className="flex-1 min-w-[160px] text-xs border border-zinc-300 rounded px-2.5 py-1 bg-white text-zinc-900"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveFeedbackAction(fb)}
                            className="px-3 py-1 rounded bg-police-700 hover:bg-police-800 text-white font-semibold text-[11px]"
                          >
                            {t('action_save')}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Right AI Feedback Analytics & Valid Work Tracker (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              {fbInsights && fbInsights.valid_feedback_tracker && fbInsights.valid_feedback_tracker.length > 0 && (
                <div className="bg-white p-4 rounded-lg border border-police-200 space-y-2.5 text-xs">
                  <h2 className="font-bold text-police-950 pb-2 border-b border-zinc-200">
                    {language === 'ne'
                      ? 'प्रमाणित (Valid) प्रतिक्रियामा भएको काम ट्र्याकर'
                      : 'Valid Feedback Work Progress Tracker'}
                  </h2>
                  <div className="space-y-2">
                    {fbInsights.valid_feedback_tracker.map((item) => (
                      <div key={item.id} className="p-2.5 rounded bg-zinc-50 border border-zinc-200 space-y-1">
                        <div className="flex items-center justify-between font-bold text-zinc-900">
                          <span>
                            {item.feedback_code} ({item.citizen_name})
                          </span>
                          <span
                            className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                              item.work_progress_pct >= 100
                                ? 'bg-emerald-100 text-emerald-900'
                                : item.work_progress_pct > 0
                                ? 'bg-police-100 text-police-900'
                                : 'bg-amber-100 text-amber-950'
                            }`}
                          >
                            {formatNum(item.work_progress_pct)}%
                          </span>
                        </div>
                        {item.visitor_sn && item.linked_case_completion_pct !== null && (
                          <div className="text-[11px] text-zinc-600">
                            {language === 'ne'
                              ? `सम्बन्धित केस #${formatNum(item.visitor_sn)}: ${formatNum(item.linked_case_completion_pct)}% प्रगति`
                              : `Linked Case #${item.visitor_sn}: ${item.linked_case_completion_pct}% case progress`}
                          </div>
                        )}
                        <div className="text-[11px] text-police-900">
                          {language === 'ne' ? item.suggested_next_action_ne : item.suggested_next_action_en}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white p-4 rounded-lg border border-police-200 space-y-3 text-xs">
                <h2 className="font-bold text-police-950 pb-2 border-b border-zinc-200">
                  {language === 'ne' ? 'ए.आई. प्रतिक्रिया तथा गुनासो सारांश' : 'AI Sentiment & Theme Synthesis'}
                </h2>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded bg-emerald-50 border border-emerald-200">
                    <div className="text-lg font-bold text-emerald-800">
                      {formatNum(fbInsights?.sentiment_counts?.positive ?? 0)}
                    </div>
                    <div className="text-[11px] text-emerald-900 font-semibold">
                      {language === 'ne' ? 'सकारात्मक' : 'Positive'}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-zinc-100 border border-zinc-200">
                    <div className="text-lg font-bold text-zinc-800">
                      {formatNum(fbInsights?.sentiment_counts?.neutral ?? 0)}
                    </div>
                    <div className="text-[11px] text-zinc-700 font-semibold">
                      {language === 'ne' ? 'तटस्थ' : 'Neutral'}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-rose-50 border border-rose-200">
                    <div className="text-lg font-bold text-rose-800">
                      {formatNum(fbInsights?.sentiment_counts?.negative ?? 0)}
                    </div>
                    <div className="text-[11px] text-rose-900 font-semibold">
                      {language === 'ne' ? 'असन्तुष्ट' : 'Negative'}
                    </div>
                  </div>
                </div>

                {fbInsights && fbInsights.top_themes.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <div className="font-semibold text-zinc-800">
                      {language === 'ne' ? 'मुख्य प्रतिक्रिया विषयहरू:' : 'Detected Feedback Topics:'}
                    </div>
                    {fbInsights.top_themes.map((th) => (
                      <div key={th.topic} className="flex justify-between p-1.5 rounded bg-zinc-50 border border-zinc-200">
                        <span>{language === 'ne' ? th.label_ne : th.label_en}</span>
                        <span className="font-mono font-bold text-police-900">{formatNum(th.count)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {fbInsights && fbInsights.ai_recommendations.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-zinc-200">
                    <div className="font-bold text-police-950">
                      {language === 'ne' ? 'सुधार सुझावहरू:' : 'Recommended Improvements:'}
                    </div>
                    {fbInsights.ai_recommendations.map((rec, idx) => (
                      <div key={idx} className="p-2 rounded bg-police-50 border border-police-200 text-[11px] text-police-950">
                        {language === 'ne' ? rec.suggestion_ne : rec.suggestion_en}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRECEDENT SEARCH & Q&A */}
      {activeTab === 'search' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Semantic Precedent Search (7 cols) */}
          <div className="lg:col-span-7 bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">{t('ai_semantic_heading')}</h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                {language === 'ne'
                  ? 'सेवाग्राहीको समस्या वा व्यहोरा प्रविष्ट गर्नुहोस्; प्रणालीले ऐतिहासिक दर्ता किताबका समान केसहरू विश्लेषण गर्दछ।'
                  : 'Enter visitor problem or statement to discover similar precedents in the physical ledger.'}
              </p>
            </div>

            <form onSubmit={handleSemanticSearch} className="flex gap-2">
              <input
                type="text"
                aria-label={t('ai_semantic_heading')}
                value={semanticQuery}
                onChange={(e) => setSemanticQuery(e.target.value)}
                placeholder={
                  language === 'ne'
                    ? 'उदा: लेनदेन सम्बन्धी विवाद, नाता प्रमाणित, दुर्घटना बीमा दाबी...'
                    : 'e.g. Property dispute, relationship verification, lost ID certificate...'
                }
                className="flex-1 text-xs bg-zinc-50 border border-zinc-300 rounded px-3 py-2 bg-white text-zinc-900"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white text-xs font-medium px-4 py-2 rounded transition flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSearching ? (language === 'ne' ? 'खोज्दै...' : 'Searching...') : t('ai_search_btn')}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-700 pt-1">
              <span className="text-[11px] font-semibold text-zinc-700">{language === 'ne' ? 'द्रुत उदाहरण:' : 'Examples:'}</span>
              {[
                language === 'ne' ? 'लेनदेन सम्बन्धी छलफल' : 'Financial transaction dispute',
                language === 'ne' ? 'नाता प्रमाणित सिफारिस' : 'Relationship verification letter',
                language === 'ne' ? 'सवारी दुर्घटना सोधपुछ' : 'Vehicle accident inquiry',
                language === 'ne' ? 'नागरिकता हराएको मुचुल्का' : 'Lost citizenship report',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSemanticQuery(chip)}
                  className="bg-zinc-100 hover:bg-zinc-200 text-zinc-800 px-2 py-0.5 rounded text-[11px] transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {similarityResults && (
              <div className="mt-4 pt-4 border-t border-zinc-200 space-y-4">
                <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-zinc-700" aria-hidden="true" />
                      <span>{language === 'ne' ? 'सिफारिस गरिएको कार्यप्रक्रिया' : 'Recommended Action'}</span>
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-200 text-zinc-900 font-semibold">
                      {similarityResults.topConfidence} Confidence
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div>
                      <span className="text-zinc-600">{t('col_9_dept')}: </span>
                      <span className="font-semibold text-zinc-900">{similarityResults.recommendedDepartment}</span>
                    </div>
                    {similarityResults.recommendedOfficer && (
                      <div>
                        <span className="text-zinc-600">{language === 'ne' ? 'जिम्मेवार अधिकृत:' : 'Officer:'} </span>
                        <span className="font-semibold text-zinc-900">{similarityResults.recommendedOfficer}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-700 bg-white p-2 rounded border border-zinc-200">
                    "{similarityResults.summaryReason}"
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-zinc-800">
                    {language === 'ne'
                      ? `विगतका समान दर्ता किताब रेकर्डहरू (${formatNum(similarityResults.matches.length)})`
                      : `Matching Historical Ledger Records (${formatNum(similarityResults.matches.length)})`}
                  </h3>

                  {similarityResults.matches.map((m) => (
                    <div
                      key={m.id || m.sn}
                      className="p-3 bg-white hover:bg-zinc-50 border border-zinc-200 rounded transition text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-zinc-700">#{formatNum(m.sn)}</span>
                          <span className="font-semibold text-zinc-900">{m.visitor_name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 border border-zinc-200">
                            {formatNum(m.similarity_percentage)}% {language === 'ne' ? 'समानता' : 'match'}
                          </span>
                          <button
                            type="button"
                            aria-label={language === 'ne' ? 'व्यहोरा प्रतिलिपि गर्नुहोस्' : 'Copy description'}
                            onClick={() => handleCopyPrecedent(m.sn, m.work_description)}
                            className="p-1 text-zinc-600 hover:text-zinc-900 transition"
                          >
                            {copiedId === m.sn ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <p className="text-zinc-800 text-xs leading-relaxed">{m.work_description}</p>

                      <div className="flex items-center justify-between text-[11px] text-zinc-700 pt-1.5 border-t border-zinc-100">
                        <span>
                          {t('col_9_dept')}: <strong className="text-zinc-900 font-medium">{m.concerned_department}</strong>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            m.work_status === 'काम भएको'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-zinc-100 text-zinc-800'
                          }`}
                        >
                          {m.work_status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Progress & Feedback Smart Q&A (5 cols) */}
          <div className="lg:col-span-5 bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-zinc-700" aria-hidden="true" />
                <span>{t('ai_query_heading')}</span>
              </h2>
              <p className="text-xs text-zinc-600 mt-0.5">
                {language === 'ne'
                  ? 'के के सम्पन्न भयो, के के बाँकी छ, र नागरिक प्रतिक्रिया/सुझावबारे प्रश्न सोध्नुहोस्'
                  : 'Ask about completed vs remaining progress, overdue cases, or citizen feedback insights.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                language === 'ne' ? 'के के सम्पन्न र के के बाँकी छ?' : 'What is completed vs remaining?',
                language === 'ne' ? 'नागरिक प्रतिक्रिया र सुझाव देखाउनुहोस्' : 'Feedback summary and suggestions',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAskQuery(preset)}
                  className="bg-police-50 hover:bg-police-100 text-police-900 border border-police-200 px-2 py-1 rounded text-[11px] font-medium"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleAskAI} className="space-y-2">
              <textarea
                rows={3}
                aria-label={t('ai_query_heading')}
                value={askQuery}
                onChange={(e) => setAskQuery(e.target.value)}
                placeholder={
                  language === 'ne'
                    ? 'उदा: हाल कति काम सम्पन्न र कति बाँकी छन्? वा प्रतिक्रिया अनुसार के सुधार सुझाव छ?'
                    : 'e.g. What is completed vs remaining? Or summarize citizen feedback and next steps...'
                }
                className="w-full text-xs bg-zinc-50 border border-zinc-300 rounded p-2.5 text-zinc-900 resize-none"
              />
              <button
                type="submit"
                disabled={isAsking}
                className="w-full bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white text-xs font-medium py-2 rounded transition flex items-center justify-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAsking ? (language === 'ne' ? 'विश्लेषण गर्दैछ...' : 'Analyzing...') : t('ai_query_btn')}</span>
              </button>
            </form>

            {qaAnswer && (
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded text-xs space-y-1.5">
                <div className="text-zinc-900 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{language === 'ne' ? 'प्रमाणीकृत प्रतिउत्तर:' : 'Verified Answer:'}</span>
                </div>
                <p className="text-zinc-800 leading-relaxed whitespace-pre-line">{qaAnswer}</p>
              </div>
            )}

            <div className="pt-3 border-t border-zinc-100 text-[11px] text-zinc-600 space-y-1.5">
              <p className="font-semibold text-zinc-800">
                {language === 'ne' ? 'सुरक्षा तथा गोपनीयता मापदण्ड:' : 'Security & Privacy Standards:'}
              </p>
              <ul className="list-disc list-inside space-y-1">
                <li>{language === 'ne' ? 'कुनै पनि नागरिकको व्यक्तिगत विवरण बाह्य सर्भरमा जाँदैन।' : 'No citizen data is transmitted to external servers.'}</li>
                <li>{language === 'ne' ? 'प्रणाली पूर्ण रूपमा प्रहरी कार्यालयको स्थानीय सुरक्षित प्रणालीमै सञ्चालन हुन्छ।' : 'Runs strictly within the local departmental secure environment.'}</li>
                <li>{language === 'ne' ? 'प्रगति, प्रतिक्रिया र सुझाव सबै कार्यालयका आधिकारिक अभिलेखमा आधारित छन्।' : 'Progress breakdowns and suggestions reflect official office records.'}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Citizen Feedback Modal */}
      {showFbModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fb-modal-title"
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
        >
          <div className="bg-white rounded-lg border border-zinc-300 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-police-50 border-b border-police-200 flex items-center justify-between">
              <h2 id="fb-modal-title" className="text-sm font-bold text-police-950">
                {language === 'ne' ? 'नयाँ नागरिक प्रतिक्रिया अभिलेख' : 'Record Citizen Feedback'}
              </h2>
              <button
                type="button"
                aria-label={t('action_close')}
                onClick={() => setShowFbModal(false)}
                className="p-1 text-zinc-600 hover:text-zinc-900"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateFeedback} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fb-name" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'नागरिकको नाम *' : 'Citizen Name *'}
                  </label>
                  <input
                    id="fb-name"
                    type="text"
                    required
                    value={fbForm.citizen_name}
                    onChange={(e) => setFbForm((p) => ({ ...p, citizen_name: e.target.value }))}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="fb-sn" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्बन्धित क्र.सं. (ऐच्छिक)' : 'Linked S.N. (Optional)'}
                  </label>
                  <input
                    id="fb-sn"
                    type="text"
                    value={fbForm.visitor_register_id}
                    onChange={(e) => setFbForm((p) => ({ ...p, visitor_register_id: e.target.value }))}
                    placeholder="e.g. 12"
                    className="w-full border border-zinc-300 rounded p-2 font-mono text-zinc-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="fb-rating" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'मूल्याङ्कन (१-५)' : 'Rating (1-5)'}
                  </label>
                  <select
                    id="fb-rating"
                    value={fbForm.rating}
                    onChange={(e) => setFbForm((p) => ({ ...p, rating: Number(e.target.value) }))}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900 font-semibold"
                  >
                    <option value={5}>5 - Excellent</option>
                    <option value={4}>4 - Good</option>
                    <option value={3}>3 - Average</option>
                    <option value={2}>2 - Dissatisfied</option>
                    <option value={1}>1 - Poor</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-speed" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सेवा गति' : 'Service Speed'}
                  </label>
                  <select
                    id="fb-speed"
                    value={fbForm.service_speed}
                    onChange={(e) => setFbForm((p) => ({ ...p, service_speed: e.target.value }))}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="fast">{language === 'ne' ? 'छिटो (Fast)' : 'Fast'}</option>
                    <option value="normal">{language === 'ne' ? 'सामान्य (Normal)' : 'Normal'}</option>
                    <option value="slow">{language === 'ne' ? 'ढिलो (Slow)' : 'Slow'}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-behavior" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'प्रहरी व्यवहार' : 'Staff Conduct'}
                  </label>
                  <select
                    id="fb-behavior"
                    value={fbForm.staff_behavior}
                    onChange={(e) => setFbForm((p) => ({ ...p, staff_behavior: e.target.value }))}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    <option value="polite">{language === 'ne' ? 'सभ्य / सहयोगी' : 'Polite / Helpful'}</option>
                    <option value="neutral">{language === 'ne' ? 'सामान्य' : 'Neutral'}</option>
                    <option value="rude">{language === 'ne' ? 'असहयोगी / रूखो' : 'Rude / Unhelpful'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fb-cat" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'प्रतिक्रिया विषय' : 'Feedback Category'}
                  </label>
                  <select
                    id="fb-cat"
                    value={fbForm.feedback_category}
                    onChange={(e) => setFbForm((p) => ({ ...p, feedback_category: e.target.value }))}
                    className="w-full border border-zinc-300 rounded p-2 bg-white text-zinc-900"
                  >
                    {(fbCategories.length > 0
                      ? fbCategories
                      : [
                          { code: 'सेवा गुणस्तर', label_ne: 'सेवा गुणस्तर', label_en: 'Service Quality' },
                          { code: 'समयपालना', label_ne: 'समयपालना', label_en: 'Timeliness' },
                          { code: 'प्रहरी व्यवहार', label_ne: 'प्रहरी व्यवहार', label_en: 'Staff Conduct' },
                          { code: 'सुधार सुझाव', label_ne: 'सुधार सुझाव', label_en: 'Improvement Suggestion' },
                        ]
                    ).map((c) => (
                      <option key={c.code} value={c.code}>
                        {language === 'ne' ? c.label_ne : c.label_en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-dept" className="block font-semibold text-zinc-800 mb-1">
                    {language === 'ne' ? 'सम्बन्धित शाखा' : 'Concerned Branch'}
                  </label>
                  <input
                    id="fb-dept"
                    type="text"
                    value={fbForm.concerned_department}
                    onChange={(e) => setFbForm((p) => ({ ...p, concerned_department: e.target.value }))}
                    className="w-full border border-zinc-300 rounded p-2 text-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fb-comments" className="block font-semibold text-zinc-800 mb-1">
                  {language === 'ne' ? 'सेवाग्राहीको प्रतिक्रिया र सुझाव *' : 'Citizen Feedback & Suggestion *'}
                </label>
                <textarea
                  id="fb-comments"
                  rows={3}
                  required
                  value={fbForm.comments}
                  onChange={(e) => setFbForm((p) => ({ ...p, comments: e.target.value }))}
                  placeholder={language === 'ne' ? 'सेवाग्राहीले अनुभव गरेको सकारात्मक पक्ष वा सुधार सुझाव...' : 'Enter feedback comments and improvement suggestions...'}
                  className="w-full border border-zinc-300 rounded p-2 text-zinc-900 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setShowFbModal(false)}
                  className="px-3 py-1.5 rounded border border-zinc-300 text-zinc-700 font-medium"
                >
                  {t('action_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={fbSubmitting}
                  className="px-4 py-1.5 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
                >
                  {fbSubmitting ? (language === 'ne' ? 'सुरक्षित हुँदै...' : 'Saving...') : t('action_save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
