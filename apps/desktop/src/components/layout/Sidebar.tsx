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
  badge?: string;
  badgeColor?: string;
  dot?: boolean;
}

export interface NavGroup {
  label: string;
  sublabel: string;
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
      label: 'WORKING SECTION',
      sublabel: 'Central Administration Desk',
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
          labelNe: 'नागरिक दर्ता पुस्तिका',
          icon: BookOpen,
          badge: '14 COLS',
          badgeColor: 'bg-crimson-800 text-white'
        },
        {
          id: 'new_entry',
          label: 'New Register Entry',
          labelNe: 'नयाँ दर्ता',
          icon: UserPlus,
          badge: 'NEW',
          badgeColor: 'bg-rose-500 text-white'
        },
        {
          id: 'pending_delays',
          label: 'Pending & Follow-ups',
          labelNe: 'बाँकी तथा फलो-अप',
          icon: ClockAlert,
          badge: pendingCount > 0 ? String(pendingCount) : undefined,
          badgeColor: 'bg-amber-500 text-white'
        },
      ]
    },
    {
      label: 'INTELLIGENCE & CASES',
      sublabel: 'Semantic Matching',
      items: [
        {
          id: 'ai_intelligence',
          label: 'AI Semantic Intelligence',
          labelNe: 'ए.आई. सिफारिस',
          icon: Sparkles,
          dot: true
        },
        {
          id: 'requests',
          label: 'Case Complaints & Requests',
          labelNe: 'उजुरी / निवेदनहरू',
          icon: FileText
        }
      ]
    },
    {
      label: 'ORGANIZATION & AUDIT',
      sublabel: 'Roster & Security Trail',
      items: [
        {
          id: 'departments',
          label: 'Departments & Officers',
          labelNe: 'प्रहरी शाखाहरू',
          icon: Building2
        },
        {
          id: 'officers',
          label: 'Officer Directory',
          labelNe: 'प्रहरी अधिकृत रोष्टर',
          icon: Users
        },
        {
          id: 'reports',
          label: 'Administrative Reports',
          labelNe: 'प्रशासनिक प्रतिवेदन',
          icon: BarChart3
        },
        {
          id: 'audit_logs',
          label: 'Audit Logs',
          labelNe: 'सुरक्षित अडिट लग',
          icon: ShieldAlert
        },
        {
          id: 'settings',
          label: 'Desktop Settings',
          labelNe: 'डेस्कटप सेटिङ्स',
          icon: Settings
        }
      ]
    }
  ];

  return (
    <aside 
      className={`${
        isCollapsed ? 'w-18' : 'w-64'
      } bg-slate-900 text-slate-300 flex flex-col justify-between shrink-0 select-none border-r border-slate-800 transition-all duration-300 ease-in-out relative z-20`}
    >
      {/* Collapse/Expand Toggle Button on Sidebar Border */}
      <button
        onClick={onToggleCollapse}
        title={isCollapsed ? 'Expand Sidebar (Ctrl+B)' : 'Collapse Sidebar (Ctrl+B)'}
        className="absolute -right-3 top-16 bg-slate-800 hover:bg-crimson-800 text-slate-300 hover:text-white p-1 rounded-full border border-slate-700 shadow-md transition z-30"
      >
        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      <div className="overflow-y-auto py-3 scrollbar-none">
        {navGroups.map((group, gIdx) => (
          <div key={gIdx} className="mb-4">
            {!isCollapsed ? (
              <div className="px-4 py-1">
                <p className="text-[10px] font-bold text-slate-400 tracking-wider">
                  {group.label}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {group.sublabel}
                </p>
              </div>
            ) : (
              <div className="h-px bg-slate-800 my-2 mx-3" />
            )}

            <div className={`mt-1 space-y-0.5 ${isCollapsed ? 'px-2' : 'px-2'}`}>
              {group.items.map((item) => {
                const active = currentTab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    title={isCollapsed ? `${item.label} (${item.labelNe})` : undefined}
                    className={`w-full flex items-center ${
                      isCollapsed ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                    } rounded-lg text-xs font-medium transition group relative ${
                      active
                        ? 'bg-crimson-800 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />
                      {!isCollapsed && <span className="truncate">{item.label}</span>}
                    </div>

                    {!isCollapsed && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.badge && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight ${item.badgeColor}`}>
                            {item.badge}
                          </span>
                        )}
                        {item.dot && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        )}
                      </div>
                    )}

                    {/* Collapsed mode floating indicator dot */}
                    {isCollapsed && item.dot && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    )}

                    {/* Floating Tooltip in Collapsed Mode */}
                    {isCollapsed && (
                      <div className="hidden group-hover:flex absolute left-full ml-2 z-50 bg-slate-900 text-white text-xs font-semibold px-2.5 py-1.5 rounded-md shadow-xl border border-slate-700 whitespace-nowrap items-center gap-2">
                        <span>{item.label}</span>
                        {item.badge && (
                          <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${item.badgeColor}`}>
                            {item.badge}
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

      {/* Footer Info & Logout */}
      <div className={`p-3 border-t border-slate-800 bg-slate-950/60 ${isCollapsed ? 'text-center' : ''}`}>
        {!isCollapsed ? (
          <div className="flex items-center justify-between">
            <div className="truncate pr-2">
              <div className="text-[11px] font-semibold text-slate-300 truncate">
                Nagarik Sahayata v2.0
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {user?.department_name || 'Police Head Office'}
              </div>
            </div>
            <button
              onClick={logout}
              title="Log Out"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={logout}
            title="Log Out"
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition mx-auto block"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
