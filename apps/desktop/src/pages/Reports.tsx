import React, { useState, useEffect } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { fetchReportSummary, fetchOffices, ReportSummary } from '../lib/api';
import { Office } from '../lib/types';
import { useLanguage } from '../context/LanguageContext';

export const Reports: React.FC = () => {
  const { language, t, formatNum } = useLanguage();
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [offices, setOffices] = useState<Office[]>([]);
  const [officeFilter, setOfficeFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const [sumData, offData] = await Promise.all([
      fetchReportSummary(officeFilter),
      fetchOffices(),
    ]);
    if (sumData) setSummary(sumData);
    setOffices(offData.offices || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [officeFilter]);

  const kpi = summary?.kpi;
  const total = kpi?.total_visitors ?? 0;
  const completed = kpi?.completed ?? 0;
  const delayed = kpi?.delayed ?? 0;
  const inProgress = kpi?.in_progress ?? 0;
  const resolutionRate = kpi?.resolution_rate ?? 0;
  const departments = (summary?.department_breakdown || []).filter((d) => d.total_visitors > 0);
  const officeRows = summary?.office_breakdown || [];
  const grievanceGists = summary?.grievance_summary?.by_gist || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 font-sans">
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-police-950 tracking-tight">
            {language === 'ne' ? 'प्रशासनिक तथा औसत कार्यसम्पादन प्रतिवेदन' : 'Administrative Performance & Delay Analytics'}
          </h1>
          <p className="text-xs text-zinc-600 mt-0.5">
            {language === 'ne'
              ? 'सेवाग्राहीको काम सम्पन्न औसत समय, ढिलाइ दिन, नहुनुपर्ने काम र गुनासो जिस्टको वास्तविक तथ्याङ्क'
              : 'Average resolution duration, delay days, service outcome breakdown, and grievance gist metrics'}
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
              <option value="all">{language === 'ne' ? 'सबै अनुगमन कार्यालय' : 'All Monitored Offices'}</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {language === 'ne' ? o.name_ne : o.name_en}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-300 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-600" aria-hidden="true" />
            <span>{t('action_print')}</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            aria-label={t('action_refresh')}
            className="p-1.5 text-zinc-700 hover:text-zinc-900 bg-white border border-zinc-300 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-lg border border-police-200">
          <p className="text-xs font-semibold text-zinc-700">{t('metric_total')}</p>
          <h2 className="text-2xl font-bold text-police-950 mt-1">{formatNum(total)}</h2>
          <p className="text-[11px] text-zinc-600 mt-1">
            {language === 'ne' ? `पुनः फलो-अप: ${formatNum(kpi?.repeat_visits ?? 0)}` : `Repeat visits: ${kpi?.repeat_visits ?? 0}`}
          </p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-police-200">
          <p className="text-xs font-semibold text-emerald-800">{t('metric_completed')}</p>
          <h2 className="text-2xl font-bold text-emerald-800 mt-1">{formatNum(completed)}</h2>
          <p className="text-[11px] text-emerald-700 mt-1">
            {language === 'ne' ? `फछ्र्यौट दर: ${formatNum(resolutionRate)}%` : `Resolution Rate: ${resolutionRate}%`}
          </p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-police-200">
          <p className="text-xs font-semibold text-rose-800">{language === 'ne' ? 'बाँकी / बन्द (काम नभएको)' : 'Pending / Ineligible'}</p>
          <h2 className="text-2xl font-bold text-rose-800 mt-1">{formatNum(delayed)}</h2>
          <p className="text-[11px] text-rose-700 mt-1">
            {language === 'ne'
              ? `नहुनुपर्ने बन्द: ${formatNum(kpi?.ineligible_closed ?? 0)} | बाँकी: ${formatNum(kpi?.legitimate_pending ?? 0)}`
              : `Ineligible: ${kpi?.ineligible_closed ?? 0} | Pending: ${kpi?.legitimate_pending ?? 0}`}
          </p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-police-200">
          <p className="text-xs font-semibold text-police-900">
            {language === 'ne' ? 'औसत कार्य सम्पन्न समय' : 'Avg Resolution Time'}
          </p>
          <h2 className="text-2xl font-bold text-police-800 mt-1">
            {formatNum(kpi?.average_resolution_days ?? 0)} {language === 'ne' ? 'दिन' : 'days'}
          </h2>
          <p className="text-[11px] text-zinc-600 mt-1">
            {language === 'ne'
              ? `औसत ढिलाइ: ${formatNum(kpi?.average_delay_days ?? 0)} दिन`
              : `Avg delay: ${kpi?.average_delay_days ?? 0} days`}
          </p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-police-200">
          <p className="text-xs font-semibold text-amber-800">{language === 'ne' ? 'प्रक्रियामा / गुनासो' : 'In Progress / Grievances'}</p>
          <h2 className="text-2xl font-bold text-amber-800 mt-1">{formatNum(inProgress)}</h2>
          <p className="text-[11px] text-zinc-600 mt-1">
            {language === 'ne'
              ? `गुनासो: ${formatNum(summary?.grievance_summary?.total ?? 0)} (खुला: ${formatNum(summary?.grievance_summary?.open ?? 0)})`
              : `Grievances: ${summary?.grievance_summary?.total ?? 0} (Open: ${summary?.grievance_summary?.open ?? 0})`}
          </p>
        </div>
      </div>

      {/* Multi-Office 3-Step Monitoring Breakdown */}
      {officeRows.length > 1 && (
        <div className="bg-white p-5 rounded-lg border border-police-200 space-y-3">
          <h2 className="text-xs font-bold text-police-950 pb-2 border-b border-zinc-200">
            {language === 'ne'
              ? '३-स्टेप तालुक कार्यालयगत मनिटरिङ सारांश'
              : '3-Step Supervising Office Monitoring Breakdown'}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-police-50 text-police-950 font-bold border-b border-police-200">
                <tr>
                  <th className="py-2 px-3">{language === 'ne' ? 'कार्यालय इकाई' : 'Office Unit'}</th>
                  <th className="py-2 px-3 text-center">{language === 'ne' ? 'तह' : 'Level'}</th>
                  <th className="py-2 px-3 text-center">{language === 'ne' ? 'कुल सेवाग्राही' : 'Total'}</th>
                  <th className="py-2 px-3 text-center">{language === 'ne' ? 'सम्पन्न' : 'Completed'}</th>
                  <th className="py-2 px-3 text-center">{language === 'ne' ? 'बाँकी/बन्द' : 'Pending/Closed'}</th>
                  <th className="py-2 px-3 text-center">{language === 'ne' ? 'गुनासो' : 'Grievances'}</th>
                  <th className="py-2 px-3 text-center">{language === 'ne' ? 'फछ्र्यौट दर' : 'Resolution %'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {officeRows.map((off) => (
                  <tr key={off.id}>
                    <td className="py-2 px-3 font-semibold text-zinc-900">
                      {language === 'ne' ? off.name_ne : off.name_en}
                    </td>
                    <td className="py-2 px-3 text-center font-mono">{formatNum(off.hierarchy_level)}</td>
                    <td className="py-2 px-3 text-center font-mono">{formatNum(off.total_visitors)}</td>
                    <td className="py-2 px-3 text-center font-mono text-emerald-800">{formatNum(off.completed)}</td>
                    <td className="py-2 px-3 text-center font-mono text-rose-800">{formatNum(off.delayed)}</td>
                    <td className="py-2 px-3 text-center font-mono">{formatNum(off.grievances)}</td>
                    <td className="py-2 px-3 text-center font-mono font-bold">{formatNum(off.resolution_rate)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Department & Grievance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-lg border border-police-200 space-y-4">
          <h2 className="text-xs font-bold text-police-950 pb-2 border-b border-zinc-200">
            {language === 'ne' ? 'शाखागत कार्यबोझ विश्लेषण' : 'Departmental Workload Distribution'}
          </h2>
          {departments.length === 0 ? (
            <p className="text-xs text-zinc-600">{language === 'ne' ? 'हाल शाखागत दर्ता छैन।' : 'No departmental visitor entries yet.'}</p>
          ) : (
            <div className="space-y-3">
              {departments.map((d) => {
                const count = d.total_visitors || 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={d.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-zinc-900">{language === 'ne' ? d.name_ne : d.name_en}</span>
                      <span className="text-zinc-600 font-mono">
                        {formatNum(count)} ({formatNum(pct)}%) | {formatNum(d.resolution_rate)}%
                      </span>
                    </div>
                    <div className="w-full bg-zinc-100 h-2 rounded-full overflow-hidden">
                      <div className="bg-police-700 h-2 rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-lg border border-police-200 space-y-4">
          <h2 className="text-xs font-bold text-police-950 pb-2 border-b border-zinc-200">
            {language === 'ne' ? 'गुनासो मुख्य जिस्ट तथा ढिलाइ विश्लेषण' : 'Grievance Key Gist & Delay Summary'}
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-zinc-100">
              <span className="text-zinc-600">{language === 'ne' ? 'गेटबाट तत्काल फिर्ता पठाइएका:' : 'Immediate Gate Returns:'}</span>
              <span className="font-bold font-mono text-zinc-900">{formatNum(kpi?.immediate_gate_returns ?? 0)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-zinc-100">
              <span className="text-zinc-600">{language === 'ne' ? 'प्रतीक्षारत संशोधन अनुरोध:' : 'Pending Correction Approvals:'}</span>
              <span className="font-bold font-mono text-zinc-900">{formatNum(kpi?.pending_corrections ?? 0)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-zinc-100">
              <span className="text-zinc-600">{language === 'ne' ? 'ढिलाइ भई सम्पन्न भएका काम:' : 'Completed After Delay:'}</span>
              <span className="font-bold font-mono text-zinc-900">{formatNum(kpi?.delayed_completions ?? 0)}</span>
            </div>

            {grievanceGists.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <span className="text-zinc-700 font-bold block">
                  {language === 'ne' ? 'गुनासोको मुख्य जिस्ट वर्गीकरण:' : 'Grievances by Key Gist:'}
                </span>
                {grievanceGists.map((g) => (
                  <div key={g.gist} className="flex justify-between p-2 rounded bg-amber-50 border border-amber-200 text-amber-950">
                    <span className="font-medium">{g.gist}</span>
                    <span className="font-mono font-bold">{formatNum(g.count)}</span>
                  </div>
                ))}
              </div>
            )}

            {summary?.delay_reasons && summary.delay_reasons.length > 0 && (
              <div className="pt-2 space-y-1">
                <span className="text-zinc-700 font-bold block">
                  {language === 'ne' ? 'काम नहुनुका प्रमुख कारणहरू:' : 'Primary Non-Completion Reasons:'}
                </span>
                {summary.delay_reasons.map((dr, idx) => (
                  <div key={idx} className="p-2 bg-rose-50 rounded border border-rose-200 text-[11px] text-rose-900">
                    {dr.reason} ({formatNum(dr.count)})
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
