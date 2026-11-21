import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  Search, 
  Filter, 
  Download, 
  Printer, 
  RefreshCw, 
  Clock, 
  Edit, 
  CheckCircle, 
  X,
  FileCheck
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';

export const Visitors: React.FC = () => {
  const [visitors, setVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingVisitor, setEditingVisitor] = useState<VisitorEntry | null>(null);
  const [editFormData, setEditFormData] = useState({
    work_status: 'काम भएको',
    delay_reason: '',
    follow_up_date_bs: '',
    follow_up_progress: '',
    remarks: ''
  });

  const loadVisitors = async () => {
    setLoading(true);
    const data = await fetchVisitors(search, statusFilter);
    setVisitors(data.records);
    setLoading(false);
  };

  useEffect(() => {
    loadVisitors();
  }, [search, statusFilter]);

  const handleCheckout = async (v: VisitorEntry) => {
    if (confirm(`सेवाग्राही "${v.visitor_name}" को प्रस्थान समय प्रमाणित गर्ने हो?`)) {
      await updateVisitor(v.id || String(v.sn), { checkout: true });
      loadVisitors();
    }
  };

  const handleOpenEdit = (v: VisitorEntry) => {
    setEditingVisitor(v);
    setEditFormData({
      work_status: v.work_status,
      delay_reason: v.delay_reason && v.delay_reason !== '-' ? v.delay_reason : '',
      follow_up_date_bs: v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '',
      follow_up_progress: v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '',
      remarks: v.remarks && v.remarks !== '-' ? v.remarks : ''
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVisitor) return;

    await updateVisitor(editingVisitor.id || String(editingVisitor.sn), {
      work_status: editFormData.work_status,
      delay_reason: editFormData.delay_reason || '-',
      follow_up_date_bs: editFormData.follow_up_date_bs || '-',
      follow_up_progress: editFormData.follow_up_progress || '-',
      remarks: editFormData.remarks || '-'
    });

    setEditingVisitor(null);
    loadVisitors();
  };

  const handleExportCSV = () => {
    const headers = [
      "क्र.सं.", "आएको मिति", "आएको समय", "गएको समय", "सेवाग्राहीको नाम/थर", 
      "ठेगाना", "मोबाइल नं.", "सवारी साधन", "काम (उद्देश्य/व्यहोरा)", 
      "सम्बन्धित शाखा", "सम्बन्धित अधिकारी", "काम भए/नभएको", 
      "काम नहुनको कारण", "पुनः आउने मिति", "FOLLOW UP प्रगति", "कै."
    ];

    const rows = visitors.map(v => [
      v.sn,
      v.arrival_date_bs,
      v.arrival_time,
      v.departure_time || "-",
      `"${v.visitor_name.replace(/"/g, '""')}"`,
      `"${v.address.replace(/"/g, '""')}"`,
      v.mobile_number,
      v.vehicle_used || "-",
      `"${v.work_description.replace(/"/g, '""')}"`,
      `"${v.concerned_department.replace(/"/g, '""')}"`,
      `"${(v.concerned_officer || "-").replace(/"/g, '""')}"`,
      v.work_status,
      `"${(v.delay_reason || "-").replace(/"/g, '""')}"`,
      v.follow_up_date_bs || "-",
      `"${(v.follow_up_progress || "-").replace(/"/g, '""')}"`,
      `"${(v.remarks || "-").replace(/"/g, '""')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `visitor_register_14col_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 max-w-full mx-auto space-y-5">
      {/* Page Title & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              आधिकारिक नागरिक दर्ता पुस्तिका (१४ स्तम्भ डिजिटल लेजर)
            </h1>
            <span className="bg-crimson-800 text-white text-[10px] font-semibold px-2 py-0.5 rounded tracking-wide uppercase">
              14-Column Ledger
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            प्रहरी कार्यालयको सक्कल हस्तलिखित दर्ता किताब अनुसारको पूर्ण १४ स्तम्भीय अभिलेख
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadVisitors}
            title="Refresh"
            className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative w-full max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="नाम, फोन, ठेगाना, काम वा शाखा खोज्नुहोस्..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-crimson-800"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs text-slate-500 font-medium">कार्य स्थिति:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-crimson-800 bg-white"
          >
            <option value="all">सबै (All Status)</option>
            <option value="काम भएको">काम भएको (Completed)</option>
            <option value="काम नभएको">काम नभएको (Pending / Delayed)</option>
            <option value="प्रक्रियामा">प्रक्रियामा (In Progress)</option>
          </select>
        </div>
      </div>

      {/* 14-Column Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-300 select-none">
              <tr className="divide-x divide-slate-200">
                <th className="py-2.5 px-2 text-center w-12">१. क्र.सं.</th>
                <th className="py-2.5 px-2.5 w-28">२. आएको मिति, समय</th>
                <th className="py-2.5 px-2 text-center w-24">३. गएको समय</th>
                <th className="py-2.5 px-2.5 w-40">४. सेवाग्राहीको नाम/थर</th>
                <th className="py-2.5 px-2.5 w-32">५. ठेगाना</th>
                <th className="py-2.5 px-2.5 w-28">६. मोबाइल नं.</th>
                <th className="py-2.5 px-2 text-center w-20">७. सवारी साधन</th>
                <th className="py-2.5 px-3 min-w-[200px]">८. काम (उद्देश्य/व्यहोरा)</th>
                <th className="py-2.5 px-3 w-36">९. सम्बन्धित शाखा / अधिकारी</th>
                <th className="py-2.5 px-2 text-center w-24">१०. काम भए/नभएको</th>
                <th className="py-2.5 px-2.5 min-w-[170px]">११. काम नहुनको कारण</th>
                <th className="py-2.5 px-2 text-center w-24">१२. पुनः आउने मिति</th>
                <th className="py-2.5 px-2.5 min-w-[180px]">१३. FOLLOW UP प्रगति / समाधान</th>
                <th className="py-2.5 px-2 text-center w-14">१४. कै.</th>
                <th className="py-2.5 px-2 text-center w-16">कार्य</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-crimson-800" />
                    दर्ता पुस्तिका लोड हुँदैछ...
                  </td>
                </tr>
              ) : visitors.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-slate-400">
                    कुनै दर्ता रेकर्ड भेटिएन।
                  </td>
                </tr>
              ) : (
                visitors.map((v) => {
                  const isDone = v.work_status === 'काम भएको';
                  const isPending = v.work_status === 'काम नभएको';
                  const isOnPremises = !v.departure_time || v.departure_time === '-';

                  return (
                    <tr key={v.id || v.sn} className="hover:bg-slate-50/80 transition divide-x divide-slate-100">
                      {/* 1. S.N. */}
                      <td className="py-2 px-2 text-center font-bold text-slate-700 bg-slate-50/50">
                        {toNepaliDigits(v.sn)}
                      </td>

                      {/* 2. Arrival Date & Time */}
                      <td className="py-2 px-2.5">
                        <div className="font-semibold text-slate-900">{v.arrival_date_bs}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{v.arrival_time}</div>
                      </td>

                      {/* 3. Departure Time */}
                      <td className="py-2 px-2 text-center">
                        {isOnPremises ? (
                          <button
                            onClick={() => handleCheckout(v)}
                            title="प्रस्थान प्रमाणित गर्नुहोस्"
                            className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 px-2 py-0.5 rounded text-[10px] font-semibold transition"
                          >
                            प्रस्थान
                          </button>
                        ) : (
                          <span className="font-mono text-slate-700 text-[11px]">{v.departure_time}</span>
                        )}
                      </td>

                      {/* 4. Visitor Name */}
                      <td className="py-2 px-2.5 font-bold text-slate-900">
                        {v.visitor_name}
                      </td>

                      {/* 5. Address */}
                      <td className="py-2 px-2.5 text-slate-600">
                        {v.address}
                      </td>

                      {/* 6. Mobile No. */}
                      <td className="py-2 px-2.5 font-mono text-slate-800">
                        {v.mobile_number}
                      </td>

                      {/* 7. Vehicle */}
                      <td className="py-2 px-2 text-center text-slate-500">
                        {v.vehicle_used || '-'}
                      </td>

                      {/* 8. Work Purpose / Details */}
                      <td className="py-2 px-3 text-slate-800 font-medium leading-relaxed">
                        {v.work_description}
                      </td>

                      {/* 9. Concerned Branch / Officer */}
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900">{v.concerned_department}</div>
                        {v.concerned_officer && v.concerned_officer !== '-' && (
                          <div className="text-[10px] text-slate-500">{v.concerned_officer}</div>
                        )}
                      </td>

                      {/* 10. Work Status */}
                      <td className="py-2 px-2 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          isDone 
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                            : isPending 
                            ? 'bg-rose-100 text-rose-800 border border-rose-300' 
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}>
                          {v.work_status}
                        </span>
                      </td>

                      {/* 11. Delay Reason */}
                      <td className="py-2 px-2.5 text-[11px]">
                        {isPending ? (
                          <span className="text-rose-700 font-medium">{v.delay_reason}</span>
                        ) : (
                          <span className="text-slate-400">{v.delay_reason || '-'}</span>
                        )}
                      </td>

                      {/* 12. Next Date */}
                      <td className="py-2 px-2 text-center font-mono text-[11px] text-slate-700">
                        {v.follow_up_date_bs || '-'}
                      </td>

                      {/* 13. Follow-up Progress */}
                      <td className="py-2 px-2.5 text-[11px] text-slate-700">
                        {v.follow_up_progress || '-'}
                      </td>

                      {/* 14. Remarks */}
                      <td className="py-2 px-2 text-center text-slate-500 text-[11px]">
                        {v.remarks || '-'}
                      </td>

                      {/* Action */}
                      <td className="py-2 px-2 text-center">
                        <button
                          onClick={() => handleOpenEdit(v)}
                          title="अद्यावधिक गर्नुहोस्"
                          className="p-1 text-slate-500 hover:text-crimson-800 hover:bg-slate-100 rounded transition"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal for Follow-up & Progress */}
      {editingVisitor && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  दर्ता क्र.सं. {toNepaliDigits(editingVisitor.sn)} अद्यावधिक
                </h3>
                <p className="text-[11px] text-slate-300">
                  {editingVisitor.visitor_name} ({editingVisitor.concerned_department})
                </p>
              </div>
              <button 
                onClick={() => setEditingVisitor(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १०. काम भए/नभएको (Work Status)
                </label>
                <select
                  value={editFormData.work_status}
                  onChange={(e) => setEditFormData({ ...editFormData, work_status: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                >
                  <option value="काम भएको">काम भएको (Completed)</option>
                  <option value="काम नभएको">काम नभएको (Not Completed / Delayed)</option>
                  <option value="प्रक्रियामा">प्रक्रियामा (In Progress)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ११. काम नहुनको कारण (Reason if Delayed/Pending)
                </label>
                <textarea
                  rows={2}
                  value={editFormData.delay_reason}
                  onChange={(e) => setEditFormData({ ...editFormData, delay_reason: e.target.value })}
                  placeholder="कागजात अपुग वा कारण..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १२. पुनः आउने मिति (Next Follow-up Date BS)
                </label>
                <input
                  type="text"
                  value={editFormData.follow_up_date_bs}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_date_bs: e.target.value })}
                  placeholder="२०८१।०६।०२"
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १३. FOLLOW UP प्रगति / समाधान (Follow-up Progress)
                </label>
                <textarea
                  rows={2}
                  value={editFormData.follow_up_progress}
                  onChange={(e) => setEditFormData({ ...editFormData, follow_up_progress: e.target.value })}
                  placeholder="सम्पादित काम, सहमति वा समाधान विवरण..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १४. कै. (Remarks)
                </label>
                <input
                  type="text"
                  value={editFormData.remarks}
                  onChange={(e) => setEditFormData({ ...editFormData, remarks: e.target.value })}
                  placeholder="कैफियत..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-crimson-800 outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingVisitor(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  रद्द गर्नुहोस्
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-crimson-800 hover:bg-crimson-900 text-white text-xs font-semibold shadow-sm"
                >
                  सुरक्षित गर्नुहोस् (Save)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
