import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { adToBs, toNepaliDigits } from '../../lib/nepaliDate';
import { UserRole } from '../../lib/types';
import { Calendar, PanelLeft, User } from 'lucide-react';

interface WindowHeaderProps {
  onToggleSidebar?: () => void;
  onToggleSettings?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({ onToggleSidebar }) => {
  const { user, switchRole } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const bsDate = adToBs(new Date());

  const roles: { key: UserRole; labelKey: string; fallback: string }[] = [
    { key: 'super_admin', labelKey: 'role_admin', fallback: 'Admin' },
    { key: 'reception_staff', labelKey: 'role_reception', fallback: 'Reception' },
    { key: 'department_head', labelKey: 'role_dept_head', fallback: 'Dept Head' },
    { key: 'department_officer', labelKey: 'role_officer', fallback: 'Officer' },
  ];

  return (
    <header className="bg-white border-b border-police-200 select-none z-30 shrink-0 font-sans shadow-xs">
      {/* Top micro-bar in authoritative Nepal Police Navy */}
      <div className="px-4 py-1.5 flex items-center justify-between text-xs border-b border-police-800 bg-police-900 text-police-100">
        <div className="flex items-center gap-2">
          <span className="font-bold text-white tracking-wide">{t('org_name')}</span>
          <span className="text-gold-400 font-bold">•</span>
          <span className="font-medium text-police-200">{t('dept_name')}</span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 text-police-100">
            <Calendar className="w-3.5 h-3.5 text-gold-400" />
            <span className="font-semibold nepali-date text-white">
              {language === 'ne' ? bsDate.formatted : bsDate.formatted.replace(/[०-९]/g, d => ({ '०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9' }[d] || d)) + ' BS'}
            </span>
            <span className="text-police-300">
              ({language === 'ne' ? toNepaliDigits(new Date().toLocaleDateString('ne-NP')) : new Date().toISOString().split('T')[0]})
            </span>
          </div>

          <div className="flex items-center gap-2 text-police-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-xs" />
            <span className="font-medium text-white">
              {language === 'ne' ? 'दर्ता डेस्क नं. १ (सोधपुछ फाँट)' : 'Desk No. 1 (Registration Desk)'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Bar with Clear Official Logo Badge & Navigation */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-4">
        {/* Left Branding & Sidebar Toggle */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              title="Toggle Sidebar (Ctrl+B)"
              className="p-1.5 rounded-md hover:bg-police-50 text-police-700 hover:text-police-900 transition border border-transparent hover:border-police-200"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 flex items-center justify-center bg-white border border-police-200 shadow-xs p-0.5">
              <img 
                src="/logo.png" 
                alt="Nepal Police Emblem" 
                className="w-full h-full object-contain" 
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-police-950 tracking-tight leading-none">
                  {t('app_title')}
                </span>
                <span className="text-[10px] font-mono font-bold text-police-700 uppercase tracking-wider bg-police-50 px-2 py-0.5 rounded border border-police-200">
                  Nagarik360
                </span>
              </div>
              <p className="text-[11px] font-medium text-zinc-500 mt-1 leading-none">
                {t('app_subtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls: Language Toggle, Role Switcher & User Profile */}
        <div className="flex items-center gap-3">
          {/* Language Toggle Button */}
          <div className="flex items-center bg-police-100/90 p-0.5 rounded-md border border-police-300 text-xs shadow-inner">
            <button
              type="button"
              onClick={() => setLanguage('ne')}
              className={`px-2.5 py-1 rounded text-xs transition duration-150 flex items-center gap-1.5 ${
                language === 'ne'
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'text-police-900 hover:text-police-950 hover:bg-police-200/60 font-semibold'
              }`}
            >
              <span className="text-[11px]">🇳🇵</span>
              <span>नेपाली</span>
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded text-xs transition duration-150 flex items-center gap-1.5 ${
                language === 'en'
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'text-police-900 hover:text-police-950 hover:bg-police-200/60 font-semibold'
              }`}
            >
              <span className="text-[11px]">🇬🇧</span>
              <span>English</span>
            </button>
          </div>

          {/* Segmented Role Switcher */}
          <div className="flex items-center bg-police-100/90 p-0.5 rounded-md border border-police-300 text-xs shadow-inner">
            {roles.map((r) => {
              const active = user?.role === r.key;
              return (
                <button
                  key={r.key}
                  onClick={() => switchRole(r.key)}
                  className={`px-2.5 py-1 rounded text-xs transition duration-150 ${
                    active
                      ? 'bg-police-700 text-white font-bold shadow-xs'
                      : 'text-police-900 hover:text-police-950 hover:bg-police-200/60 font-semibold'
                  }`}
                >
                  {t(r.labelKey, r.fallback)}
                </button>
              );
            })}
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-2 pl-3 border-l border-police-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-police-950 leading-tight">
                {language === 'ne' ? (user?.full_name_ne || 'सन्तोष न्यौपाने') : (user?.full_name_en || 'Santosh Neupane')}
              </div>
              <div className="text-[11px] text-zinc-500 leading-tight">
                {language === 'ne' ? (user?.rank_designation || 'प्रमुख प्रशासकीय अधिकृत') : 'Chief Administrative Officer'}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-police-100 border border-police-300 flex items-center justify-center text-police-700 text-xs font-semibold">
              <User className="w-4 h-4 text-police-700" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
