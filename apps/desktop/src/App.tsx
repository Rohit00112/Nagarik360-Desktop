import React, { useState, useEffect } from 'react';
import { ApiConfigProvider } from './context/ApiConfigContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { WindowHeader } from './components/layout/WindowHeader';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { Visitors } from './pages/Visitors';
import { VisitorRegistration } from './pages/VisitorRegistration';
import { FollowUps } from './pages/FollowUps';
import { AIIntelligence } from './pages/AIIntelligence';
import { Requests } from './pages/Requests';
import { Departments } from './pages/Departments';
import { Officers } from './pages/Officers';
import { Reports } from './pages/Reports';
import { AuditLogs } from './pages/AuditLogs';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';

const MainApp: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Keyboard shortcut Ctrl+B or Cmd+B to toggle sidebar for responsive screen real estate
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-xs font-mono">
        प्रणाली प्रारम्भ हुँदैछ... (Initializing Nagarik360 Desktop)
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
        return <Visitors />;
      case 'new_entry':
        return <VisitorRegistration onNavigate={setCurrentTab} />;
      case 'pending_delays':
        return <FollowUps />;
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
    <div className="flex flex-col h-screen overflow-hidden bg-slate-100">
      <WindowHeader 
        onToggleSidebar={() => setIsSidebarCollapsed(prev => !prev)}
        onToggleSettings={() => setCurrentTab('settings')} 
      />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar 
          currentTab={currentTab} 
          onSelectTab={setCurrentTab} 
          pendingCount={1}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        />
        <main className="flex-1 overflow-y-auto bg-slate-50/70 transition-all duration-300 relative">
          {/* Authentic Nepal Police Emblem Watermark in background */}
          <div 
            className="fixed inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
            aria-hidden="true"
          >
            <img 
              src="/logo.png" 
              alt="" 
              className="w-[520px] h-[520px] max-w-[85vw] max-h-[85vh] object-contain opacity-[0.038] mix-blend-multiply"
            />
          </div>
          <div className="relative z-10 min-h-full">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ApiConfigProvider>
      <AuthProvider>
        <LanguageProvider>
          <MainApp />
        </LanguageProvider>
      </AuthProvider>
    </ApiConfigProvider>
  );
};

export default App;
