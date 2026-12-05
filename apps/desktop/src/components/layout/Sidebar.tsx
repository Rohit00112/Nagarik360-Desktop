import React from 'react';
import {
  LayoutDashboard,
  BookOpen,
  UserPlus,
  ClockAlert,
  MessageSquareWarning,
  FileCheck2,
  Search,
  FileText,
  Building2,
  Users,
  BarChart3,
  ShieldAlert,
  Settings,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export type NavTab =
  | 'dashboard'
  | 'visitors'
  | 'new_entry'
  | 'pending_delays'
  | 'grievances'
  | 'corrections'
  | 'ai_intelligence'
  | 'requests'
  | 'departments'
  | 'officers'
  | 'reports'
  | 'audit_logs'
  | 'settings';

export interface NavItem {
  id: NavTab;
  labelEn: string;
  labelNe: string;
  icon: any;
  count?: number;
  visible?: boolean;
}

export interface NavGroup {
  labelEn: string;
  labelNe: string;
  items: NavItem[];
}

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingCount?: number;
  openGrievanceCount?: number;
  pendingCorrectionCount?: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  pendingCount = 0,
  openGrievanceCount = 0,
  pendingCorrectionCount = 0,
  isCollapsed,
}) => {
  const { logout, user, hasPermission } = useAuth();
  const { language, formatNum } = useLanguage();

  const canRegister = hasPermission('can_register_visitor');
  const canViewReports = hasPermission('can_view_reports') || user?.role === 'super_admin';
  const canViewAudit = hasPermission('can_view_audit') || user?.role === 'super_admin';
  const canSeeCorrections =
    hasPermission('can_request_correction') ||
    hasPermission('can_approve_correction') ||
    hasPermission('can_apply_approved_correction');

  const navGroups: NavGroup[] = [
    {
      labelEn: 'CORE OPERATIONS',
      labelNe: 'दैनिक कार्य',
      items: [
        {
          id: 'dashboard',
          labelEn: 'Dashboard',
          labelNe: 'ड्यासबोर्ड',
          icon: LayoutDashboard,
          visible: true,
        },
        {
          id: 'visitors',
          labelEn: 'Visitors Register',
          labelNe: 'नागरिक दर्ता पुस्तिका',
          icon: BookOpen,
          visible: true,
        },
        {
          id: 'new_entry',
          labelEn: 'New Registration',
          labelNe: 'नयाँ दर्ता',
          icon: UserPlus,
          visible: canRegister,
        },
        {
          id: 'pending_delays',
          labelEn: 'Pending & Follow-ups',
          labelNe: 'बाँकी तथा फलो-अप',
          icon: ClockAlert,
          count: pendingCount > 0 ? pendingCount : undefined,
          visible: true,
        },
      ],
    },
    {
      labelEn: 'GRIEVANCES & APPROVALS',
      labelNe: 'गुनासो र स्वीकृति',
      items: [
        {
          id: 'grievances',
          labelEn: 'Grievances & Gist',
          labelNe: 'गुनासो तथा जिस्ट',
          icon: MessageSquareWarning,
          count: openGrievanceCount > 0 ? openGrievanceCount : undefined,
          visible: true,
        },
        {
          id: 'corrections',
          labelEn: 'Correction Approvals',
          labelNe: 'संशोधन स्वीकृति',
          icon: FileCheck2,
          count: pendingCorrectionCount > 0 ? pendingCorrectionCount : undefined,
          visible: canSeeCorrections,
        },
        {
          id: 'ai_intelligence',
          labelEn: 'Precedents & AI',
          labelNe: 'केस नजिर विश्लेषण',
          icon: Search,
          visible: true,
        },
        {
          id: 'requests',
          labelEn: 'Case Files',
          labelNe: 'उजुरी निवेदनहरू',
          icon: FileText,
          visible: true,
        },
      ],
    },
    {
      labelEn: 'GOVERNANCE & ROSTER',
      labelNe: 'संगठन र प्रशासन',
      items: [
        {
          id: 'departments',
          labelEn: 'Branches & Hierarchy',
          labelNe: 'शाखा र कार्यालय संरचना',
          icon: Building2,
          visible: true,
        },
        {
          id: 'officers',
          labelEn: 'Officers & Access',
          labelNe: 'कर्मचारी र अधिकार',
          icon: Users,
          visible: true,
        },
        {
          id: 'reports',
          labelEn: 'Reports & Analytics',
          labelNe: 'कार्यसम्पादन प्रतिवेदन',
          icon: BarChart3,
          visible: canViewReports,
        },
        {
          id: 'audit_logs',
          labelEn: 'Audit Trail',
          labelNe: 'सुरक्षित अडिट लग',
          icon: ShieldAlert,
          visible: canViewAudit,
        },
        {
          id: 'settings',
          labelEn: 'Settings',
          labelNe: 'प्रणाली सेटिङ्स',
          icon: Settings,
          visible: true,
        },
      ],
    },
  ];

  return (
    <aside
      aria-label={language === 'ne' ? 'मुख्य नेभिगेसन' : 'Primary navigation'}
      className={`${
        isCollapsed ? 'w-16' : 'w-56'
      } bg-white text-zinc-800 flex flex-col justify-between shrink-0 select-none border-r border-police-200 transition-all duration-200 ease-in-out relative z-30 font-sans shadow-xs`}
    >
      <nav className="overflow-y-auto py-3 scrollbar-none">
        {navGroups.map((group, gIdx) => {
          const visibleItems = group.items.filter((i) => i.visible !== false);
          if (visibleItems.length === 0) return null;
          return (
            <div key={gIdx} className="mb-4">
              {!isCollapsed ? (
                <div className="px-3.5 py-1">
                  <p className="text-[10px] font-bold text-police-900 uppercase tracking-wider">
                    {language === 'ne' ? group.labelNe : group.labelEn}
                  </p>
                </div>
              ) : (
                <div className="h-px bg-police-100 my-2 mx-3" />
              )}

              <div className="mt-0.5 space-y-0.5 px-2">
                {visibleItems.map((item) => {
                  const active = currentTab === item.id;
                  const Icon = item.icon;
                  const itemLabel = language === 'ne' ? item.labelNe : item.labelEn;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => onSelectTab(item.id)}
                      aria-label={itemLabel}
                      aria-current={active ? 'page' : undefined}
                      title={isCollapsed ? itemLabel : undefined}
                      className={`w-full flex items-center ${
                        isCollapsed ? 'justify-center py-2.5' : 'justify-between px-2.5 py-2'
                      } rounded-md text-xs transition duration-150 group relative ${
                        active
                          ? 'bg-police-700 text-white font-semibold shadow-xs border-l-4 border-gold-400 pl-2'
                          : 'text-zinc-700 hover:text-police-950 hover:bg-police-50 font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon
                          aria-hidden="true"
                          className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-police-600 group-hover:text-police-800'}`}
                        />
                        {!isCollapsed && <span className="truncate">{itemLabel}</span>}
                      </div>

                      {!isCollapsed && item.count !== undefined && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-bold ${
                            active
                              ? 'bg-police-900 text-gold-400'
                              : 'bg-crimson-50 text-crimson-700 border border-crimson-200'
                          }`}
                        >
                          {formatNum(item.count)}
                        </span>
                      )}

                      {isCollapsed && (
                        <div className="hidden group-hover:flex absolute left-full ml-2 z-50 bg-police-950 text-white text-xs font-semibold px-2 py-1 rounded shadow-lg whitespace-nowrap items-center gap-1.5">
                          <span>{itemLabel}</span>
                          {item.count !== undefined && (
                            <span className="text-[10px] bg-police-800 text-gold-400 px-1 rounded font-bold">
                              {formatNum(item.count)}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer User Info & Logout */}
      <div className="p-2 border-t border-police-100 bg-police-50/70">
        {!isCollapsed ? (
          <div className="flex items-center justify-between px-1.5 py-1">
            <div className="truncate pr-1">
              <div className="text-[11px] font-bold text-police-950 truncate">
                {language === 'ne' ? 'नागरिक सहायता' : 'Nagarik360'}
              </div>
              <div className="text-[10px] text-zinc-600 truncate font-medium">
                {user?.office_name || (language === 'ne' ? 'नेपाल प्रहरी' : 'Nepal Police')}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label={language === 'ne' ? 'प्रणालीबाट बाहिरिनुहोस्' : 'Log Out'}
              title={language === 'ne' ? 'प्रणालीबाट बाहिरिनुहोस् (Logout)' : 'Log Out'}
              className="p-1.5 text-zinc-700 hover:text-police-950 hover:bg-police-100 rounded transition shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={logout}
            aria-label={language === 'ne' ? 'प्रणालीबाट बाहिरिनुहोस्' : 'Log Out'}
            title={language === 'ne' ? 'प्रणालीबाट बाहिरिनुहोस् (Logout)' : 'Log Out'}
            className="p-1.5 text-zinc-700 hover:text-police-950 hover:bg-police-100 rounded transition mx-auto block"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </aside>
  );
};
