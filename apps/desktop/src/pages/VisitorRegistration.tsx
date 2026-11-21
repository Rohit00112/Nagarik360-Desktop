import React, { useState, useEffect } from 'react';
import { 
  UserPlus, 
  CheckCircle, 
  ArrowRight, 
  Save, 
  Calendar, 
  Clock, 
  Building2, 
  Sparkles,
  Check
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
    concerned_department: 'प्रशासन शाखा',
    concerned_officer: 'प्रशासन अधिकृत',
    work_status: 'काम भएको',
    delay_reason: '-',
    follow_up_date_bs: '-',
    follow_up_progress: '-',
    remarks: '-'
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
    }, 350);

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
      alert("कृपया सेवाग्राहीको नाम, मोबाइल नम्बर र कामको विवरण अनिवार्य रूपमा भर्नुहोस्।");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createVisitor(formData);
      setSuccessMessage(res.message || "सेवाग्राही दर्ता सफलतापूर्वक सम्पन्न भयो।");
      setTimeout(() => {
        onNavigate('visitors');
      }, 1200);
    } catch (err: any) {
      alert(`त्रुटि: ${err.message || 'दर्ता हुन सकेन'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Page Title */}
      <div className="pb-3 border-b border-zinc-200 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-zinc-700" />
            <span>नयाँ सेवाग्राही दर्ता (New Visitor Entry)</span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            प्रहरी कार्यालयको १४ स्तम्भीय ढाँचा अनुसार नागरिक अभिलेख दर्ता फारम
          </p>
        </div>

        <button
          onClick={() => onNavigate('visitors')}
          className="text-xs font-medium text-zinc-600 hover:text-zinc-900 transition"
        >
          दर्ता पुस्तिका हेर्नुहोस् &rarr;
        </button>
      </div>

      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-lg flex items-center gap-2 text-xs font-medium animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Main Form & Recommendation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Form (7 cols) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-lg border border-zinc-200 shadow-2xs">
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Meta Row: Date & Time */}
            <div className="grid grid-cols-2 gap-3 p-3 bg-zinc-50 rounded-md border border-zinc-200">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                  २. आएको मिति (BS)
                </label>
                <input
                  type="text"
                  value={formData.arrival_date_bs}
                  onChange={(e) => setFormData({ ...formData, arrival_date_bs: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-1.5 bg-white outline-none focus:border-zinc-800"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                  आएको समय
                </label>
                <input
                  type="text"
                  value={formData.arrival_time}
                  onChange={(e) => setFormData({ ...formData, arrival_time: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-1.5 bg-white outline-none focus:border-zinc-800"
                  required
                />
              </div>
            </div>

            {/* Citizen Info */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  ४. सेवाग्राहीको नाम/थर (Full Name) *
                </label>
                <input
                  type="text"
                  value={formData.visitor_name}
                  onChange={(e) => setFormData({ ...formData, visitor_name: e.target.value })}
                  placeholder="उदा: सुजन राई"
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                    ५. ठेगाना (Address) *
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="उदा: खोटाङ (हाल: काठमाडौँ)"
                    className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                    ६. मोबाइल नं. (Mobile No.) *
                  </label>
                  <input
                    type="text"
                    value={formData.mobile_number}
                    onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                    placeholder="उदा: ९८४६४४२१२०"
                    className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  ७. सवारी साधन (Vehicle)
                </label>
                <input
                  type="text"
                  value={formData.vehicle_used}
                  onChange={(e) => setFormData({ ...formData, vehicle_used: e.target.value })}
                  placeholder="उदा: पैदल, बा २ ज ४५६७ वा -"
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                />
              </div>
            </div>

            {/* Purpose / Statement */}
            <div className="pt-2 border-t border-zinc-100">
              <label className="block text-[11px] font-semibold text-zinc-800 mb-1">
                ८. काम (उद्देश्य/व्यहोरा) - Statement of Purpose *
              </label>
              <textarea
                rows={3}
                value={formData.work_description}
                onChange={(e) => setFormData({ ...formData, work_description: e.target.value })}
                placeholder="सेवाग्राहीको काम वा उजुरीको विवरण प्रविष्ट गर्नुहोस् (उदा: नाता प्रमाणित सिफारिस, लेनदेन सम्बन्धी छलफल)..."
                className="w-full text-xs border border-zinc-200 rounded p-2.5 outline-none focus:border-zinc-800 leading-relaxed"
                required
              />
            </div>

            {/* Department and Officer */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  ९. सम्बन्धित शाखा (Section) *
                </label>
                <input
                  type="text"
                  value={formData.concerned_department}
                  onChange={(e) => setFormData({ ...formData, concerned_department: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  सम्बन्धित अधिकारी (Officer)
                </label>
                <input
                  type="text"
                  value={formData.concerned_officer}
                  onChange={(e) => setFormData({ ...formData, concerned_officer: e.target.value })}
                  placeholder="उदा: प्रशासन अधिकृत"
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                />
              </div>
            </div>

            {/* Status & Remarks */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  १०. काम भए/नभएको (Status)
                </label>
                <select
                  value={formData.work_status}
                  onChange={(e) => setFormData({ ...formData, work_status: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800 bg-white"
                >
                  <option value="काम भएको">काम भएको (Completed)</option>
                  <option value="काम नभएको">काम नभएको (Not Completed)</option>
                  <option value="प्रक्रियामा">प्रक्रियामा (In Progress)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  १४. कै. (Remarks)
                </label>
                <input
                  type="text"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                />
              </div>
            </div>

            {formData.work_status === 'काम नभएको' && (
              <div className="p-3 bg-rose-50/60 rounded-md border border-rose-200 space-y-2">
                <div>
                  <label className="block text-[11px] font-medium text-rose-800 mb-1">
                    ११. काम नहुनको कारण (Delay Reason)
                  </label>
                  <input
                    type="text"
                    value={formData.delay_reason}
                    onChange={(e) => setFormData({ ...formData, delay_reason: e.target.value })}
                    placeholder="कागजात अपुग वा कारण..."
                    className="w-full text-xs border border-rose-200 rounded p-1.5 outline-none bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-rose-800 mb-1">
                    १२. पुनः आउने मिति (Next Visit Date)
                  </label>
                  <input
                    type="text"
                    value={formData.follow_up_date_bs}
                    onChange={(e) => setFormData({ ...formData, follow_up_date_bs: e.target.value })}
                    placeholder="२०८१।०६।०२"
                    className="w-full text-xs border border-rose-200 rounded p-1.5 outline-none bg-white font-mono"
                  />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="pt-3 flex items-center justify-end gap-2 border-t border-zinc-100">
              <button
                type="button"
                onClick={() => onNavigate('visitors')}
                className="px-3.5 py-1.5 border border-zinc-200 rounded-md text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition"
              >
                रद्द गर्नुहोस्
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-400 text-white rounded-md text-xs font-medium shadow-xs transition flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{submitting ? 'दर्ता हुँदैछ...' : 'दर्ता सुरक्षित गर्नुहोस्'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Recommendation Panel (5 cols) - Minimal & Clean */}
        <div className="lg:col-span-5 bg-white p-5 rounded-lg border border-zinc-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-zinc-100">
            <span className="text-xs font-semibold text-zinc-900">
              नजिर तथा शाखा सिफारिस (Case Precedents)
            </span>
            {isAiLoading && (
              <span className="text-[10px] text-zinc-400 font-mono">
                खोजिँदैछ...
              </span>
            )}
          </div>

          {aiSuggestions ? (
            <div className="space-y-3.5 text-xs">
              {/* Suggestion Card */}
              <div className="p-3.5 bg-zinc-50 rounded-lg border border-zinc-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-zinc-500 font-medium">सिफारिस शाखा</span>
                  <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200/50">
                    {aiSuggestions.topConfidence} Confidence
                  </span>
                </div>

                <div className="font-semibold text-zinc-900 text-sm">
                  {aiSuggestions.recommendedDepartment}
                </div>

                {aiSuggestions.recommendedOfficer && (
                  <div className="text-[11px] text-zinc-600">
                    जिम्मेवार अधिकृत: <span className="font-medium text-zinc-800">{aiSuggestions.recommendedOfficer}</span>
                  </div>
                )}

                <p className="text-[11px] text-zinc-500 italic">
                  "{aiSuggestions.summaryReason}"
                </p>

                <button
                  type="button"
                  onClick={handleApplyAISuggestion}
                  className="w-full mt-1.5 bg-white hover:bg-zinc-100 text-zinc-800 border border-zinc-300 text-xs font-medium py-1.5 px-3 rounded shadow-2xs transition flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>फारममा लागू गर्नुहोस् (Apply to Form)</span>
                </button>
              </div>

              {/* Similar Precedent Rows */}
              <div>
                <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
                  विगतका समान नजिरहरू
                </span>

                <div className="space-y-2">
                  {aiSuggestions.matches.slice(0, 3).map((m) => (
                    <div 
                      key={m.id || m.sn}
                      className="p-2.5 rounded-md border border-zinc-200 hover:border-zinc-300 bg-white transition space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-900">
                          क्र.सं. {toNepaliDigits(m.sn)} — {m.visitor_name}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          {m.similarity_percentage}% समानता
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 line-clamp-2">
                        {m.work_description}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1">
                        <span>शाखा: {m.concerned_department}</span>
                        <span className="text-emerald-700 font-medium">{m.work_status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-zinc-400 text-xs space-y-2">
              <p>
                बायाँ फारममा कामको उद्देश्य प्रविष्ट गर्नासाथ प्रणालीले पूर्व दर्ता किताबका समान घटनाहरू र उपयुक्त शाखा सिफारिस गर्नेछ।
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
