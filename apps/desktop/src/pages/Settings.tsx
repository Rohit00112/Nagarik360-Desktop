import React, { useState } from 'react';
import { Wifi, AlertTriangle } from 'lucide-react';
import { useApiConfig } from '../context/ApiConfigContext';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../lib/types';

export const Settings: React.FC = () => {
  const { apiUrl, isOnline, updateApiUrl } = useApiConfig();
  const { switchRole } = useAuth();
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
      <div className="pb-4 border-b border-zinc-200">
        <h1 className="text-lg font-semibold text-zinc-900 tracking-tight">
          डेस्कटप प्रणाली सेटिङ्स (Desktop Client Settings)
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          केन्द्रीय सर्भर IP ठेगाना, वर्कस्टेशन परिचय र भूमिका व्यवस्थापन
        </p>
      </div>

      {/* Backend Connection */}
      <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
          <h2 className="text-xs font-semibold text-zinc-900">
            केन्द्रीय ब्याकेन्ड सर्भर ठेगाना (Central Backend Server Address)
          </h2>
          <div className="flex items-center gap-1.5 text-xs">
            {isOnline ? (
              <span className="flex items-center gap-1 text-emerald-700 font-medium">
                <Wifi className="w-3.5 h-3.5" /> अनलाइन
              </span>
            ) : (
              <span className="flex items-center gap-1 text-amber-700 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" /> स्थानीय/अफलाइन
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              सर्भर URL वा LAN IP ठेगाना
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="http://localhost:8000 वा http://192.168.1.100:8000"
                className="flex-1 text-xs bg-zinc-50 border border-zinc-200 rounded px-3 py-2 outline-none focus:border-zinc-400 font-mono text-zinc-900"
              />
              <button
                type="submit"
                className="bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-4 py-2 rounded transition shrink-0"
              >
                सुरक्षित तथा परीक्षण गर्नुहोस्
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">
              प्रहरी कार्यालयको स्थानीय LAN वा केन्द्रीय सर्भरमा चल्ने FastAPI ब्याकेन्डको ठेगाना।
            </p>
          </div>

          {saveStatus && (
            <div className={`p-2.5 rounded text-xs font-medium ${
              isOnline ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}>
              {saveStatus}
            </div>
          )}
        </form>
      </div>

      {/* Role Switcher */}
      <div className="bg-white p-5 rounded-lg border border-zinc-200 space-y-4">
        <h2 className="text-xs font-semibold text-zinc-900 pb-2 border-b border-zinc-100">
          सञ्चालन भूमिका परीक्षण (Role Switching)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {roles.map((r) => (
            <button
              key={r.role}
              type="button"
              onClick={() => switchRole(r.role)}
              className="text-left p-3 rounded border border-zinc-200 hover:border-zinc-400 transition bg-white space-y-1"
            >
              <div className="font-medium text-xs text-zinc-900">{r.label}</div>
              <div className="text-[11px] text-zinc-500 leading-relaxed">{r.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
