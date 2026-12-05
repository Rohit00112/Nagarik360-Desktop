import React, { useState, useEffect } from 'react';
import { ApiConfigProvider, useApiConfig } from './context/ApiConfigContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { StationConfigProvider } from './context/StationConfigContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Modal } from './components/common/Modal';
import { WindowHeader } from './components/layout/WindowHeader';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { Visitors } from './pages/Visitors';
import { VisitorRegistration } from './pages/VisitorRegistration';
import { FollowUps } from './pages/FollowUps';
import { Grievances } from './pages/Grievances';
import { Corrections } from './pages/Corrections';
import { AIIntelligence } from './pages/AIIntelligence';
import { Requests } from './pages/Requests';
import { Departments } from './pages/Departments';
import { Officers } from './pages/Officers';
import { Reports } from './pages/Reports';
import { AuditLogs } from './pages/AuditLogs';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';
import { fetchBadgeCounts, changeOwnPassword } from './lib/api';
import { getCurrentDateBsFormatted } from './lib/nepaliDate';

const MainApp: React.FC = () => {
  const { isAuthenticated, isLoading, user, token, updateSession, hasPermission } = useAuth();
  const { isOnline, recheckConnection } = useApiConfig();
  const { language } = useLanguage();
  const { showToast } = useToast();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [badgeCounts, setBadgeCounts] = useState({
    pendingFollowups: 0,
    openGrievances: 0,
    pendingCorrections: 0,
    overdueCases: 0,
    dueTodayFollowups: 0,
  });

  // First-login mandatory password update state
  const [forcePwdModal, setForcePwdModal] = useState(false);
  const [currPwd, setCurrPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    setForcePwdModal(Boolean(user?.must_change_password));
  }, [user?.must_change_password, user?.id]);

  // Global desk keyboard shortcuts: Ctrl/Cmd+B (sidebar), Ctrl/Cmd+N (new registration), Ctrl/Cmd+K (visitors ledger)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      } else if (key === 'n' && isAuthenticated && hasPermission('can_register_visitor')) {
        e.preventDefault();
        setCurrentTab('new_entry');
      } else if (key === 'k' && isAuthenticated) {
        e.preventDefault();
        setCurrentTab('visitors');
      } else if (key === ',' && isAuthenticated) {
        e.preventDefault();
        setCurrentTab('settings');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthenticated, hasPermission]);

  // Lightweight SQL COUNT badge polling instead of full-dataset fetches
  useEffect(() => {
    if (!isAuthenticated || user?.must_change_password) return;
    let active = true;
    const refreshCounts = async () => {
      const counts = await fetchBadgeCounts(getCurrentDateBsFormatted());
      if (!active || !counts) return;
      setBadgeCounts({
        pendingFollowups: counts.pending_followups,
        openGrievances: counts.open_grievances,
        pendingCorrections: counts.pending_corrections,
        overdueCases: counts.overdue_cases,
        dueTodayFollowups: counts.due_today_followups,
      });
    };
    refreshCounts();
    return () => {
      active = false;
    };
  }, [isAuthenticated, user?.username, user?.must_change_password, currentTab]);

  const handleForcedPasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      const res = await changeOwnPassword(currPwd, nextPwd);
      if (res?.user) {
        updateSession(res.access_token || token || '', res.user);
      }
      setForcePwdModal(false);
      setCurrPwd('');
      setNextPwd('');
      showToast(
        language === 'ne' ? 'पासवर्ड सफलतापूर्वक परिवर्तन गरियो।' : 'Password updated successfully.',
        'success'
      );
    } catch (err: any) {
      showToast(err.message || 'Could not update password', 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-police-950 flex items-center justify-center text-white text-xs font-sans">
        प्रणाली प्रारम्भ हुँदैछ...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <Dashboard onNavigate={setCurrentTab} />;
      case 'visitors':
        return <Visitors onNavigate={setCurrentTab} />;
      case 'new_entry':
        return <VisitorRegistration onNavigate={setCurrentTab} />;
      case 'pending_delays':
        return <FollowUps />;
      case 'grievances':
        return <Grievances />;
      case 'corrections':
        return <Corrections />;
      case 'ai_intelligence':
        return <AIIntelligence />;
      case 'requests':
        return <Requests />;
      case 'departments':
        return <Departments />;
      case 'officers':
        return <Officers />;
      case 'reports':
        return <Reports />;
      case 'audit_logs':
        return <AuditLogs />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard onNavigate={setCurrentTab} />;
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-police-50">
      <WindowHeader
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSettings={() => setCurrentTab('settings')}
      />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          pendingCount={badgeCounts.pendingFollowups}
          openGrievanceCount={badgeCounts.openGrievances}
          pendingCorrectionCount={badgeCounts.pendingCorrections}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        {/* Stationary Central Nepal Police Security Watermark */}
        <div
          className="fixed pointer-events-none select-none flex items-center justify-center z-20 overflow-hidden no-print"
          style={{
            top: '4rem',
            left: isSidebarCollapsed ? '4rem' : '14rem',
            right: 0,
            bottom: 0,
          }}
          aria-hidden="true"
        >
          <img
            src="/logo.png"
            alt=""
            width={440}
            height={440}
            className="w-[440px] h-[440px] max-w-[55vw] max-h-[55vh] object-contain opacity-[0.05] pointer-events-none"
          />
        </div>

        <main className="flex-1 overflow-y-auto bg-police-50/60 transition-all duration-300 relative min-h-full">
          {!isOnline && (
            <div
              role="alert"
              className="mx-6 mt-4 px-4 py-2.5 bg-crimson-50 border border-crimson-300 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-crimson-900 no-print"
            >
              <span className="font-semibold">
                {language === 'ne'
                  ? 'केन्द्रीय सर्भरसँग जडान विच्छेद भएको छ। कृपया पुनः जाँच गर्नुहोस् वा प्रणाली प्रशासकलाई सम्पर्क गर्नुहोस्।'
                  : 'Connection to the central server is temporarily unavailable. Please retry or contact your administrator.'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={recheckConnection}
                  className="px-2.5 py-1 rounded bg-white border border-crimson-300 hover:bg-crimson-100 font-semibold"
                >
                  {language === 'ne' ? 'पुनः जाँच' : 'Retry'}
                </button>
              </div>
            </div>
          )}
          {renderContent()}
        </main>
      </div>

      {/* First-Login Mandatory Password Change Dialog */}
      <Modal
        open={forcePwdModal}
        onClose={() => {}}
        title={language === 'ne' ? 'नयाँ पासवर्ड सेट गर्नुहोस्' : 'Update Temporary Password'}
        subtitle={
          language === 'ne'
            ? 'सुरक्षाका लागि पहिलो पटक प्रवेश गर्दा आफ्नो अस्थायी पासवर्ड परिवर्तन गर्नुहोस्।'
            : 'For security, please replace your temporary password before continuing.'
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleForcedPasswordUpdate} className="p-5 space-y-3.5 text-xs">
          <div>
            <label htmlFor="force-curr-pwd" className="block font-medium text-zinc-700 mb-1">
              {language === 'ne' ? 'हालको पासवर्ड' : 'Current Password'}
            </label>
            <input
              id="force-curr-pwd"
              type="password"
              required
              value={currPwd}
              onChange={(e) => setCurrPwd(e.target.value)}
              className="w-full border border-zinc-300 rounded px-3 py-2 bg-zinc-50 text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="force-next-pwd" className="block font-medium text-zinc-700 mb-1">
              {language === 'ne' ? 'नयाँ पासवर्ड (कम्तीमा ८ अक्षर)' : 'New Password (minimum 8 characters)'}
            </label>
            <input
              id="force-next-pwd"
              type="password"
              required
              minLength={8}
              value={nextPwd}
              onChange={(e) => setNextPwd(e.target.value)}
              className="w-full border border-zinc-300 rounded px-3 py-2 bg-zinc-50 text-zinc-900"
            />
          </div>
          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingPwd}
              className="px-4 py-2 rounded bg-police-700 hover:bg-police-800 text-white font-semibold"
            >
              {savingPwd
                ? language === 'ne'
                  ? 'सुरक्षित हुँदैछ...'
                  : 'Updating...'
                : language === 'ne'
                ? 'पासवर्ड परिवर्तन गर्नुहोस्'
                : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ApiConfigProvider>
        <AuthProvider>
          <LanguageProvider>
            <ToastProvider>
              <StationConfigProvider>
                <MainApp />
              </StationConfigProvider>
            </ToastProvider>
          </LanguageProvider>
        </AuthProvider>
      </ApiConfigProvider>
    </ErrorBoundary>
  );
};

export default App;
