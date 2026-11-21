import React, { useState, useEffect } from 'react';
import { Building2, Search, CheckCircle, RefreshCw } from 'lucide-react';
import { Department } from '../lib/types';
import { fetchDepartments } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';

export const Departments: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    setLoading(true);
    const data = await fetchDepartments();
    setDepartments(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = departments.filter(d => {
    if (!searchQuery) return true;
    return (
      d.name_ne.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.name_en.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.code.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title & Toolbar */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            प्रहरी विभाग तथा शाखाहरू (Police Department Branches)
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            सेवाग्राहीका काम तथा उजुरी बाँडफाँड गरिने प्रहरी कार्यालयका आधिकारिक शाखाहरू
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="शाखा खोज्नुहोस्..."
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

      {/* Grid of Departments */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-zinc-400 text-xs">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
            शाखाहरू लोड हुँदैछन्...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-lg border border-zinc-200">
            <p className="text-xs text-zinc-400">कुनै शाखा भेटिएन।</p>
          </div>
        ) : (
          filtered.map((d) => (
            <div
              key={d.id || d.code}
              className="bg-white p-5 rounded-lg border border-zinc-200 space-y-3 hover:border-zinc-300 transition flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200">
                    {d.code}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                    <CheckCircle className="w-3 h-3" />
                    सक्रिय
                  </span>
                </div>

                <h2 className="text-xs font-semibold text-zinc-900">
                  {d.name_ne}
                </h2>
                <p className="text-[11px] text-zinc-400">
                  {d.name_en}
                </p>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {d.description_ne || 'प्रशासनिक तथा कार्यसञ्चालन जिम्मेवारी।'}
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-100 space-y-1.5 text-xs text-zinc-600">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 text-[11px]">शाखा प्रमुख:</span>
                  <span className="font-medium text-zinc-900">{d.head_name || 'तोकिएको छैन'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 text-[11px]">अधिकृत जनशक्ति:</span>
                  <span className="font-medium text-zinc-900">{toNepaliDigits(d.officer_count || 4)} जना</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
