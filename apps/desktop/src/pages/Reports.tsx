import React, { useState, useEffect } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { fetchVisitors } from '../lib/api';
import { VisitorEntry } from '../lib/types';
import { useLanguage } from '../context/LanguageContext';

export const Reports: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchVisitors();
    setVisitors(data.records);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const total = visitors.length;
  const completed = visitors.filter(v => v.work_status === 'काम भएको').length;
  const delayed = visitors.filter(v => v.work_status === 'काम नभएको').length;
  const inProgress = visitors.filter(v => v.work_status === 'प्रक्रियामा').length;

  const resolutionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            {language === 'ne' ? 'प्रशासनिक तथा कार्यसम्पादन प्रतिवेदन' : 'Administrative Performance Report'}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {language === 'ne' 
              ? 'नागरिक सहायता कक्षको कार्यसम्पादन, शाखागत कार्यबोझ र फछ्र्यौट दरको समीक्षा' 
              : 'Evaluation of visitor assistance, branch allocation workload, and resolution rate'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-500" />
            <span>{t('action_print')}</span>
          </button>
          <button
            onClick={loadData}
            title={t('action_refresh')}
            className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-zinc-500">{t('metric_total')}</p>
          <h2 className="text-2xl font-bold text-zinc-900 mt-1">{formatNum(total)}</h2>
          <p className="text-[11px] text-zinc-400 mt-1">{t('metric_total_desc')}</p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-emerald-700">{t('metric_completed')}</p>
          <h2 className="text-2xl font-bold text-emerald-700 mt-1">{formatNum(completed)}</h2>
          <p className="text-[11px] text-emerald-600/80 mt-1">
            {language === 'ne' ? `फछ्र्यौट दर: ${formatNum(resolutionRate)}%` : `Resolution Rate: ${formatNum(resolutionRate)}%`}
          </p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-rose-700">{t('metric_delayed')}</p>
          <h2 className="text-2xl font-bold text-rose-700 mt-1">{formatNum(delayed)}</h2>
          <p className="text-[11px] text-rose-600/80 mt-1">{t('metric_delayed_desc')}</p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-amber-700">{t('tab_in_progress')}</p>
          <h2 className="text-2xl font-bold text-amber-700 mt-1">{formatNum(inProgress)}</h2>
          <p className="text-[11px] text-amber-600/80 mt-1">{language === 'ne' ? 'जाँचधीन तथा प्रक्रियामा' : 'Under active inquiry'}</p>
        </div>
      </div>

      {/* Breakdown Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section Breakdown */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <h2 className="text-xs font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
            {language === 'ne' ? 'शाखागत कार्यबोझ विश्लेषण' : 'Departmental Workload Distribution'}
          </h2>
          <div className="space-y-3">
            {[
              { nameNe: 'प्रशासन शाखा (प्र.अ.)', nameEn: 'Administration Branch', count: 3, pct: 40 },
              { nameNe: 'लेखा शाखा (लेखा अधिकृत)', nameEn: 'Finance / Accounts Branch', count: 2, pct: 30 },
              { nameNe: 'पूर्वाधार तथा निर्माण शाखा', nameEn: 'Infrastructure & Construction', count: 2, pct: 20 },
              { nameNe: 'नागरिक सहायता कक्ष / अन्य', nameEn: 'Citizen Desk / Other', count: 1, pct: 10 }
            ].map((d) => (
              <div key={d.nameNe} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-800">{language === 'ne' ? d.nameNe : d.nameEn}</span>
                  <span className="text-zinc-500">
                    {language === 'ne' 
                      ? `${formatNum(d.count)} केस (${formatNum(d.pct)}%)` 
                      : `${formatNum(d.count)} cases (${formatNum(d.pct)}%)`}
                  </span>
                </div>
                <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-zinc-800 h-1.5 rounded-full" style={{ width: `${d.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Resolution Rate Card */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <h2 className="text-xs font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
            {language === 'ne' ? 'दैनिक कार्यसम्पादन दक्षता' : 'Daily Operational Metrics'}
          </h2>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'औसत सेवा समय:' : 'Average Service Time:'}</span>
              <span className="font-semibold text-zinc-800">{language === 'ne' ? '२४ मिनेट' : '24 Minutes'}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'नागरिक सन्तुष्टि मूल्याङ्कन:' : 'Citizen Satisfaction:'}</span>
              <span className="font-semibold text-emerald-700">{language === 'ne' ? '९४.२% सकारात्मक' : '94.2% Positive'}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'डिजिटल प्रविष्टि पूर्णता:' : 'Data Completeness:'}</span>
              <span className="font-semibold text-zinc-800">{language === 'ne' ? '१००% (१४ स्तम्भ पूर्ण)' : '100% (All 14 Cols)'}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-zinc-500">{language === 'ne' ? 'कार्यरत अधिकृत संख्या:' : 'Active Duty Staff:'}</span>
              <span className="font-semibold text-zinc-800">{language === 'ne' ? '१२ जना' : '12 Officers'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
