import React, { useEffect, useState } from 'react';
import { User, Lock, Eye, EyeOff, RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApiConfig } from '../context/ApiConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { bootstrapInitialAdmin, fetchBootstrapStatus } from '../lib/api';

export const Login: React.FC = () => {
  const { login, updateSession, authError, clearAuthError } = useAuth();
  const { isOnline, isChecking, recheckConnection } = useApiConfig();
  const { language } = useLanguage();

  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Initial first-boot administrator provisioning fields
  const [setupForm, setSetupForm] = useState({
    full_name_ne: '',
    full_name_en: '',
    rank_designation: 'प्रमुख प्रशासकीय अधिकृत',
    username: '',
    email: '',
    password: '',
  });

  useEffect(() => {
    let active = true;
    fetchBootstrapStatus().then((needs) => {
      if (active) setNeedsInitialSetup(needs);
    });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    setLoading(true);

    try {
      const success = await login(username, password);
      if (!success) {
        setLocalError(
          language === 'ne'
            ? 'गलत प्रयोगकर्ता नाम वा पासवर्ड। कृपया पुनः प्रयास गर्नुहोस्।'
            : 'Invalid username or password. Please try again.'
        );
      }
    } catch {
      setLocalError(
        language === 'ne'
          ? 'लगइन गर्दा समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।'
          : 'An error occurred while signing in. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();
    setLoading(true);
    try {
      const res = await bootstrapInitialAdmin(setupForm);
      updateSession(res.access_token, res.user);
    } catch (err: any) {
      setLocalError(err.message || 'प्रारम्भिक प्रशासक खाता निर्माण गर्न सकिएन।');
    } finally {
      setLoading(false);
    }
  };

  const displayError = authError || localError;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 font-sans relative overflow-hidden">
      {/* Background Watermark */}
      <div
        className="fixed inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
        aria-hidden="true"
      >
        <img
          src="/logo.png"
          alt=""
          className="w-[500px] h-[500px] max-w-[80vw] max-h-[80vh] object-contain opacity-[0.09] pointer-events-none"
        />
      </div>

      <div className="w-full max-w-sm bg-white rounded-xl border border-police-200 shadow-md overflow-hidden relative z-10">
        {/* Police Branding Header */}
        <div className="p-6 text-center border-b border-police-100 bg-gradient-to-b from-police-50/50 to-white">
          <div className="w-20 h-20 rounded-full shadow-xs border-2 border-police-200 mx-auto mb-3 flex items-center justify-center bg-white p-1">
            <img src="/logo.png" alt="Nepal Police Emblem" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-base font-bold text-police-950">
            नागरिक सहायता (Nagarik360)
          </h1>
          <p className="text-xs text-police-800 font-medium mt-0.5">
            नेपाल प्रहरी | सेवाग्राही व्यवस्थापन प्रणाली
          </p>
        </div>

        {needsInitialSetup ? (
          <form onSubmit={handleBootstrapSubmit} className="p-6 space-y-3">
            <div className="p-2.5 bg-police-50 border border-police-200 rounded-lg text-police-950 text-xs flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-police-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold">
                  {language === 'ne' ? 'प्रारम्भिक प्रशासक खाता निर्माण' : 'Initial Station Administrator Setup'}
                </p>
                <p className="text-[11px] text-police-800 mt-0.5">
                  {language === 'ne'
                    ? 'प्रणाली पहिलोपटक सञ्चालन गर्न मुख्य प्रशासक खाता दर्ता गर्नुहोस्।'
                    : 'Register the primary station administrator account to initialize this workstation.'}
                </p>
              </div>
            </div>

            {displayError && (
              <div role="alert" className="p-2.5 bg-crimson-50 border border-crimson-200 rounded-lg text-crimson-800 text-xs font-medium">
                {displayError}
              </div>
            )}

            <div>
              <label htmlFor="setup-name-ne" className="block text-xs font-medium text-police-900 mb-1">
                पूरा नाम (नेपाली)
              </label>
              <input
                id="setup-name-ne"
                type="text"
                required
                value={setupForm.full_name_ne}
                onChange={(e) => setSetupForm({ ...setupForm, full_name_ne: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900"
              />
            </div>

            <div>
              <label htmlFor="setup-name-en" className="block text-xs font-medium text-police-900 mb-1">
                Full Name (English)
              </label>
              <input
                id="setup-name-en"
                type="text"
                required
                value={setupForm.full_name_en}
                onChange={(e) => setSetupForm({ ...setupForm, full_name_en: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="setup-username" className="block text-xs font-medium text-police-900 mb-1">
                  प्रयोगकर्ता नाम
                </label>
                <input
                  id="setup-username"
                  type="text"
                  required
                  minLength={3}
                  value={setupForm.username}
                  onChange={(e) => setSetupForm({ ...setupForm, username: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900"
                />
              </div>
              <div>
                <label htmlFor="setup-email" className="block text-xs font-medium text-police-900 mb-1">
                  आधिकारिक इमेल
                </label>
                <input
                  id="setup-email"
                  type="email"
                  required
                  value={setupForm.email}
                  onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900"
                />
              </div>
            </div>

            <div>
              <label htmlFor="setup-password" className="block text-xs font-medium text-police-900 mb-1">
                बलियो पासवर्ड (कम्तीमा १० अक्षर: A-Z, a-z, 0-9)
              </label>
              <input
                id="setup-password"
                type="password"
                required
                minLength={10}
                value={setupForm.password}
                onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-police-700 hover:bg-police-800 disabled:bg-police-300 text-white font-medium text-xs py-2.5 px-4 rounded-lg shadow-xs transition duration-150"
            >
              {loading ? 'दर्ता हुँदैछ...' : 'प्रशासक खाता निर्माण गरी प्रवेश गर्नुहोस्'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {!isOnline && (
              <div className="p-2.5 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-[11px] flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">सेवा हाल जडान हुन सकेन</p>
                    <p className="text-amber-800 mt-0.5">
                      कृपया केही क्षणमा पुनः प्रयास गर्नुहोस् वा प्रणाली प्रशासकलाई सम्पर्क गर्नुहोस्।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={recheckConnection}
                  disabled={isChecking}
                  aria-label="पुनः जाँच गर्नुहोस्"
                  className="p-1 rounded border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
              </div>
            )}

            {displayError && (
              <div role="alert" className="p-2.5 bg-crimson-50 border border-crimson-200 rounded-lg text-crimson-800 text-xs font-medium">
                {displayError}
              </div>
            )}

            <div>
              <label htmlFor="login-username" className="block text-xs font-medium text-police-900 mb-1">
                प्रयोगकर्ता नाम / इमेल (Username)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-police-600 absolute left-3 top-2.5" aria-hidden="true" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="प्रयोगकर्ता नाम प्रविष्ट गर्नुहोस्"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900 font-medium transition"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-police-900 mb-1">
                गोप्य पासवर्ड (Password)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-police-600 absolute left-3 top-2.5" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="गोप्य पासवर्ड प्रविष्ट गर्नुहोस्"
                  className="w-full pl-9 pr-9 py-2 text-xs bg-police-50/40 border border-police-200 rounded-lg focus:border-police-700 focus:bg-white text-zinc-900 font-medium transition"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-police-600 hover:text-police-800"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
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

            <div className="pt-3 border-t border-police-100 text-[11px] text-zinc-600 text-center">
              <p className="text-police-900 font-semibold">सुरक्षित आधिकारिक पहुँच</p>
              <p className="text-[11px] text-zinc-600 mt-0.5">अधिकृत प्रहरी कर्मचारीहरूका लागि मात्र। अनधिकृत प्रवेश दण्डनीय छ।</p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
