import React, { useState, useEffect } from 'react';
import { Users, Shield, Phone, Mail, RefreshCw, CheckCircle } from 'lucide-react';
import { Officer } from '../lib/types';
import { fetchOfficers } from '../lib/api';

export const Officers: React.FC = () => {
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchOfficers();
    setOfficers(data);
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
            <Users className="w-5 h-5 text-crimson-800" />
            <span>प्रहरी अधिकृत तथा कर्मचारी रोष्टर (Officer Directory)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            प्रहरी कार्यालयमा नागरिक सेवा तथा उजुरी छानबिनमा खटिएका अधिकृतहरूको विवरण
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
            अधिकृत रोष्टर लोड हुँदैछ...
          </div>
        ) : (
          officers.map((o) => (
            <div
              key={o.id || o.username}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-start gap-4 hover:border-slate-300 transition"
            >
              <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <Shield className="w-6 h-6 text-crimson-800" />
              </div>

              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    {o.full_name_ne}
                  </h3>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {o.badge_number}
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  {o.full_name_en} — <span className="font-semibold text-slate-700">{o.rank_designation}</span>
                </p>

                <div className="pt-2 text-xs text-slate-600 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 text-[11px]">विभाग/शाखा:</span>
                    <span className="font-semibold text-slate-800">{o.department_name}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1">
                    <span className="flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3 text-slate-400" />
                      {o.phone_number}
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3 text-slate-400" />
                      {o.email}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
