import React, { useState } from 'react';
import { Settings as SettingsIcon, Server, Shield, Monitor, Wifi, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { useApiConfig } from '../context/ApiConfigContext';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../lib/types';

export const Settings: React.FC = () => {
  const { apiUrl, isOnline, updateApiUrl, recheckConnection, isChecking } = useApiConfig();
  const { user, switchRole } = useAuth();
  const [inputUrl, setInputUrl] = useState(apiUrl);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus("सर्भरसँग सम्पर्क परीक्षण गर्दै...");
    const ok = await updateApiUrl(inputUrl);
    if (ok) {
      setSaveStatus("सर्भर सफलतापुर्वक जोडियो र अनलाइन छ।");
    } else {
      setSaveStatus("सर्भरसँग सम्पर्क हुन सकेन। स्थानीय मोड सक्रिय छ।");
    }
  };

  const roles: { role: UserRole; label: string; desc: string }[] = [
    { role: 'super_admin', label: 'Super Admin (प्रमुख प्रशासकीय अधिकृत)', desc: 'सम्पूर्ण प्रणाली नियन्त्रण, शाखा व्यवस्थापन, पूर्ण अधिकार' },
    { role: 'reception_staff', label: 'Reception Staff (नागरिक सहायता कक्ष)', desc: 'सेवाग्राही दर्ता, प्रस्थान समय, रसिद प्रिन्ट' },
    { role: 'department_head', label: 'Department Head (शाखा प्रमुख)', desc: 'शाखागत उजुरी बाँडफाँड, कार्यसम्पादन अनुगमन' },
    { role: 'department_officer', label: 'Department Officer (अनुसन्धान अधिकृत)', desc: 'केस प्रगति अद्यावधिक, कारण तथा फलो-अप' }
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="pb-2 border-b border-slate-200">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-crimson-800" />
          <span>डेस्कटप प्रणाली सेटिङ्स (Desktop Client Settings)</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          केन्द्रीय सर्भर IP ठेगाना, वर्कस्टेशन परिचय र भूमिका व्यवस्थापन
        </p>
      </div>

      {/* Backend Connection */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Server className="w-4 h-4 text-crimson-800" />
            <span>केन्द्रीय ब्याकेन्ड सर्भर ठेगाना (Central Backend Server Address)</span>
          </h3>
          <div className="flex items-center gap-1.5 text-xs">
            {isOnline ? (
              <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                <Wifi className="w-3.5 h-3.5" /> अनलाइन (Online)
              </span>
            ) : (
              <span className="flex items-center gap-1 text-amber-600 font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" /> स्थानीय/अफलाइन
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              सर्भर URL वा LAN IP ठेगाना
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="http://localhost:8000 वा http://192.168.1.100:8000"
                className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-crimson-800 font-mono"
              />
              <button
                type="submit"
                className="bg-crimson-800 hover:bg-crimson-900 text-white text-xs font-bold px-4 py-2 rounded-lg shadow-sm transition"
              >
                सुरक्षित तथा परीक्षण गर्नुहोस्
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              प्रहरी कार्यालयको स्थानीय LAN वा केन्द्रीय सर्भरमा चल्ने FastAPI ब्याकेन्डको ठेगाना।
            </p>
          </div>

          {saveStatus && (
            <div className={`p-2.5 rounded-lg text-xs font-medium ${
              isOnline ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}>
              {saveStatus}
            </div>
          )}
        </form>
      </div>

      {/* Role Switcher */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
          <Shield className="w-4 h-4 text-crimson-800" />
          <span>सक्रिय प्रयोगकर्ता भूमिका (Switch Active Role)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {roles.map((r) => {
            const active = user?.role === r.role;
            return (
              <div
                key={r.role}
                onClick={() => switchRole(r.role)}
                className={`p-3.5 rounded-xl border cursor-pointer transition ${
                  active 
                    ? 'border-crimson-800 bg-crimson-50/50 shadow-sm' 
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900">{r.label}</h4>
                  {active && <CheckCircle2 className="w-4 h-4 text-crimson-800" />}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">{r.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Workstation Info */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100 flex items-center gap-2">
          <Monitor className="w-4 h-4 text-slate-700" />
          <span>डेस्कटप क्लाइन्ट र वर्कस्टेशन जानकारी (Desktop System Info)</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-slate-400 text-[11px]">अनुप्रयोग संस्करण</p>
            <p className="font-bold text-slate-800 font-mono mt-0.5">v2.0.0 (Police Desktop)</p>
          </div>
          <div>
            <p className="text-slate-400 text-[11px]">नेटिभ शेल</p>
            <p className="font-bold text-slate-800 font-mono mt-0.5">Tauri 2 + Rust</p>
          </div>
          <div>
            <p className="text-slate-400 text-[11px]">वर्कस्टेशन परिचय</p>
            <p className="font-bold text-slate-800 font-mono mt-0.5">Police-Station-WS-01</p>
          </div>
          <div>
            <p className="text-slate-400 text-[11px]">ए.आई. इन्जिन</p>
            <p className="font-bold text-indigo-700 font-mono mt-0.5">pgvector (384-dim)</p>
          </div>
        </div>
      </div>
    </div>
  );
};
