import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiConfig } from '../../context/ApiConfigContext';
import { adToBs, toNepaliDigits } from '../../lib/nepaliDate';
import { UserRole } from '../../lib/types';
import { Shield, Wifi, WifiOff, RefreshCw, PanelLeft, Clock, Calendar } from 'lucide-react';

interface WindowHeaderProps {
  onToggleSidebar?: () => void;
  onToggleSettings?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({ onToggleSidebar }) => {
  const { user, switchRole } = useAuth();
  const { isOnline, isChecking, recheckConnection } = useApiConfig();
  const bsDate = adToBs(new Date());

  const roles: { key: UserRole; label: string; fullTitle: string }[] = [
    { key: 'super_admin', label: 'Admin', fullTitle: 'Super Administrator' },
    { key: 'reception_staff', label: 'Reception', fullTitle: 'Nagarik Sahayak Staff' },
    { key: 'department_head', label: 'Dept Head', fullTitle: 'Department Head' },
    { key: 'department_officer', label: 'Officer', fullTitle: 'Investigating Officer' },
  ];

  return (
    <header className="bg-gradient-to-r from-crimson-950 via-crimson-900 to-crimson-950 text-white shadow-md select-none border-b border-crimson-950 z-30">
      {/* Top micro-bar with Government of Nepal Police branding */}
      <div className="px-4 py-1 flex flex-wrap items-center justify-between text-[11px] font-medium border-b border-crimson-800/60 text-crimson-100/90 gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-white tracking-wide">Government of Nepal | Nepal Police</span>
          <span className="text-crimson-400">|</span>
          <span className="truncate">नागरिक सहायता कक्ष (Citizen Service & Visitor Management System)</span>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {/* Accurate Bikram Sambat Date & Gregorian Date */}
          <div className="flex items-center gap-1.5 bg-crimson-950/60 px-2.5 py-0.5 rounded text-white font-mono text-[11px] border border-crimson-800/40">
            <Calendar className="w-3 h-3 text-crimson-300" />
            <span className="font-semibold text-rose-100">{bsDate.formatted}</span>
            <span className="text-crimson-300 font-normal">({toNepaliDigits(new Date().toLocaleDateString('ne-NP'))})</span>
          </div>

          {/* Central Server Online Indicator */}
          <div className="flex items-center gap-1.5">
            <button 
              onClick={() => recheckConnection()}
              title="Click to verify server connection"
              className="flex items-center gap-1.5 bg-crimson-950/60 hover:bg-crimson-950 px-2.5 py-0.5 rounded text-xs transition border border-crimson-800/40"
            >
              {isOnline ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-emerald-300 font-semibold text-[11px]">Server Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-400" />
                  <span className="text-amber-300 font-medium text-[11px]">Local/Offline</span>
                </>
              )}
              {isChecking && <RefreshCw className="w-2.5 h-2.5 animate-spin ml-1 text-slate-300" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Bar */}
      <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        {/* Left Branding & Sidebar Toggle */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              title="Toggle Sidebar Navigation (Ctrl+B)"
              className="p-1.5 rounded-lg bg-crimson-900 hover:bg-crimson-800 text-crimson-100 hover:text-white transition border border-crimson-700/60"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}

          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center font-bold text-white border border-white/20 text-sm shadow-inner shrink-0">
            ना.स.
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-white tracking-wide leading-tight">
                नागरिक सहायता – Nagarik360
              </h1>
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-200 border border-rose-400/30">
                Desktop
              </span>
            </div>
            <p className="text-[11px] text-crimson-200 leading-tight">
              Police Citizen Assistance & Digital Ledger System
            </p>
          </div>
        </div>

        {/* Right Controls: Role Switcher & User Profile */}
        <div className="flex items-center gap-3 ml-auto">
          {/* Quick Role Switcher */}
          <div className="flex items-center bg-crimson-950/70 p-1 rounded-xl border border-crimson-700/60 text-xs shadow-inner">
            <span className="text-[11px] text-crimson-200 px-2 font-semibold">Role:</span>
            <div className="flex items-center gap-1">
              {roles.map((r) => {
                const active = user?.role === r.key;
                return (
                  <button
                    key={r.key}
                    onClick={() => switchRole(r.key)}
                    title={`Switch active role to ${r.fullTitle}`}
                    className={`px-3 py-1 rounded-lg text-xs transition duration-150 ${
                      active
                        ? 'bg-white text-crimson-950 shadow font-bold scale-[1.02]'
                        : 'text-crimson-100 hover:text-white hover:bg-white/10 font-medium'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-2.5 pl-3 border-l border-crimson-800/80">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-white leading-tight">
                {user?.full_name_ne || 'सन्तोष न्यौपाने'}
              </div>
              <div className="text-[10px] text-crimson-200 font-medium leading-tight">
                {user?.rank_designation || 'प्रमुख प्रशासकीय अधिकृत'}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-crimson-800 border border-white/20 flex items-center justify-center text-white text-xs font-bold shadow-md">
              <Shield className="w-4 h-4 text-rose-200" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
