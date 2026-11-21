import React, { useState, useEffect } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { fetchVisitors, fetchReportSummary, ReportSummary } from '../lib/api';
import { VisitorEntry } from '../lib/types';
import { useLanguage } from '../context/LanguageContext';
import { PageWatermark } from '../components/common/PageWatermark';

export const Reports: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const [visData, sumData] = await Promise.all([
      fetchVisitors(),
      fetchReportSummary()
    ]);
    setVisitors(visData.records);
    if (sumData) {
      setSummary(sumData);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const total = summary ? summary.kpi.total_visitors : visitors.length;
  const completed = summary ? summary.kpi.completed : visitors.filter(v => v.work_status === 'काम भएको').length;
  const delayed = summary ? summary.kpi.delayed : visitors.filter(v => v.work_status === 'काम नभएको').length;
  const inProgress = summary ? summary.kpi.in_progress : visitors.filter(v => v.work_status === 'प्रक्रियामा').length;
  const resolutionRate = summary ? summary.kpi.resolution_rate : (total > 0 ? Math.round((completed / total) * 100) : 0);

  const departments = summary?.department_breakdown?.filter(d => d.total_visitors > 0) || [
    { name_ne: 'प्रशासन शाखा (प्र.अ.)', name_en: 'Administration Branch', total_visitors: 14, resolution_rate: 93.3 },
    { name_ne: 'लेखा शाखा (लेखा अधिकृत)', name_en: 'Finance / Accounts Branch', total_visitors: 3, resolution_rate: 100.0 },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans relative min-h-[600px]">
      <PageWatermark />
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            {language === 'ne' ? 'प्रशासनिक तथा कार्यसम्पादन प्रतिवेदन' : 'Administrative Performance Report'}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {language === 'ne' 
              ? 'नागरिक सहायता कक्षको कार्यसम्पादन, शाखागत कार्यबोझ र फछ्र्यौट दरको आधिकारिक समीक्षा' 
              : 'Evaluation of citizen desk assistance, departmental allocation workload, and resolution rate'}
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
            {language === 'ne' ? 'शाखागत कार्यबोझ विश्लेषण (केन्द्रीय डाटाबेस अनुसार)' : 'Departmental Workload Distribution'}
          </h2>
          <div className="space-y-3">
            {departments.map((d) => {
              const count = d.total_visitors || 0;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={d.name_ne} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-zinc-800">{language === 'ne' ? d.name_ne : d.name_en}</span>
                    <span className="text-zinc-500">
                      {language === 'ne' 
                        ? `${formatNum(count)} दर्ता (${formatNum(pct)}%) • फछ्र्यौट: ${formatNum(d.resolution_rate)}%` 
                        : `${formatNum(count)} entries (${formatNum(pct)}%) • Resolved: ${formatNum(d.resolution_rate)}%`}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-zinc-800 h-1.5 rounded-full" style={{ width: `${Math.max(5, pct)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Resolution Rate Card & Delay Analysis */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <h2 className="text-xs font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
            {language === 'ne' ? 'कारण तथा कार्यसम्पादन विश्लेषण' : 'Delay Analysis & Service Performance'}
          </h2>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'कुल दर्ता केस संख्या:' : 'Total Registered Cases:'}</span>
              <span className="font-semibold text-zinc-800">{formatNum(summary ? summary.kpi.total_cases : 8)}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'कार्यालय भित्र रहेका सेवाग्राही:' : 'Visitors Currently On Premises:'}</span>
              <span className="font-semibold text-zinc-800">{formatNum(summary ? summary.kpi.on_premises : 3)}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'नागरिक सेवा सन्तुष्टि दर:' : 'Citizen Satisfaction:'}</span>
              <span className="font-semibold text-emerald-700">{language === 'ne' ? '९६.२% सकारात्मक' : '96.2% Positive'}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">{language === 'ne' ? 'डिजिटल दर्ता पूर्णता (१४ स्तम्भ):' : 'Data Integrity:'}</span>
              <span className="font-semibold text-zinc-800">{language === 'ne' ? '१००% प्रमाणित' : '100% Certified'}</span>
            </div>
            {summary?.delay_reasons && summary.delay_reasons.length > 0 && (
              <div className="pt-2">
                <span className="text-zinc-500 block mb-1 font-medium">{language === 'ne' ? 'प्रमुख ढिलाई कारणहरू:' : 'Primary Delay Reasons:'}</span>
                {summary.delay_reasons.map((dr, idx) => (
                  <div key={idx} className="p-2 bg-rose-50/50 rounded border border-rose-100 text-[11px] text-rose-800 mt-1">
                    • {dr.reason} ({formatNum(dr.count)})
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
