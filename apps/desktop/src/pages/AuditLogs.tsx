import React, { useState, useEffect } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import { AuditLog } from '../lib/types';
import { fetchAuditLogs } from '../lib/api';

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    setLoading(true);
    const data = await fetchAuditLogs();
    setLogs(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredLogs = logs.filter(l => {
    if (!searchQuery) return true;
    return (
      l.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.entity_type.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
            सुरक्षित अडिट लग (Cryptographic Audit Trail)
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            प्रणालीमा भएका सम्पूर्ण दर्ता, सम्पादन, प्रस्थान र लगइन क्रियाकलापहरूको अपरिवर्तनीय डिजिटल अभिलेख
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="प्रयोगकर्ता वा कार्य खोज्नुहोस्..."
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

      {/* Table */}
      <div className="bg-white rounded-lg border border-zinc-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-zinc-50 text-zinc-600 font-medium border-b border-zinc-200">
              <tr>
                <th className="py-2.5 px-3 w-40">समय (Timestamp)</th>
                <th className="py-2.5 px-3 w-32">प्रयोगकर्ता (User)</th>
                <th className="py-2.5 px-3 w-28">भूमिका (Role)</th>
                <th className="py-2.5 px-3 w-36">कार्य (Action)</th>
                <th className="py-2.5 px-3 w-32">वस्तु (Entity)</th>
                <th className="py-2.5 px-3">विवरण (Details)</th>
                <th className="py-2.5 px-3 w-36">वर्कस्टेशन (Host)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-zinc-500" />
                    अडिट लग लोड हुँदैछ...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    कुनै अडिट लग भेटिएन।
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50 transition">
                    <td className="py-2 px-3 font-mono text-zinc-500 text-[11px]">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-medium text-zinc-900">
                      {log.username}
                    </td>
                    <td className="py-2 px-3">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 border border-zinc-200 font-medium">
                        {log.user_role}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-xs font-semibold text-zinc-900">
                      {log.action}
                    </td>
                    <td className="py-2 px-3 text-zinc-600">
                      {log.entity_type} #{log.entity_id}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-zinc-600 truncate max-w-xs">
                      {typeof log.details === 'object' ? JSON.stringify(log.details) : log.details || '-'}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-zinc-500">
                      {log.ip_address || log.workstation_name || 'local-client'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
