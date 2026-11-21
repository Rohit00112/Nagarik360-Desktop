import React, { useState, useEffect } from 'react';
import { BarChart3, Printer, Download, RefreshCw, CheckCircle, ClockAlert, Users } from 'lucide-react';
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
      <div className="pb-2 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-crimson-800" />
            <span>प्रशासनिक तथा कार्यसम्पादन प्रतिवेदन (Administrative Reports)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            नागरिक सहायता कक्षको कार्यसम्पादन, शाखागत कार्यबोझ र ढिलाइको विस्तृत विश्लेषण
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">कुल दर्ता संख्या</p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{toNepaliDigits(total)}</h3>
          <p className="text-[11px] text-slate-400 mt-1">दर्ता पुस्तिकामा अभिलेख</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-emerald-700">काम भएको (सम्पन्न)</p>
          <h3 className="text-2xl font-bold text-emerald-700 mt-1">{toNepaliDigits(completed)}</h3>
          <p className="text-[11px] text-emerald-600/80 mt-1">फछ्र्यौट दर: {toNepaliDigits(resolutionRate)}%</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-rose-700">काम नभएको (रोकिएको)</p>
          <h3 className="text-2xl font-bold text-rose-700 mt-1">{toNepaliDigits(delayed)}</h3>
          <p className="text-[11px] text-rose-600/80 mt-1">कागजात अपुग</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-amber-700">प्रक्रियामा रहेको</p>
          <h3 className="text-2xl font-bold text-amber-700 mt-1">{toNepaliDigits(inProgress)}</h3>
          <p className="text-[11px] text-amber-600/80 mt-1">जाँचधीन तथा मुचुल्का</p>
        </div>
      </div>

      {/* Breakdown Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section Breakdown */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
            शाखागत कार्यबोझ विश्लेषण (Departmental Workload)
          </h3>
          <div className="space-y-3">
            {[
              { name: 'प्रशासन शाखा (प्र.अ.)', count: 3, pct: 40 },
              { name: 'लेखा शाखा (लेखा अधिकृत)', count: 2, pct: 30 },
              { name: 'ट्राफिक तथा सवारी व्यवस्थापन शाखा', count: 1, pct: 15 },
              { name: 'नागरिक सहायता कक्ष / अन्य', count: 1, pct: 15 }
            ].map((d) => (
              <div key={d.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-800">{d.name}</span>
                  <span className="text-slate-500">{toNepaliDigits(d.count)} केस ({toNepaliDigits(d.pct)}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-crimson-800 h-2 rounded-full" style={{ width: `${d.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Delay Reason Analysis */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
            काम ढिलाइ हुनुका मुख्य कारणहरू (Delay Cause Distribution)
          </h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg space-y-1">
              <div className="flex justify-between font-bold text-rose-900">
                <span>१. सम्बन्धित वडाको सर्जमिन मुचुल्का अपुग</span>
                <span>५०%</span>
              </div>
              <p className="text-rose-700 text-[11px]">
                नाता प्रमाणित तथा सम्बन्धित सिफारिसहरूमा आवश्यक स्थानीय वडा सर्जमिन मुचुल्का संलग्न नहुनु।
              </p>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-1">
              <div className="flex justify-between font-bold text-amber-900">
                <span>२. प्रमाण कागजात प्रमाणीकरण विचाराधीन</span>
                <span>५०%</span>
              </div>
              <p className="text-amber-700 text-[11px]">
                नागरिकता हराएको प्रतिलिपि सिफारिसका लागि अभिलेख प्रमाणीकरण प्रक्रियामा रहेको।
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
