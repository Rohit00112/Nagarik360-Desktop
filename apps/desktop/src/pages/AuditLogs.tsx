import React, { useState, useEffect } from 'react';
import { ShieldAlert, Search, RefreshCw, Key, Monitor, Clock } from 'lucide-react';
import { AuditLog } from '../lib/types';
import { fetchAuditLogs } from '../lib/api';

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchAuditLogs();
    setLogs(data);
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
            <ShieldAlert className="w-5 h-5 text-crimson-800" />
            <span>सुरक्षित अडिट लग (Cryptographic Audit Trail)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            प्रणालीमा भएका सम्पूर्ण दर्ता, सम्पादन, प्रस्थान र लगइन क्रियाकलापहरूको अपरिवर्तनीय डिजिटल अभिलेख
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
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
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
                    अडिट लग लोड हुँदैछ...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    कुनै अडिट लग भेटिएन।
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition">
                    <td className="py-2 px-3 font-mono text-slate-500 text-[11px]">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {log.username}
                    </td>
                    <td className="py-2 px-3">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        {log.user_role}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-crimson-900">
                      {log.action}
                    </td>
                    <td className="py-2 px-3 text-slate-600">
                      {log.entity_type} #{log.entity_id}
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600 truncate max-w-xs">
                      {log.details ? JSON.stringify(log.details) : '-'}
                    </td>
                    <td className="py-2 px-3 text-slate-500 text-[11px]">
                      {log.workstation_name} ({log.ip_address})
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
