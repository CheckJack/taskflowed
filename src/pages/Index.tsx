import { useState } from 'react';
import { AppProvider } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Dashboard } from '@/components/Dashboard';
import { ProjectView } from '@/components/ProjectView';
import { SettingsView } from '@/components/SettingsView';
import { AnalyticsView } from '@/components/AnalyticsView';
import { NotificationPanel } from '@/components/NotificationPanel';
import { TeamChat } from '@/components/TeamChat';

const Index = () => {
  const [currentView, setCurrentView] = useState<'dashboard' | 'project' | 'settings' | 'analytics'>('dashboard');
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const handleNavigate = (view: 'dashboard' | 'project' | 'settings' | 'analytics') => {
    setCurrentView(view);
  };

  return (
    <AppProvider>
      <div className="flex h-screen bg-background overflow-hidden">
        <Sidebar 
          onNavigate={handleNavigate} 
          onOpenNotifications={() => setNotificationsOpen(true)}
          currentView={currentView} 
        />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto">
            {currentView === 'dashboard' && <Dashboard />}
            {currentView === 'project' && <ProjectView />}
            {currentView === 'settings' && <SettingsView onBack={() => setCurrentView('dashboard')} />}
            {currentView === 'analytics' && <AnalyticsView />}
          </main>
        </div>
        <NotificationPanel 
          isOpen={notificationsOpen} 
          onClose={() => setNotificationsOpen(false)} 
        />
        <TeamChat />
      </div>
    </AppProvider>
  );
};

export default Index;
