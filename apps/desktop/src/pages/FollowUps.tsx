import React, { useState, useEffect } from 'react';
import { 
  ClockAlert, 
  Search, 
  CheckCircle, 
  Calendar, 
  Phone, 
  ArrowRight, 
  RefreshCw,
  FileText,
  AlertCircle
} from 'lucide-react';
import { VisitorEntry } from '../lib/types';
import { fetchVisitors, updateVisitor } from '../lib/api';
import { toNepaliDigits } from '../lib/nepaliDate';

export const FollowUps: React.FC = () => {
  const [delayedVisitors, setDelayedVisitors] = useState<VisitorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedVisitor, setSelectedVisitor] = useState<VisitorEntry | null>(null);
  const [progressText, setProgressText] = useState('');
  const [nextDate, setNextDate] = useState('');
  const [newStatus, setNewStatus] = useState('काम भएको');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const data = await fetchVisitors();
    const pending = data.records.filter(r => r.work_status === 'काम नभएको' || r.work_status === 'प्रक्रियामा');
    setDelayedVisitors(pending);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenResolve = (v: VisitorEntry) => {
    setSelectedVisitor(v);
    setProgressText(v.follow_up_progress && v.follow_up_progress !== '-' ? v.follow_up_progress : '');
    setNextDate(v.follow_up_date_bs && v.follow_up_date_bs !== '-' ? v.follow_up_date_bs : '');
    setNewStatus('काम भएको');
  };

  const handleSaveResolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisitor) return;

    setSubmitting(true);
    await updateVisitor(selectedVisitor.id || String(selectedVisitor.sn), {
      work_status: newStatus,
      follow_up_progress: progressText || 'फलो-अप कार्य सम्पन्न भई काम भएको',
      follow_up_date_bs: nextDate || '-',
      remarks: 'फलो-अप कक्षबाट अद्यावधिक'
    });

    setSubmitting(false);
    setSelectedVisitor(null);
    loadData();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title */}
      <div className="pb-2 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ClockAlert className="w-5 h-5 text-amber-600" />
            <span>बाँकी तथा फलो-अप व्यवस्थापन (Pending Delays & Follow-ups)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            काम नभएका, रोकिएका वा प्रक्रियामा रहेका सेवाग्राहीका केसहरूको नियमित अनुगमन तथा प्रगति अभिलेख
          </p>
        </div>

        <button
          onClick={loadData}
          className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Grid of Delayed Cases */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-600" />
            बाँकी केसहरू खोजिँदैछ...
          </div>
        ) : delayedVisitors.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-white rounded-xl border border-slate-200">
            <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-700">हाल कुनै पनि बाँकी वा रोकिएका केस छैनन्</h3>
            <p className="text-xs text-slate-400 mt-0.5">सबै दर्ता भएका सेवाग्राहीको काम सम्पन्न भएको छ।</p>
          </div>
        ) : (
          delayedVisitors.map((v) => (
            <div 
              key={v.id || v.sn}
              className="bg-white rounded-xl border border-amber-200 shadow-sm p-4 space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-amber-100 text-amber-900 font-bold text-xs flex items-center justify-center">
                      {toNepaliDigits(v.sn)}
                    </span>
                    <span className="font-bold text-xs text-slate-900">{v.visitor_name}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    v.work_status === 'काम नभएको' 
                      ? 'bg-rose-100 text-rose-800' 
                      : 'bg-amber-100 text-amber-800'
                  }`}>
                    {v.work_status}
                  </span>
                </div>

                <div className="mt-2 space-y-1.5 text-xs">
                  <p className="text-slate-700 font-medium">
                    {v.work_description}
                  </p>
                  <p className="text-slate-500 text-[11px]">
                    सम्बन्धित शाखा: <span className="font-semibold text-slate-700">{v.concerned_department}</span>
                  </p>
                  <div className="p-2.5 bg-rose-50/70 border border-rose-200 rounded-lg text-rose-800 text-[11px]">
                    <span className="font-bold">काम नहुनको कारण: </span>
                    <span>{v.delay_reason && v.delay_reason !== '-' ? v.delay_reason : 'कागजात अपुग'}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    <span className="font-mono">{v.mobile_number}</span>
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-amber-700">
                    <Calendar className="w-3 h-3 text-amber-500" />
                    <span>पुनः: {v.follow_up_date_bs || '-'}</span>
                  </span>
                </div>

                <button
                  onClick={() => handleOpenResolve(v)}
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs py-1.5 px-3 rounded-lg shadow-sm transition flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>फलो-अप प्रगति प्रविष्ट गर्नुहोस्</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Resolution Modal */}
      {selectedVisitor && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="px-5 py-3.5 bg-amber-800 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  फलो-अप कार्यसम्पादन (क्र.सं. {toNepaliDigits(selectedVisitor.sn)})
                </h3>
                <p className="text-[11px] text-amber-100">
                  {selectedVisitor.visitor_name} ({selectedVisitor.mobile_number})
                </p>
              </div>
              <button 
                onClick={() => setSelectedVisitor(null)}
                className="text-amber-200 hover:text-white"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveResolution} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  कार्य सम्पादन स्थिति परिवर्तन गर्नुहोस्
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-amber-600 outline-none"
                >
                  <option value="काम भएको">काम भएको (Completed / Resolved)</option>
                  <option value="प्रक्रियामा">प्रक्रियामा (In Progress)</option>
                  <option value="काम नभएको">काम नभएको (Still Delayed)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १३. FOLLOW UP प्रगति / समाधान विवरण *
                </label>
                <textarea
                  rows={3}
                  value={progressText}
                  onChange={(e) => setProgressText(e.target.value)}
                  placeholder="कागजात प्राप्त भई सिफारिस जारी गरिएको वा छलफल सम्पन्न भएको..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-amber-600 outline-none"
                  required
                />
              </div>

              {newStatus !== 'काम भएको' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    १२. आगामी पुनः आउने मिति (Next BS Date)
                  </label>
                  <input
                    type="text"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    placeholder="२०८१।०६।०५"
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-1 focus:ring-amber-600 outline-none"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedVisitor(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600"
                >
                  रद्द गर्नुहोस्
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold shadow-sm"
                >
                  {submitting ? 'सुरक्षित गर्दै...' : 'प्रगति सुरक्षित गर्नुहोस्'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
