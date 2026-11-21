import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Sliders, 
  Printer, 
  ShieldCheck, 
  Save, 
  CheckCircle2
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { PageWatermark } from '../components/common/PageWatermark';

interface StationConfig {
  stationName: string;
  deskIdentifier: string;
  inChargeOfficer: string;
  helpline: string;
  defaultStatus: string;
  autoDeparture: boolean;
  tableDensity: 'compact' | 'spacious';
  includeSeal: boolean;
  includeQr: boolean;
  receiptCopies: string;
  receiptFooter: string;
}

const DEFAULT_CONFIG: StationConfig = {
  stationName: "नेपाल प्रहरी जिल्ला परिसर, नागरिक सहायता कक्ष",
  deskIdentifier: "डेस्क नं. १ (सोधपुछ तथा दर्ता फाँट)",
  inChargeOfficer: "सन्तोष न्यौपाने (प्रमुख प्रशासकीय अधिकृत)",
  helpline: "०१-४२२xxxx, १००",
  defaultStatus: "काम भएको",
  autoDeparture: true,
  tableDensity: "compact",
  includeSeal: true,
  includeQr: true,
  receiptCopies: "2",
  receiptFooter: "सत्य, सेवा, सुरक्षणम् — नेपाल प्रहरी"
};

export const Settings: React.FC = () => {
  const { language, setLanguage } = useLanguage();
  const [config, setConfig] = useState<StationConfig>(DEFAULT_CONFIG);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('nagarik360_station_config');
    if (saved) {
      try {
        setConfig({ ...DEFAULT_CONFIG, ...JSON.parse(saved) });
      } catch {
        // use default
      }
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('nagarik360_station_config', JSON.stringify(config));
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6 font-sans relative min-h-[600px]">
      <PageWatermark />
      {/* Title */}
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
          {language === 'ne' ? 'प्रहरी डेस्क तथा कार्यालय व्यवस्थापन' : 'Station & Desk Configuration'}
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          {language === 'ne' 
            ? 'कार्यालय परिचय, दर्ता डेस्क प्राथमिकता, मुद्रण रसिद ढाँचा तथा सुरक्षा अनुपालन' 
            : 'Station profile, desk preferences, receipt print templates, and security compliance'}
        </p>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>
            {language === 'ne' 
              ? 'कार्यालय तथा डेस्क विवरण सफलतापूर्वक सुरक्षित गरियो।' 
              : 'Station and desk configuration saved successfully.'}
          </span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Office & Desk Profile */}
        <div className="bg-white p-5 rounded-lg border border-police-100 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-police-100">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full border-2 border-police-200 overflow-hidden bg-white shadow-xs p-0.5 shrink-0">
                <img src="/logo.png" alt="Nepal Police Emblem" className="w-full h-full object-contain" />
              </div>
              <div>
                <h2 className="text-xs font-bold text-police-950">
                  {language === 'ne' ? 'कार्यालय तथा सहायता कक्ष विवरण' : 'Police Station & Citizen Desk Profile'}
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {language === 'ne' ? 'नेपाल प्रहरी आधिकारिक डिजिटल छाप तथा मुचुल्का पहिचान' : 'Official Nepal Police seal and desk credentials'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'कार्यालयको नाम (Station / Office Name)' : 'Station / Office Name'}
              </label>
              <input
                type="text"
                value={config.stationName}
                onChange={(e) => setConfig({ ...config, stationName: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'डेस्क / काउन्टर नं. (Desk Identifier)' : 'Desk / Counter Identifier'}
              </label>
              <input
                type="text"
                value={config.deskIdentifier}
                onChange={(e) => setConfig({ ...config, deskIdentifier: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'दर्ता अधिकृत / प्रमुख (Desk Officer in Charge)' : 'Desk Officer in Charge'}
              </label>
              <input
                type="text"
                value={config.inChargeOfficer}
                onChange={(e) => setConfig({ ...config, inChargeOfficer: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'आधिकारिक सम्पर्क / हेल्पलाइन (Helpline)' : 'Official Helpline / Contact'}
              </label>
              <input
                type="text"
                value={config.helpline}
                onChange={(e) => setConfig({ ...config, helpline: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Operational Preferences */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <Sliders className="w-4 h-4 text-zinc-700" />
            <h2 className="text-xs font-semibold text-zinc-900">
              {language === 'ne' ? 'प्रणाली सञ्चालन तथा डिस्प्ले प्राथमिकता' : 'Operational & Display Preferences'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'प्राथमिक भाषा (Default System Language)' : 'Default System Language'}
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'ne' | 'en')}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="ne">नेपाली (नेपाल सरकारको आधिकारिक भाषा)</option>
                <option value="en">English (Official Government Translation)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'तालिका प्रदर्शन ढाँचा (Table Density)' : 'Default Table Density'}
              </label>
              <select
                value={config.tableDensity}
                onChange={(e) => setConfig({ ...config, tableDensity: e.target.value as 'compact' | 'spacious' })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="compact">{language === 'ne' ? 'सघन ढाँचा (Compact View)' : 'Compact View'}</option>
                <option value="spacious">{language === 'ne' ? 'विस्तृत ढाँचा (Spacious View)' : 'Spacious View'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'नयाँ दर्ताको पूर्वनिर्धारित स्थिति' : 'Default Status for New Entries'}
              </label>
              <select
                value={config.defaultStatus}
                onChange={(e) => setConfig({ ...config, defaultStatus: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="काम भएको">{language === 'ne' ? 'काम भएको (Completed)' : 'Completed'}</option>
                <option value="प्रक्रियामा">{language === 'ne' ? 'प्रक्रियामा (In Progress)' : 'In Progress'}</option>
              </select>
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                <input
                  type="checkbox"
                  checked={config.autoDeparture}
                  onChange={(e) => setConfig({ ...config, autoDeparture: e.target.checked })}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                />
                <span>
                  {language === 'ne' 
                    ? 'कार्य सम्पन्न गर्दा प्रस्थान समय स्वतः थप गर्नुहोस्' 
                    : 'Auto-record departure timestamp when marking completed'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 3: Official Printing & Receipt Options */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <Printer className="w-4 h-4 text-zinc-700" />
            <h2 className="text-xs font-semibold text-zinc-900">
              {language === 'ne' ? 'मुद्रण तथा रसिद सेटिङ्स' : 'Official Printing & Receipt Configuration'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'मुद्रण प्रतिलिपि संख्या (Receipt Copies)' : 'Default Receipt Copies'}
              </label>
              <select
                value={config.receiptCopies}
                onChange={(e) => setConfig({ ...config, receiptCopies: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              >
                <option value="1">{language === 'ne' ? '१ प्रति (सेवाग्राही मूल प्रति)' : '1 Copy (Citizen Original)'}</option>
                <option value="2">{language === 'ne' ? '२ प्रति (१ सेवाग्राही + १ कार्यालय अभिलेख)' : '2 Copies (Citizen + Police Record)'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                {language === 'ne' ? 'रसिदको पुछार सन्देश (Footer Note)' : 'Receipt Footer Note'}
              </label>
              <input
                type="text"
                value={config.receiptFooter}
                onChange={(e) => setConfig({ ...config, receiptFooter: e.target.value })}
                className="w-full text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 focus:bg-white text-zinc-900 font-medium"
              />
            </div>

            <div className="flex items-center pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                <input
                  type="checkbox"
                  checked={config.includeSeal}
                  onChange={(e) => setConfig({ ...config, includeSeal: e.target.checked })}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                />
                <span>
                  {language === 'ne' 
                    ? 'मुद्रणमा नेपाल प्रहरीको आधिकारिक छाप र लोगो समावेश गर्ने' 
                    : 'Include official emblem and police seal on printouts'}
                </span>
              </label>
            </div>

            <div className="flex items-center pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-800">
                <input
                  type="checkbox"
                  checked={config.includeQr}
                  onChange={(e) => setConfig({ ...config, includeQr: e.target.checked })}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 w-4 h-4"
                />
                <span>
                  {language === 'ne' 
                    ? 'रसिदमा डिजिटल प्रमाणीकरण क्युआर कोड (QR Verification) राख्ने' 
                    : 'Print digital QR verification code on slips'}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 4: Production Security & Compliance */}
        <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-zinc-100">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <h2 className="text-xs font-semibold text-zinc-900">
              {language === 'ne' ? 'डेटा सुरक्षा तथा अभिलेख अनुपालन स्थिति' : 'Security, Data Integrity & Production Compliance'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-1">
              <span className="text-zinc-500 font-medium block">
                {language === 'ne' ? 'डेटा भण्डारण प्रणाली:' : 'Data Storage Architecture:'}
              </span>
              <span className="font-semibold text-zinc-900 block">
                PostgreSQL Enterprise (स्थानीय सुरक्षित डेटाबेस)
              </span>
              <p className="text-[11px] text-zinc-500">
                {language === 'ne' ? 'कुनै पनि विवरण बाह्य क्लाउडमा जाँदैन, सम्पूर्ण विवरण सुरक्षित छ।' : 'All citizen records reside strictly within internal authorized database.'}
              </p>
            </div>

            <div className="p-3 bg-zinc-50 rounded border border-zinc-200 space-y-1">
              <span className="text-zinc-500 font-medium block">
                {language === 'ne' ? 'कार्यसम्पादन अडिट ट्रेल:' : 'Cryptographic Audit Trail:'}
              </span>
              <span className="font-semibold text-emerald-700 block">
                अपरिवर्तनीय डिजिटल अभिलेख सक्रिय (Active & Tamper-evident)
              </span>
              <p className="text-[11px] text-zinc-500">
                {language === 'ne' ? 'दर्ता, सम्पादन, प्रस्थान र निर्णयहरूको पूर्ण कानूनी अडिट लग।' : 'Every registration, status change, and checkout is cryptographically logged.'}
              </p>
            </div>
          </div>

          <div className="pt-2 text-[11px] text-zinc-500 flex justify-between items-center">
            <span>
              {language === 'ne' ? 'सफ्टवेयर संस्करण:' : 'Release:'} <strong>Nagarik360 Police Edition v2.0 (उत्पादन स्तर - Production Grade)</strong>
            </span>
            <span>नेपाल सरकार | नेपाल प्रहरी</span>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="flex items-center gap-1.5 bg-police-700 hover:bg-police-800 text-white text-xs font-medium px-5 py-2.5 rounded-lg shadow-xs transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{language === 'ne' ? 'सेटिङ्स सुरक्षित गर्नुहोस्' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
