import React, { useState, useEffect } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { fetchVisitors } from '../lib/api';
import { VisitorEntry } from '../lib/types';
import { toNepaliDigits } from '../lib/nepaliDate';

export const Reports: React.FC = () => {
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
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            प्रशासनिक तथा कार्यसम्पादन प्रतिवेदन (Administrative Reports)
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            नागरिक सहायता कक्षको कार्यसम्पादन, शाखागत कार्यबोझ र ढिलाइको विस्तृत विश्लेषण
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 px-3 py-1.5 rounded text-xs font-medium transition"
          >
            <Printer className="w-3.5 h-3.5 text-zinc-500" />
            <span>प्रतिवेदन प्रिन्ट गर्नुहोस्</span>
          </button>
          <button
            onClick={loadData}
            className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-zinc-500">कुल दर्ता संख्या</p>
          <h2 className="text-2xl font-bold text-zinc-900 mt-1">{toNepaliDigits(total)}</h2>
          <p className="text-[11px] text-zinc-400 mt-1">दर्ता पुस्तिकामा अभिलेख</p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-emerald-700">काम भएको (सम्पन्न)</p>
          <h2 className="text-2xl font-bold text-emerald-700 mt-1">{toNepaliDigits(completed)}</h2>
          <p className="text-[11px] text-emerald-600/80 mt-1">फछ्र्यौट दर: {toNepaliDigits(resolutionRate)}%</p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-rose-700">काम नभएको (रोकिएको)</p>
          <h2 className="text-2xl font-bold text-rose-700 mt-1">{toNepaliDigits(delayed)}</h2>
          <p className="text-[11px] text-rose-600/80 mt-1">कागजात अपुग वा अन्य कारण</p>
        </div>

        <div className="bg-white p-4 rounded-lg border border-zinc-200">
          <p className="text-xs font-medium text-amber-700">प्रक्रियामा रहेको</p>
          <h2 className="text-2xl font-bold text-amber-700 mt-1">{toNepaliDigits(inProgress)}</h2>
          <p className="text-[11px] text-amber-600/80 mt-1">जाँचधीन तथा मुचुल्का</p>
        </div>
      </div>

      {/* Breakdown Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section Breakdown */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <h2 className="text-xs font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
            शाखागत कार्यबोझ विश्लेषण (Departmental Workload)
          </h2>
          <div className="space-y-3">
            {[
              { name: 'प्रशासन शाखा (प्र.अ.)', count: 3, pct: 40 },
              { name: 'लेखा शाखा (लेखा अधिकृत)', count: 2, pct: 30 },
              { name: 'पूर्वाधार तथा निर्माण शाखा', count: 2, pct: 20 },
              { name: 'नागरिक सहायता कक्ष / अन्य', count: 1, pct: 10 }
            ].map((d) => (
              <div key={d.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-800">{d.name}</span>
                  <span className="text-zinc-500">{toNepaliDigits(d.count)} केस ({toNepaliDigits(d.pct)}%)</span>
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
            दैनिक कार्यसम्पादन दक्षता (Performance Efficiency)
          </h2>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">औसत समाधान समय:</span>
              <span className="font-semibold text-zinc-800">२४ मिनेट</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">नागरिक सन्तुष्टि मूल्याङ्कन:</span>
              <span className="font-semibold text-emerald-700">९४.२% सकारात्मक</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-zinc-50">
              <span className="text-zinc-500">डिजिटल प्रविष्टि यथार्थता:</span>
              <span className="font-semibold text-zinc-800">१००% (१४ स्तम्भ पूर्ण)</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-zinc-500">हाल सक्रिय अधिकृत:</span>
              <span className="font-semibold text-zinc-800">१२ जना खटिएका</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
