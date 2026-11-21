import React, { useState, useEffect } from 'react';
import { 
  UserPlus, 
  CheckCircle, 
  ArrowRight, 
  Save, 
  Check
} from 'lucide-react';
import { getCurrentDateBsFormatted, getCurrentTime } from '../lib/nepaliDate';
import { createVisitor, fetchAISuggestions } from '../lib/api';
import { AISuggestionResponse } from '../lib/types';
import { useLanguage } from '../context/LanguageContext';
import { NavTab } from '../components/layout/Sidebar';
import { PageWatermark } from '../components/common/PageWatermark';

interface VisitorRegistrationProps {
  onNavigate: (tab: NavTab) => void;
}

export const VisitorRegistration: React.FC<VisitorRegistrationProps> = ({ onNavigate }) => {
  const { language, t, formatNum } = useLanguage();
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
      alert(language === 'ne' 
        ? "कृपया सेवाग्राहीको नाम, मोबाइल नम्बर र कामको विवरण अनिवार्य रूपमा भर्नुहोस्।"
        : "Please provide Visitor Name, Mobile Number, and Purpose of Visit.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await createVisitor(formData);
      setSuccessMessage(res.message || (language === 'ne' ? "सेवाग्राही दर्ता सफलतापूर्वक सम्पन्न भयो।" : "Visitor registered successfully."));
      setTimeout(() => {
        onNavigate('visitors');
      }, 1200);
    } catch (err: any) {
      alert(`Error: ${err.message || 'Could not register'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5 font-sans relative min-h-[600px]">
      <PageWatermark />
      {/* Page Title */}
      <div className="pb-3 border-b border-zinc-200 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-zinc-900 tracking-tight flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-zinc-700" />
            <span>{t('reg_title')}</span>
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {t('reg_subtitle')}
          </p>
        </div>

        <button
          onClick={() => onNavigate('visitors')}
          className="text-xs font-medium text-zinc-600 hover:text-zinc-900 transition flex items-center gap-1"
        >
          <span>{t('reg_view_ledger')}</span>
          <ArrowRight className="w-3 h-3" />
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
                  {t('col_2_arrival')} (BS)
                </label>
                <input
                  type="text"
                  value={formData.arrival_date_bs}
                  onChange={(e) => setFormData({ ...formData, arrival_date_bs: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-1.5 bg-white outline-none focus:border-zinc-800 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                  {language === 'ne' ? 'आएको समय' : 'Arrival Time'}
                </label>
                <input
                  type="text"
                  value={formData.arrival_time}
                  onChange={(e) => setFormData({ ...formData, arrival_time: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-1.5 bg-white outline-none focus:border-zinc-800 font-mono"
                  required
                />
              </div>
            </div>

            {/* Citizen Info */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  {t('col_4_name')} *
                </label>
                <input
                  type="text"
                  value={formData.visitor_name}
                  onChange={(e) => setFormData({ ...formData, visitor_name: e.target.value })}
                  placeholder={language === 'ne' ? 'उदा: सुजन राई' : 'e.g. Sujan Rai'}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                    {t('col_5_address')} *
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder={language === 'ne' ? 'उदा: खोटाङ (हाल: काठमाडौँ)' : 'e.g. Khotang / Biratnagar'}
                    className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                    {t('col_6_mobile')} *
                  </label>
                  <input
                    type="text"
                    value={formData.mobile_number}
                    onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                    placeholder="984XXXXXXX"
                    className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  {t('col_7_vehicle')}
                </label>
                <input
                  type="text"
                  value={formData.vehicle_used}
                  onChange={(e) => setFormData({ ...formData, vehicle_used: e.target.value })}
                  placeholder={language === 'ne' ? 'उदा: पैदल, बा २ ज ४५६७ वा -' : 'e.g. On Foot / Motorcycle'}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                />
              </div>
            </div>

            {/* Purpose / Statement */}
            <div className="pt-2 border-t border-zinc-100">
              <label className="block text-[11px] font-semibold text-zinc-800 mb-1">
                {t('col_8_purpose')} *
              </label>
              <textarea
                rows={3}
                value={formData.work_description}
                onChange={(e) => setFormData({ ...formData, work_description: e.target.value })}
                placeholder={language === 'ne' ? 'सेवाग्राहीको काम वा उजुरीको विवरण प्रविष्ट गर्नुहोस् (उदा: नाता प्रमाणित सिफारिस, लेनदेन सम्बन्धी छलफल)...' : 'Describe the citizen visit purpose or complaint details...'}
                className="w-full text-xs border border-zinc-200 rounded p-2.5 outline-none focus:border-zinc-800 leading-relaxed resize-none"
                required
              />
            </div>

            {/* Department and Officer */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  {t('col_9_dept')} *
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
                  {language === 'ne' ? 'सम्बन्धित अधिकारी (Officer)' : 'Concerned Officer'}
                </label>
                <input
                  type="text"
                  value={formData.concerned_officer}
                  onChange={(e) => setFormData({ ...formData, concerned_officer: e.target.value })}
                  placeholder={language === 'ne' ? 'उदा: प्रशासन अधिकृत' : 'e.g. Admin Officer'}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800"
                />
              </div>
            </div>

            {/* Status & Remarks */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  {t('col_10_status')}
                </label>
                <select
                  value={formData.work_status}
                  onChange={(e) => setFormData({ ...formData, work_status: e.target.value })}
                  className="w-full text-xs border border-zinc-200 rounded p-2 outline-none focus:border-zinc-800 bg-white"
                >
                  <option value="काम भएको">{language === 'ne' ? 'काम भएको (Completed)' : 'Completed'}</option>
                  <option value="काम नभएको">{language === 'ne' ? 'काम नभएको (Not Completed)' : 'Not Completed / Delayed'}</option>
                  <option value="प्रक्रियामा">{language === 'ne' ? 'प्रक्रियामा (In Progress)' : 'In Progress'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                  {t('col_14_remarks')}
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
              <div className="p-3 bg-zinc-50 rounded-md border border-zinc-200 space-y-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-800 mb-1">
                    {t('col_11_delay_reason')}
                  </label>
                  <input
                    type="text"
                    value={formData.delay_reason}
                    onChange={(e) => setFormData({ ...formData, delay_reason: e.target.value })}
                    placeholder={language === 'ne' ? 'कागजात अपुग वा कारण...' : 'Reason for delay...'}
                    className="w-full text-xs border border-zinc-200 rounded p-1.5 outline-none bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-800 mb-1">
                    {t('col_12_next_date')}
                  </label>
                  <input
                    type="text"
                    value={formData.follow_up_date_bs}
                    onChange={(e) => setFormData({ ...formData, follow_up_date_bs: e.target.value })}
                    placeholder="2081/06/02"
                    className="w-full text-xs border border-zinc-200 rounded p-1.5 outline-none bg-white font-mono"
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
                {t('action_cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white rounded-md text-xs font-medium shadow-xs transition flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{submitting ? (language === 'ne' ? 'दर्ता हुँदैछ...' : 'Saving...') : t('reg_submit_btn')}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Recommendation Panel (5 cols) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-lg border border-police-100 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-police-100">
            <span className="text-xs font-bold text-police-950">
              {t('reg_ai_precedent_title')}
            </span>
            {isAiLoading && (
              <span className="text-[10px] text-police-600 font-mono animate-pulse">
                {language === 'ne' ? 'खोजिँदैछ...' : 'Searching...'}
              </span>
            )}
          </div>

          {aiSuggestions ? (
            <div className="space-y-3.5 text-xs">
              {/* Suggestion Card */}
              <div className="p-3.5 bg-police-50/70 rounded-lg border border-police-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-police-700 font-medium">{language === 'ne' ? 'सिफारिस शाखा' : 'Recommended Branch'}</span>
                  <span className="text-[10px] font-mono text-police-900 bg-police-200 px-1.5 py-0.2 rounded font-medium">
                    {aiSuggestions.topConfidence} Confidence
                  </span>
                </div>

                <div className="font-bold text-police-950 text-sm">
                  {aiSuggestions.recommendedDepartment}
                </div>

                {aiSuggestions.recommendedOfficer && (
                  <div className="text-[11px] text-police-800">
                    {language === 'ne' ? 'जिम्मेवार अधिकृत:' : 'Officer:'} <span className="font-medium text-zinc-800">{aiSuggestions.recommendedOfficer}</span>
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
                  <span>{t('reg_fill_precedent')}</span>
                </button>
              </div>

              {/* Similar Precedent Rows */}
              <div>
                <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
                  {language === 'ne' ? 'विगतका समान नजिरहरू' : 'Historical Precedents'}
                </span>

                <div className="space-y-2">
                  {aiSuggestions.matches.slice(0, 3).map((m) => (
                    <div 
                      key={m.id || m.sn}
                      className="p-2.5 rounded-md border border-zinc-200 hover:border-zinc-300 bg-white transition space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-zinc-900">
                          #{formatNum(m.sn)} — {m.visitor_name}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          {m.similarity_percentage}% {language === 'ne' ? 'समानता' : 'match'}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-600 line-clamp-2 font-normal">
                        {m.work_description}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1">
                        <span>{m.concerned_department}</span>
                        <span className="text-emerald-700 font-medium">{m.work_status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-zinc-400 text-xs space-y-2 font-normal">
              <p>
                {t('reg_ai_precedent_desc')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
