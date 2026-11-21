import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiConfig } from '../../context/ApiConfigContext';
import { adToBs, toNepaliDigits } from '../../lib/nepaliDate';
import { UserRole } from '../../lib/types';
import { Shield, Wifi, WifiOff, RefreshCw } from 'lucide-react';

interface WindowHeaderProps {
  onToggleSettings?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = () => {
  const { user, switchRole } = useAuth();
  const { isOnline, isChecking, recheckConnection } = useApiConfig();
  const bsDate = adToBs(new Date());

  const roles: { key: UserRole; label: string }[] = [
    { key: 'super_admin', label: 'Admin' },
    { key: 'reception_staff', label: 'Reception' },
    { key: 'department_head', label: 'Dept Head' },
    { key: 'department_officer', label: 'Officer' },
  ];

  return (
    <header className="bg-gradient-to-r from-crimson-900 via-crimson-800 to-crimson-900 text-white shadow-md select-none border-b border-crimson-950 z-30">
      {/* Top micro-bar */}
      <div className="px-4 py-1 flex items-center justify-between text-[11px] font-medium border-b border-crimson-800/60 text-crimson-100/90">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white tracking-wide">Government of Nepal | Nepal Police</span>
          <span className="text-crimson-300">|</span>
          <span>नागरिक सहायता कक्ष (Citizen Service & Visitor Management System)</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 bg-crimson-950/40 px-2.5 py-0.5 rounded text-white font-mono text-[11px]">
            <span>{bsDate.formatted}</span>
            <span className="text-crimson-300">({toNepaliDigits(new Date().toLocaleDateString())})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button 
              onClick={() => recheckConnection()}
              title="Click to recheck server connection"
              className="flex items-center gap-1 bg-crimson-950/50 hover:bg-crimson-950 px-2 py-0.5 rounded text-xs transition"
            >
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300 font-medium">Server Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-300 font-medium">Local/Offline</span>
                </>
              )}
              {isChecking && <RefreshCw className="w-2.5 h-2.5 animate-spin ml-1 text-slate-300" />}
            </button>
          </div>
        </div>
      </div>

      {/* Main Bar */}
      <div className="px-4 py-2 flex items-center justify-between">
        {/* Left branding */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center font-bold text-white border border-white/20 text-sm shadow-inner">
            ना.स.
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-wide leading-tight">
              नागरिक सहायता – Nagarik360
            </h1>
            <p className="text-[11px] text-crimson-200 leading-tight">
              Police Citizen Assistance & Digital Ledger System
            </p>
          </div>
        </div>

        {/* Right Controls: Role Switcher & User Profile */}
        <div className="flex items-center gap-4">
          {/* Quick Role Switcher */}
          <div className="flex items-center bg-crimson-950/60 p-1 rounded-lg border border-crimson-700/50 text-xs">
            <span className="text-[11px] text-crimson-200 px-2 font-medium">Role:</span>
            {roles.map((r) => {
              const active = user?.role === r.key;
              return (
                <button
                  key={r.key}
                  onClick={() => switchRole(r.key)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                    active
                      ? 'bg-white text-crimson-900 shadow-sm font-semibold'
                      : 'text-crimson-100 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-2 pl-2 border-l border-crimson-700/70">
            <div className="text-right">
              <div className="text-xs font-semibold text-white leading-tight">
                {user?.full_name_ne || 'सन्तोष न्यौपाने'}
              </div>
              <div className="text-[10px] text-crimson-200 leading-tight">
                {user?.rank_designation || 'प्रमुख प्रशासकीय अधिकृत'}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-crimson-700 border border-white/30 flex items-center justify-center text-white text-xs font-bold shadow">
              <Shield className="w-4 h-4 text-crimson-100" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
