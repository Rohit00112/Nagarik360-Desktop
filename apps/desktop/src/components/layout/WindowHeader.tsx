import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useApiConfig } from '../../context/ApiConfigContext';
import { adToBs, toNepaliDigits } from '../../lib/nepaliDate';
import { Calendar, PanelLeft, User, Building2, RefreshCw } from 'lucide-react';

interface WindowHeaderProps {
  onToggleSidebar?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSettings?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({
  onToggleSidebar,
  isSidebarCollapsed,
}) => {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { isOnline, isChecking, recheckConnection } = useApiConfig();
  const bsDate = adToBs(new Date());

  return (
    <header className="bg-white border-b border-police-200 select-none z-30 shrink-0 font-sans shadow-xs">
      {/* Top micro-bar in Nepal Police Navy */}
      <div className="px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs border-b border-police-800 bg-police-900 text-police-100">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-white tracking-wide">{t('org_name')}</span>
          <span className="text-gold-400 font-bold" aria-hidden="true">|</span>
          <span className="font-medium text-police-100 truncate">
            {user?.office_name || t('dept_name')}
          </span>
          {user?.hierarchy_level !== undefined && user?.hierarchy_level !== null && (
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-police-800 text-gold-400 text-[10px] font-semibold border border-police-700">
              <Building2 className="w-3 h-3" aria-hidden="true" />
              {language === 'ne'
                ? `तह ${toNepaliDigits(user.hierarchy_level)}`
                : `Level ${user.hierarchy_level}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 text-police-100">
            <Calendar className="w-3.5 h-3.5 text-gold-400" aria-hidden="true" />
            <span className="font-semibold nepali-date text-white">
              {language === 'ne'
                ? bsDate.formatted
                : bsDate.formatted.replace(/[०-९]/g, (d) => ({ '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' }[d] || d))}
            </span>
            <span className="text-police-200 hidden sm:inline">
              ({language === 'ne' ? toNepaliDigits(new Date().toLocaleDateString('ne-NP')) : new Date().toISOString().split('T')[0]})
            </span>
          </div>

          <button
            type="button"
            onClick={recheckConnection}
            title={language === 'ne' ? 'जडान स्थिति पुनः जाँच गर्नुहोस्' : 'Check connection status'}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold border transition ${
              isOnline
                ? 'bg-emerald-900/60 border-emerald-500/40 text-emerald-100 hover:bg-emerald-900'
                : 'bg-crimson-900 border-crimson-400 text-white hover:bg-crimson-800'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-rose-300'}`}
              aria-hidden="true"
            />
            <span>{isOnline ? t('server_online') : t('server_offline')}</span>
            {isChecking && <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Main Bar with Official Emblem, Language Toggle & Officer Profile Switcher */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={language === 'ne' ? 'मेनु प्यानल खोल्नुहोस् वा बन्द गर्नुहोस्' : 'Toggle sidebar'}
              aria-expanded={!isSidebarCollapsed}
              title="Toggle Sidebar (Ctrl+B)"
              className="p-2 rounded-md hover:bg-police-50 text-police-700 hover:text-police-900 transition border border-transparent hover:border-police-200"
            >
              <PanelLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 flex items-center justify-center bg-white border border-police-200 p-0.5">
              <img
                src="/logo.png"
                alt="Nepal Police Emblem"
                width={40}
                height={40}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-police-950 tracking-tight leading-none">
                  {t('app_title')}
                </span>
                <span className="text-[10px] font-mono font-bold text-police-800 uppercase tracking-wider bg-police-50 px-2 py-0.5 rounded border border-police-200">
                  Nagarik360
                </span>
              </div>
              <p className="text-[11px] font-medium text-zinc-600 mt-1 leading-none">
                {t('app_subtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls: Language Toggle & Active Officer */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label={language === 'ne' ? 'भाषा चयन' : 'Language selector'}
            className="flex items-center bg-police-100 p-0.5 rounded-md border border-police-300 text-xs"
          >
            <button
              type="button"
              onClick={() => setLanguage('ne')}
              aria-pressed={language === 'ne'}
              className={`px-2.5 py-1 rounded text-xs transition ${
                language === 'ne'
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'text-police-900 hover:bg-police-200/70 font-semibold'
              }`}
            >
              नेपाली
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={`px-2.5 py-1 rounded text-xs transition ${
                language === 'en'
                  ? 'bg-police-700 text-white font-bold shadow-xs'
                  : 'text-police-900 hover:bg-police-200/70 font-semibold'
              }`}
            >
              English
            </button>
          </div>

          {/* Active Officer Summary */}
          <div className="flex items-center gap-2 pl-2.5 border-l border-police-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-police-950 leading-tight">
                {language === 'ne' ? user?.full_name_ne || 'प्रहरी कर्मचारी' : user?.full_name_en || 'Police Officer'}
              </div>
              <div className="text-[11px] text-zinc-600 leading-tight">
                {user?.rank_designation || (language === 'ne' ? 'अधिकृत कर्मचारी' : 'Authorized Personnel')}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-police-100 border border-police-300 flex items-center justify-center text-police-700 text-xs font-semibold">
              <User className="w-4 h-4 text-police-700" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
