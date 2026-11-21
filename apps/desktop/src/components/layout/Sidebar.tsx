import React from 'react';
import { 
  LayoutDashboard, 
  BookOpen, 
  UserPlus, 
  ClockAlert, 
  Sparkles, 
  FileText, 
  Building2, 
  Users, 
  BarChart3, 
  ShieldAlert, 
  Settings, 
  LogOut,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type NavTab = 
  | 'dashboard'
  | 'visitors'
  | 'new_entry'
  | 'pending_delays'
  | 'ai_intelligence'
  | 'requests'
  | 'departments'
  | 'officers'
  | 'reports'
  | 'audit_logs'
  | 'settings';

export interface NavItem {
  id: NavTab;
  label: string;
  labelNe: string;
  icon: any;
  count?: number;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  pendingCount?: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  currentTab, 
  onSelectTab, 
  pendingCount = 1,
  isCollapsed,
  onToggleCollapse
}) => {
  const { logout, user } = useAuth();

  const navGroups: NavGroup[] = [
    {
      label: 'दैनिक कार्य (Core)',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          labelNe: 'ड्यासबोर्ड',
          icon: LayoutDashboard,
        },
        {
          id: 'visitors',
          label: 'Visitors Register',
          labelNe: 'दर्ता पुस्तिका (१४ स्तम्भ)',
          icon: BookOpen,
        },
        {
          id: 'new_entry',
          label: 'New Entry',
          labelNe: 'नयाँ दर्ता',
          icon: UserPlus,
        },
        {
          id: 'pending_delays',
          label: 'Pending & Delays',
          labelNe: 'बाँकी तथा फलो-अप',
          icon: ClockAlert,
          count: pendingCount > 0 ? pendingCount : undefined
        },
      ]
    },
    {
      label: 'अनुसन्धान र उजुरी (Cases)',
      items: [
        {
          id: 'ai_intelligence',
          label: 'AI Precedents',
          labelNe: 'नजिर विश्लेषण',
          icon: Sparkles,
        },
        {
          id: 'requests',
          label: 'Case Files',
          labelNe: 'उजुरी निवेदनहरू',
          icon: FileText
        }
      ]
    },
    {
      label: 'संगठन र अडिट (System)',
      items: [
        {
          id: 'departments',
          label: 'Departments',
          labelNe: 'शाखाहरू',
          icon: Building2
        },
        {
          id: 'officers',
          label: 'Officer Roster',
          labelNe: 'अधिकृत रोष्टर',
          icon: Users
        },
        {
          id: 'reports',
          label: 'Reports',
          labelNe: 'प्रतिवेदन',
          icon: BarChart3
        },
        {
          id: 'audit_logs',
          label: 'Audit Trail',
          labelNe: 'अडिट लग',
          icon: ShieldAlert
        },
        {
          id: 'settings',
          label: 'Settings',
          labelNe: 'सेटिङ्स',
          icon: Settings
        }
      ]
    }
  ];

  return (
    <aside 
      className={`${
        isCollapsed ? 'w-16' : 'w-56'
      } bg-white text-zinc-700 flex flex-col justify-between shrink-0 select-none border-r border-zinc-200 transition-all duration-200 ease-in-out relative z-20`}
    >
      <div className="overflow-y-auto py-3 scrollbar-none">
        {navGroups.map((group, gIdx) => (
          <div key={gIdx} className="mb-4">
            {!isCollapsed ? (
              <div className="px-3.5 py-1">
                <p className="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider">
                  {group.label}
                </p>
              </div>
            ) : (
              <div className="h-px bg-zinc-100 my-2 mx-3" />
            )}

            <div className="mt-0.5 space-y-0.5 px-2">
              {group.items.map((item) => {
                const active = currentTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    title={isCollapsed ? `${item.label} (${item.labelNe})` : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center py-2' : 'justify-between px-2.5 py-1.5'
                    } rounded-md text-xs transition duration-150 group relative ${
                      active
                        ? 'bg-zinc-900 text-white font-medium shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-800'}`} />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </div>

                    {!isCollapsed && item.count !== undefined && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-semibold ${
                        active ? 'bg-zinc-700 text-white' : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {item.count}
                      </span>
                    )}

                    {/* Tooltip in collapsed mode */}
                    {isCollapsed && (
                      <div className="hidden group-hover:flex absolute left-full ml-2 z-50 bg-zinc-900 text-white text-xs font-medium px-2 py-1 rounded shadow-lg whitespace-nowrap items-center gap-1.5">
                        <span>{item.label}</span>
                        {item.count !== undefined && (
                          <span className="text-[10px] bg-zinc-700 px-1 rounded text-zinc-300">
                            {item.count}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer User Info & Logout */}
      <div className="p-2 border-t border-zinc-100 bg-zinc-50">
        {!isCollapsed ? (
          <div className="flex items-center justify-between px-1.5 py-1">
            <div className="truncate pr-1">
              <div className="text-[11px] font-medium text-zinc-800 truncate">
                Nagarik360 v2.0
              </div>
              <div className="text-[10px] text-zinc-600 truncate">
                {user?.department_name || 'Police Head Office'}
              </div>
            </div>
            <button
              onClick={logout}
              title="Log Out"
              className="p-1 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200 rounded transition shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={logout}
            title="Log Out"
            className="p-1.5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200 rounded transition mx-auto block"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </aside>
  );
};
