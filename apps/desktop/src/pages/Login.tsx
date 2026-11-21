import React, { useState } from 'react';
import { Shield, Key, User, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApiConfig } from '../context/ApiConfigContext';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const { isOnline } = useApiConfig();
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

  const handleQuickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 select-none">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-800 overflow-hidden">
        {/* Police Crest Header */}
        <div className="bg-gradient-to-r from-crimson-950 via-crimson-900 to-crimson-950 p-6 text-white text-center border-b border-crimson-800">
          <div className="w-14 h-14 bg-white/10 rounded-2xl border border-white/20 flex items-center justify-center mx-auto mb-3 shadow-inner">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-lg font-bold tracking-wide">
            नागरिक सहायता – Nagarik360
          </h1>
          <p className="text-xs text-crimson-200 mt-0.5">
            नेपाल प्रहरी | नागरिक सहायता तथा सेवाग्राही व्यवस्थापन प्रणाली
          </p>
          <div className="mt-2 inline-block px-2.5 py-0.5 rounded bg-crimson-950 text-[10px] font-mono text-crimson-200 border border-crimson-800">
            {isOnline ? 'केन्द्रीय सर्भर अनलाइन' : 'स्थानीय अफलाइन मोड'}
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              प्रयोगकर्ता नाम / ब्याच नं. (Username / Badge)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:ring-1 focus:ring-crimson-800"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              गोप्य पासवर्ड (Security Password)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-9 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:ring-1 focus:ring-crimson-800"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-crimson-800 hover:bg-crimson-900 text-white text-xs font-bold py-2.5 rounded-lg shadow-sm transition flex items-center justify-center gap-1.5"
          >
            <span>{loading ? 'प्रमाणीकरण हुँदैछ...' : 'सुरक्षित प्रणालीमा प्रवेश गर्नुहोस्'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Quick Demo Fill Buttons */}
          <div className="pt-4 border-t border-slate-100">
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2 text-center">
              द्रुत परीक्षण खाताहरू (Quick Role Access)
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => handleQuickFill('admin', 'Admin@123')}
                className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 text-slate-700 text-left"
              >
                <div className="font-bold">Super Admin</div>
                <div className="text-[10px] text-slate-400">admin / Admin@123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('reception', 'Reception@123')}
                className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 text-slate-700 text-left"
              >
                <div className="font-bold">Reception Staff</div>
                <div className="text-[10px] text-slate-400">reception / Rec@123</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('lekhadhikari', 'Officer@123')}
                className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 text-slate-700 text-left"
              >
                <div className="font-bold">Department Head</div>
                <div className="text-[10px] text-slate-400">lekhadhikari</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('dsp_ram', 'Officer@123')}
                className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 text-slate-700 text-left"
              >
                <div className="font-bold">Investigating Officer</div>
                <div className="text-[10px] text-slate-400">dsp_ram</div>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
