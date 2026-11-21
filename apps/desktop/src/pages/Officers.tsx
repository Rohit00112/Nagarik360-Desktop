import React, { useState, useEffect } from 'react';
import { Search, Phone, Mail, RefreshCw } from 'lucide-react';
import { Officer } from '../lib/types';
import { fetchOfficers } from '../lib/api';

export const Officers: React.FC = () => {
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    setLoading(true);
    const data = await fetchOfficers();
    setOfficers(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = officers.filter(o => {
    if (!searchQuery) return true;
    return (
      o.full_name_ne.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.full_name_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.badge_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.department_name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title & Toolbar */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            प्रहरी अधिकृत तथा कर्मचारी रोष्टर (Officer Directory)
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            प्रहरी कार्यालयमा नागरिक सेवा तथा उजुरी छानबिनमा खटिएका अधिकृतहरूको विवरण
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="नाम वा ब्याच नं खोज्नुहोस्..."
              className="w-full text-xs pl-8 pr-3 py-1.5 bg-white border border-zinc-200 rounded outline-none focus:border-zinc-400 text-zinc-900"
            />
          </div>
          <button
            onClick={loadData}
            className="p-1.5 text-zinc-600 hover:text-zinc-900 bg-white border border-zinc-200 rounded transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Grid of Officers */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-400 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
            अधिकृत रोष्टर लोड हुँदैछ...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <p className="text-xs text-zinc-400">कुनै अधिकृत भेटिएन।</p>
          </div>
        ) : (
          filtered.map((o) => (
            <div
              key={o.id || o.username}
              className="bg-white p-4 rounded-lg border border-zinc-200 flex items-start gap-3.5 hover:border-zinc-300 transition"
            >
              <div className="w-10 h-10 rounded bg-zinc-100 border border-zinc-200 flex items-center justify-center font-semibold text-xs text-zinc-700 shrink-0">
                {o.full_name_ne.slice(0, 2)}
              </div>

              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-zinc-900">
                    {o.full_name_ne}
                  </h2>
                  <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">
                    {o.badge_number}
                  </span>
                </div>

                <p className="text-xs text-zinc-500">
                  {o.full_name_en} — <span className="font-medium text-zinc-700">{o.rank_designation}</span>
                </p>

                <div className="pt-2 text-xs text-zinc-600 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 text-[11px]">विभाग/शाखा:</span>
                    <span className="font-medium text-zinc-900">{o.department_name}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-zinc-500 pt-1">
                    <span className="flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3 text-zinc-400" />
                      {o.phone_number}
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3 text-zinc-400" />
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
