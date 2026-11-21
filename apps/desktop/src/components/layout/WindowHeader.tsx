import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiConfig } from '../../context/ApiConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { adToBs, toNepaliDigits } from '../../lib/nepaliDate';
import { UserRole } from '../../lib/types';
import { Calendar, RefreshCw, PanelLeft, User, Globe } from 'lucide-react';

interface WindowHeaderProps {
  onToggleSidebar?: () => void;
  onToggleSettings?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({ onToggleSidebar }) => {
  const { user, switchRole } = useAuth();
  const { isOnline, isChecking, recheckConnection } = useApiConfig();
  const { language, setLanguage, toggleLanguage, t, formatNum } = useLanguage();
  const bsDate = adToBs(new Date());

  const roles: { key: UserRole; labelKey: string; fallback: string }[] = [
    { key: 'super_admin', labelKey: 'role_admin', fallback: 'Admin' },
    { key: 'reception_staff', labelKey: 'role_reception', fallback: 'Reception' },
    { key: 'department_head', labelKey: 'role_dept_head', fallback: 'Dept Head' },
    { key: 'department_officer', labelKey: 'role_officer', fallback: 'Officer' },
  ];

  return (
    <header className="bg-white border-b border-zinc-200 select-none z-30 shrink-0 font-sans">
      {/* Micro-status top bar */}
      <div className="px-4 py-1.5 flex items-center justify-between text-xs border-b border-zinc-100 bg-zinc-50/80 text-zinc-500">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-zinc-800">{t('org_name')}</span>
          <span className="text-zinc-300">•</span>
          <span>{t('dept_name')}</span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 text-zinc-600">
            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
            <span className="font-medium text-zinc-800 nepali-date">
              {language === 'ne' ? bsDate.formatted : bsDate.formatted.replace(/[०-९]/g, d => ({ '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9' }[d] || d)) + ' BS'}
            </span>
            <span className="text-zinc-400">
              ({language === 'ne' ? toNepaliDigits(new Date().toLocaleDateString('ne-NP')) : new Date().toISOString().split('T')[0]})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => recheckConnection()}
              title={language === 'ne' ? 'पुनः सर्भर जाँच्नुहोस्' : 'Click to recheck server'}
              className="flex items-center gap-1.5 hover:text-zinc-800 transition"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span className={isOnline ? 'text-zinc-700' : 'text-amber-700'}>
                {isOnline ? t('server_online') : t('server_offline')}
              </span>
              {isChecking && <RefreshCw className="w-3 h-3 animate-spin ml-0.5 text-zinc-400" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Bar */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
        {/* Left Branding & Sidebar Toggle */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              title="Toggle Sidebar (Ctrl+B)"
              className="p-1.5 rounded-md hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900 transition border border-transparent hover:border-zinc-200"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center font-bold text-xs tracking-tight">
              {language === 'ne' ? 'ना' : 'N'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-zinc-900 tracking-tight leading-none">
                  {t('app_title')}
                </span>
                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider">
                  Nagarik360
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-none">
                {t('app_subtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls: Language Toggle, Role Switcher & User Profile */}
        <div className="flex items-center gap-3">
          {/* Language Toggle Button */}
          <div className="flex items-center bg-zinc-100 p-0.5 rounded-lg border border-zinc-200 text-xs">
            <button
              type="button"
              onClick={() => setLanguage('ne')}
              className={`px-2.5 py-1 rounded-md text-xs transition font-medium flex items-center gap-1.5 ${
                language === 'ne'
                  ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/50'
              }`}
            >
              <span className="text-[11px]">🇳🇵</span>
              <span>नेपाली</span>
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded-md text-xs transition font-medium flex items-center gap-1.5 ${
                language === 'en'
                  ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                  : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/50'
              }`}
            >
              <span className="text-[11px]">🇬🇧</span>
              <span>English</span>
            </button>
          </div>

          {/* Minimal Segmented Role Switcher */}
          <div className="flex items-center bg-zinc-100 p-0.5 rounded-lg border border-zinc-200 text-xs">
            {roles.map((r) => {
              const active = user?.role === r.key;
              return (
                <button
                  key={r.key}
                  onClick={() => switchRole(r.key)}
                  className={`px-2.5 py-1 rounded-md text-xs transition duration-150 font-medium ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs font-semibold'
                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/50'
                  }`}
                >
                  {t(r.labelKey, r.fallback)}
                </button>
              );
            })}
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-2 pl-3 border-l border-zinc-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-zinc-900 leading-tight">
                {language === 'ne' ? (user?.full_name_ne || 'सन्तोष न्यौपाने') : (user?.full_name_en || 'Santosh Neupane')}
              </div>
              <div className="text-[11px] text-zinc-500 leading-tight">
                {language === 'ne' ? (user?.rank_designation || 'प्रमुख प्रशासकीय अधिकृत') : 'Chief Administrative Officer'}
              </div>
            </div>
            <div className="w-7 h-7 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-700 text-xs font-semibold">
              <User className="w-3.5 h-3.5 text-zinc-600" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
