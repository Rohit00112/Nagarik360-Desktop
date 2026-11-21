import React, { useState, useEffect } from 'react';
import { Building2, Users, Shield, CheckCircle, RefreshCw } from 'lucide-react';
import { Department } from '../lib/types';
import { fetchDepartments } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';

export const Departments: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchDepartments();
    setDepartments(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="pb-2 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Building2 className="w-5 h-5 text-crimson-800" />
            <span>प्रहरी विभाग तथा शाखाहरू (Police Department Branches)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            सेवाग्राहीका काम तथा उजुरी बाँडफाँड गरिने प्रहरी कार्यालयका आधिकारिक शाखाहरू
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
            शाखाहरू लोड हुँदैछ...
          </div>
        ) : (
          departments.map((d) => (
            <div
              key={d.id || d.code}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 hover:border-crimson-800/40 transition flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {d.code}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                    <CheckCircle className="w-3.5 h-3.5" />
                    सक्रिय (Active)
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900">
                  {d.name_ne}
                </h3>
                <p className="text-[11px] text-slate-400 font-sans">
                  {d.name_en}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {d.description_ne || 'प्रशासनिक तथा कार्यसञ्चालन जिम्मेवारी।'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[11px]">शाखा प्रमुख:</span>
                  <span className="font-semibold text-slate-800">{d.head_name || 'तोकिएको छैन'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[11px]">अधिकृत जनशक्ति:</span>
                  <span className="font-semibold text-slate-800">{toNepaliDigits(d.officer_count || 4)} जना</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
