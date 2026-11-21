import React, { useState } from 'react';
import { Shield, User, Lock, Eye, EyeOff } from 'lucide-react';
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
    <div className="min-h-screen bg-zinc-50 flex flex-col justify-center items-center p-4 select-none">
      <div className="w-full max-w-sm bg-white rounded-lg border border-zinc-200 shadow-xs overflow-hidden">
        {/* Minimal Header */}
        <div className="p-6 text-center border-b border-zinc-100">
          <div className="w-10 h-10 bg-zinc-100 rounded-md border border-zinc-200 flex items-center justify-center mx-auto mb-3">
            <Shield className="w-5 h-5 text-zinc-800" />
          </div>
          <h1 className="text-base font-semibold text-zinc-900">
            नागरिक सहायता – Nagarik360
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            नेपाल प्रहरी | सेवाग्राही व्यवस्थापन प्रणाली
          </p>
          <div className="mt-2.5 inline-block px-2 py-0.5 rounded bg-zinc-100 text-[10px] font-mono text-zinc-600 border border-zinc-200">
            {isOnline ? 'सर्भर अनलाइन' : 'स्थानीय अफलाइन मोड'}
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              प्रयोगकर्ता नाम / ब्याच नं. (Username)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded outline-none focus:border-zinc-400 focus:bg-white text-zinc-900"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              गोप्य पासवर्ड (Password)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-9 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded outline-none focus:border-zinc-400 focus:bg-white text-zinc-900"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-zinc-400 hover:text-zinc-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-400 text-white font-medium text-xs py-2 px-4 rounded transition"
          >
            {loading ? 'लगइन हुँदैछ...' : 'प्रणालीमा प्रवेश गर्नुहोस्'}
          </button>

          {/* Quick Login Helper */}
          <div className="pt-3 border-t border-zinc-100 text-[11px] text-zinc-400 text-center">
            <span className="block mb-1.5 text-zinc-500">द्रुत परीक्षण खाताहरू:</span>
            <div className="flex justify-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickFill('admin', 'Admin@123')}
                className="px-2 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('reception', 'Reception@123')}
                className="px-2 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition"
              >
                Reception
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('head_admin', 'Head@123')}
                className="px-2 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition"
              >
                Dept Head
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
