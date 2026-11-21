import React, { useState, useEffect } from 'react';
import { ApiConfigProvider } from './context/ApiConfigContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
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
      <div className="min-h-screen bg-police-950 flex items-center justify-center text-white text-xs font-mono">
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
    <div className="flex flex-col h-screen overflow-hidden bg-police-50">
      <WindowHeader 
        onToggleSidebar={() => setIsSidebarCollapsed(prev => !prev)}
        onToggleSettings={() => setCurrentTab('settings')} 
      />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar 
          currentTab={currentTab} 
          onSelectTab={setCurrentTab} 
          pendingCount={1}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(prev => !prev)}
        />
        <main className="flex-1 overflow-y-auto bg-police-50/60 transition-all duration-300 relative">
          {/* Authentic Nepal Police Emblem Watermark - visible subtly ("little little") without disturbing text */}
          <div 
            className="fixed inset-0 pointer-events-none select-none flex items-center justify-center z-0 overflow-hidden"
            style={{ left: isSidebarCollapsed ? '4rem' : '14rem', top: '4.5rem' }}
            aria-hidden="true"
          >
            <img 
              src="/logo.png" 
              alt="Nepal Police Watermark" 
              className="w-[460px] h-[460px] max-w-[65vw] max-h-[65vh] object-contain opacity-[0.09] pointer-events-none"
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
