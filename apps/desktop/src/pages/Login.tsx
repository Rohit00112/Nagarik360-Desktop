import React, { useState } from 'react';
import { User, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('Admin@123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const success = await login(username, password);
      if (!success) {
        setError('गलत प्रयोगकर्ता नाम वा पासवर्ड');
      }
    } catch {
      setError('लगइन गर्दा त्रुटि भयो। पुन: प्रयास गर्नुहोस्।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 select-none font-sans relative overflow-hidden">
      {/* Background Watermark */}
      <div 
        className="fixed inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
        aria-hidden="true"
      >
        <img 
          src="/logo.png" 
          alt="Nepal Police Emblem Watermark" 
          className="w-[500px] h-[500px] max-w-[80vw] max-h-[80vh] object-contain opacity-[0.09] pointer-events-none"
        />
      </div>

      <div className="w-full max-w-sm bg-white rounded-xl border border-police-100 shadow-md overflow-hidden relative z-10">
        {/* Police Branding Header */}
        <div className="p-6 text-center border-b border-police-100 bg-gradient-to-b from-police-50/50 to-white">
          <div className="w-20 h-20 rounded-full shadow-xs border-2 border-police-200 mx-auto mb-3 flex items-center justify-center bg-white p-1">
            <img src="/logo.png" alt="Nepal Police Emblem" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-base font-bold text-police-950">
            नागरिक सहायता – Nagarik360
          </h1>
          <p className="text-xs text-police-800 font-medium mt-0.5">
            नेपाल प्रहरी | सेवाग्राही व्यवस्थापन प्रणाली
          </p>
          <div className="mt-2.5 inline-block px-2.5 py-0.5 rounded-full bg-police-50 text-[11px] font-medium text-police-800 border border-police-200">
            नेपाल सरकारको आधिकारिक प्रणाली
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-2.5 bg-crimson-50 border border-crimson-200 rounded-lg text-crimson-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-police-900 mb-1">
              प्रयोगकर्ता नाम / ब्याच नं. (Username)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-police-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="उदा: admin वा ब्याच नं."
                className="w-full pl-9 pr-3 py-2 text-xs bg-police-50/40 border border-police-200 rounded-lg outline-none focus:border-police-700 focus:bg-white text-zinc-900 font-medium transition"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-police-900 mb-1">
              गोप्य पासवर्ड (Password)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-police-400 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="गोप्य पासवर्ड प्रविष्ट गर्नुहोस्"
                className="w-full pl-9 pr-9 py-2 text-xs bg-police-50/40 border border-police-200 rounded-lg outline-none focus:border-police-700 focus:bg-white text-zinc-900 font-medium transition"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-police-400 hover:text-police-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-medium text-xs py-2.5 px-4 rounded-lg shadow-xs transition duration-150"
          >
            {loading ? 'लगइन हुँदैछ...' : 'प्रणालीमा प्रवेश गर्नुहोस्'}
          </button>

          {/* Official Security Footer */}
          <div className="pt-3 border-t border-police-100 text-[11px] text-zinc-400 text-center">
            <p className="text-police-900 font-semibold">सुरक्षित आधिकारिक पहुँच</p>
            <p className="text-[10px] text-zinc-500 mt-0.5">अधिकृत प्रहरी कर्मचारीहरूका लागि मात्र। अनधिकृत प्रवेश दण्डनीय छ।</p>
          </div>
        </form>
      </div>
    </div>
  );
};
