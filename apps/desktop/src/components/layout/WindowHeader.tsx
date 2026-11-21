import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiConfig } from '../../context/ApiConfigContext';
import { adToBs, toNepaliDigits } from '../../lib/nepaliDate';
import { UserRole } from '../../lib/types';
import { Shield, Wifi, WifiOff, RefreshCw, PanelLeft, Calendar, User } from 'lucide-react';

interface WindowHeaderProps {
  onToggleSidebar?: () => void;
  onToggleSettings?: () => void;
}

export const WindowHeader: React.FC<WindowHeaderProps> = ({ onToggleSidebar }) => {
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
    <header className="bg-white border-b border-zinc-200 select-none z-30 shrink-0">
      {/* Micro-status top bar */}
      <div className="px-4 py-1.5 flex items-center justify-between text-[11px] border-b border-zinc-100 bg-zinc-50 text-zinc-500">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-zinc-800">नेपाल प्रहरी</span>
          <span className="text-zinc-300">•</span>
          <span>नागरिक सहायता कक्ष (Citizen Assistance Desk)</span>
        </div>

        <div className="flex items-center gap-4 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 text-zinc-600">
            <Calendar className="w-3 h-3 text-zinc-400" />
            <span className="font-medium text-zinc-800">{bsDate.formatted}</span>
            <span className="text-zinc-400">({toNepaliDigits(new Date().toLocaleDateString('ne-NP'))})</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => recheckConnection()}
              title="Click to recheck server"
              className="flex items-center gap-1.5 hover:text-zinc-800 transition"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span className={isOnline ? 'text-zinc-700' : 'text-amber-700'}>
                {isOnline ? 'Server Connected' : 'Offline Mode'}
              </span>
              {isChecking && <RefreshCw className="w-2.5 h-2.5 animate-spin ml-0.5 text-zinc-400" />}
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
              ना
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-zinc-900 tracking-tight leading-none">
                  नागरिक सहायता
                </span>
                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider">
                  Nagarik360
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5 leading-none">
                Police Digital Visitor & Complaint Management
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls: Role Switcher & User Profile */}
        <div className="flex items-center gap-4">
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
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* User Profile */}
          <div className="flex items-center gap-2 pl-3 border-l border-zinc-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-zinc-900 leading-tight">
                {user?.full_name_ne || 'सन्तोष न्यौपाने'}
              </div>
              <div className="text-[10px] text-zinc-500 leading-tight">
                {user?.rank_designation || 'प्रमुख प्रशासकीय अधिकृत'}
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
