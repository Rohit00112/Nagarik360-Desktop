import React, { useState, useEffect } from 'react';
import { 
  UserPlus, 
  Sparkles, 
  CheckCircle, 
  ArrowRight, 
  Save, 
  Printer, 
  Clock, 
  Calendar, 
  Building2, 
  AlertCircle,
  FileCheck
} from 'lucide-react';
import { getCurrentDateBsFormatted, getCurrentTime, toNepaliDigits } from '../lib/nepaliDate';
import { createVisitor, fetchAISuggestions } from '../lib/api';
import { AISuggestionResponse } from '../lib/types';
import { NavTab } from '../components/layout/Sidebar';

interface VisitorRegistrationProps {
  onNavigate: (tab: NavTab) => void;
}

export const VisitorRegistration: React.FC<VisitorRegistrationProps> = ({ onNavigate }) => {
  const [formData, setFormData] = useState({
    arrival_date_bs: getCurrentDateBsFormatted(),
    arrival_time: getCurrentTime(),
    visitor_name: '',
    address: '',
    mobile_number: '',
    vehicle_used: '-',
    work_description: '',
    concerned_department: 'प्रशासन शाखा (प्र.अ.)',
    concerned_officer: 'प्रशासन अधिकृत',
    work_status: 'काम भएको',
    delay_reason: '-',
    follow_up_date_bs: '-',
    follow_up_progress: '-',
    remarks: 'कै.'
  });

  const [aiSuggestions, setAiSuggestions] = useState<AISuggestionResponse | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Live AI semantic recommendation debounced as user types work description
  useEffect(() => {
    if (!formData.work_description || formData.work_description.trim().length < 4) {
      setAiSuggestions(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsAiLoading(true);
      const res = await fetchAISuggestions(formData.work_description);
      setAiSuggestions(res);
      setIsAiLoading(false);
    }, 400);

    return () => clearTimeout(timer);
  }, [formData.work_description]);

  const handleApplyAISuggestion = () => {
    if (aiSuggestions) {
      setFormData(prev => ({
        ...prev,
        concerned_department: aiSuggestions.recommendedDepartment,
        concerned_officer: aiSuggestions.recommendedOfficer || '-'
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.visitor_name.trim() || !formData.mobile_number.trim() || !formData.work_description.trim()) {
      alert("कृपया सेवाग्राहीको नाम, मोबाइल नम्बर र काम (व्यहोरा) अनिवार्य रूपमा भर्नुहोस्।");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createVisitor(formData);
      setSuccessMessage(res.message || "सेवाग्राही सफलतापूर्वक दर्ता भयो।");
      setTimeout(() => {
        onNavigate('visitors');
      }, 1500);
    } catch (err: any) {
      alert(`त्रुटि: ${err.message || 'दर्ता हुन सकेन'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Title */}
      <div className="pb-2 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-crimson-800" />
            <span>नयाँ सेवाग्राही दर्ता (New Visitor Ledger Entry)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            प्रहरी कार्यालयको सक्कल १४ स्तम्भीय ढाँचा अनुसार नागरिक अभिलेख दर्ता फारम
          </p>
        </div>

        <button
          onClick={() => onNavigate('visitors')}
          className="text-xs font-semibold text-crimson-800 hover:text-crimson-900"
        >
          दर्ता पुस्तिका हेर्नुहोस् &rarr;
        </button>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 animate-in fade-in">
          <CheckCircle className="w-5 h-5 text-emerald-600" />
          <span className="text-xs font-semibold">{successMessage}</span>
        </div>
      )}

      {/* Main Grid: Form on Left (7 cols), AI Assistant on Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 14-Column Form (7 cols) */}
        <div className="lg:col-span-7 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Meta Row: Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-slate-50 rounded-lg border border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-crimson-800" />
                  <span>२. आएको मिति (BS)</span>
                </label>
                <input
                  type="text"
                  value={formData.arrival_date_bs}
                  onChange={(e) => setFormData({ ...formData, arrival_date_bs: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white outline-none focus:ring-1 focus:ring-crimson-800"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-crimson-800" />
                  <span>आएको समय</span>
                </label>
                <input
                  type="text"
                  value={formData.arrival_time}
                  onChange={(e) => setFormData({ ...formData, arrival_time: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white outline-none focus:ring-1 focus:ring-crimson-800"
                  required
                />
              </div>
            </div>

            {/* Citizen Details */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ४. सेवाग्राहीको नाम/थर (Citizen Full Name) *
                </label>
                <input
                  type="text"
                  value={formData.visitor_name}
                  onChange={(e) => setFormData({ ...formData, visitor_name: e.target.value })}
                  placeholder="उदा: सुजन राई"
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ५. ठेगाना (Address) *
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="उदा: खोटाङ (हाल: काठमाडौँ)"
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    ६. मोबाइल नं. (Mobile No.) *
                  </label>
                  <input
                    type="text"
                    value={formData.mobile_number}
                    onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                    placeholder="उदा: ९८४६४४२१२०"
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ७. सवारी साधन (Vehicle Used)
                </label>
                <input
                  type="text"
                  value={formData.vehicle_used}
                  onChange={(e) => setFormData({ ...formData, vehicle_used: e.target.value })}
                  placeholder="उदा: पैदल, बा २ ज ४५६७ वा -"
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                />
              </div>
            </div>

            {/* Purpose / Work Description - Triggers Live AI */}
            <div className="pt-2 border-t border-slate-200">
              <label className="block text-xs font-semibold text-slate-900 mb-1 flex items-center justify-between">
                <span>८. काम (उद्देश्य/व्यहोरा) - Work Description *</span>
                <span className="text-[10px] font-normal text-indigo-600 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  ए.आई. ले स्वतः सिफारिस गर्दछ
                </span>
              </label>
              <textarea
                rows={3}
                value={formData.work_description}
                onChange={(e) => setFormData({ ...formData, work_description: e.target.value })}
                placeholder="सेवाग्राहीको काम वा उजुरीको विस्तृत व्यहोरा लेख्नुहोस् (उदा: नाता प्रमाणित सिफारिस, लेनदेन सम्बन्धी छलफल, दुर्घटना सोधपुछ)..."
                className="w-full text-xs border border-indigo-200 focus:border-indigo-500 rounded-lg p-2.5 outline-none focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>

            {/* Branch and Officer */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ९. सम्बन्धित शाखा (Department) *
                </label>
                <input
                  type="text"
                  value={formData.concerned_department}
                  onChange={(e) => setFormData({ ...formData, concerned_department: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  सम्बन्धित अधिकारी (Officer)
                </label>
                <input
                  type="text"
                  value={formData.concerned_officer}
                  onChange={(e) => setFormData({ ...formData, concerned_officer: e.target.value })}
                  placeholder="उदा: प्रशासन अधिकृत / प्र.ना.उ."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                />
              </div>
            </div>

            {/* Status & Remarks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १०. काम भए/नभएको (Status)
                </label>
                <select
                  value={formData.work_status}
                  onChange={(e) => setFormData({ ...formData, work_status: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800 bg-white"
                >
                  <option value="काम भएको">काम भएको (Completed)</option>
                  <option value="काम नभएको">काम नभएको (Not Completed)</option>
                  <option value="प्रक्रियामा">प्रक्रियामा (In Progress)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  १४. कै. (Remarks)
                </label>
                <input
                  type="text"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 outline-none focus:ring-1 focus:ring-crimson-800"
                />
              </div>
            </div>

            {formData.work_status === 'काम नभएको' && (
              <div className="p-3 bg-rose-50 rounded-lg border border-rose-200 space-y-2">
                <div>
                  <label className="block text-xs font-semibold text-rose-800 mb-1">
                    ११. काम नहुनको कारण (Delay Reason)
                  </label>
                  <input
                    type="text"
                    value={formData.delay_reason}
                    onChange={(e) => setFormData({ ...formData, delay_reason: e.target.value })}
                    placeholder="उदा: कागजात अपुग भएको (सर्जमिन मुचुल्का बाँकी)"
                    className="w-full text-xs border border-rose-300 rounded-lg p-2 outline-none bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-rose-800 mb-1">
                    १२. पुनः आउने मिति (Next Visit Date)
                  </label>
                  <input
                    type="text"
                    value={formData.follow_up_date_bs}
                    onChange={(e) => setFormData({ ...formData, follow_up_date_bs: e.target.value })}
                    placeholder="२०८१।०६।०२"
                    className="w-full text-xs border border-rose-300 rounded-lg p-2 outline-none bg-white"
                  />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => onNavigate('visitors')}
                className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
              >
                रद्द गर्नुहोस्
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2 bg-crimson-800 hover:bg-crimson-900 disabled:bg-slate-400 text-white rounded-lg text-xs font-bold shadow transition flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>{submitting ? 'दर्ता हुँदैछ...' : 'दर्ता सुरक्षित गर्नुहोस्'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live AI Precedents & Recommendation (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 text-white p-5 rounded-xl shadow-md border border-indigo-800">
            <div className="flex items-center justify-between pb-3 border-b border-indigo-800/80">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                  AI Precedent & Department Intelligence
                </h3>
              </div>
              {isAiLoading && (
                <span className="text-[10px] text-indigo-300 animate-pulse font-mono">
                  विश्लेषण गर्दैछ...
                </span>
              )}
            </div>

            {aiSuggestions ? (
              <div className="mt-4 space-y-4">
                {/* Recommendation Card */}
                <div className="bg-white/10 backdrop-blur-xs p-3.5 rounded-lg border border-white/15 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-indigo-300 font-medium">सिफारिस गरिएको शाखा:</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {aiSuggestions.topConfidence} Confidence
                    </span>
                  </div>

                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-300 shrink-0" />
                    <span>{aiSuggestions.recommendedDepartment}</span>
                  </div>

                  {aiSuggestions.recommendedOfficer && (
                    <div className="text-xs text-indigo-200">
                      जिम्मेवार अधिकृत: <span className="font-semibold text-white">{aiSuggestions.recommendedOfficer}</span>
                    </div>
                  )}

                  <p className="text-[11px] text-indigo-200/80 italic">
                    "{aiSuggestions.summaryReason}"
                  </p>

                  <button
                    type="button"
                    onClick={handleApplyAISuggestion}
                    className="w-full mt-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold py-1.5 px-3 rounded shadow transition flex items-center justify-center gap-1.5"
                  >
                    <span>एक-क्लिकमा फारममा भर्नुहोस्</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Similar Historical Cases */}
                <div>
                  <h4 className="text-[11px] font-bold uppercase text-indigo-300 tracking-wider mb-2">
                    समान ऐतिहासिक नजिरहरू (Similar Ledger Cases)
                  </h4>

                  <div className="space-y-2">
                    {aiSuggestions.matches.map((m) => (
                      <div 
                        key={m.id || m.sn}
                        className="bg-white/5 hover:bg-white/10 p-3 rounded-lg border border-white/10 transition text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">
                            क्र.सं. {toNepaliDigits(m.sn)} ({m.visitor_name})
                          </span>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-500/30 text-indigo-200">
                            {m.similarity_percentage}% समानता
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-300 line-clamp-2">
                          {m.work_description}
                        </p>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/5">
                          <span>शाखा: {m.concerned_department}</span>
                          <span className="text-emerald-400 font-semibold">{m.work_status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-indigo-300/70 text-xs space-y-2">
                <Sparkles className="w-8 h-8 text-indigo-400/40 mx-auto" />
                <p>
                  बायाँ फारममा सेवाग्राहीको काम (उद्देश्य/व्यहोरा) प्रविष्ट गर्नासाथ ए.आई. ले स्वचालित रूपमा पूर्व दर्ता किताबका समान घटनाहरू र उपयुक्त शाखा सिफारिस गर्नेछ।
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
