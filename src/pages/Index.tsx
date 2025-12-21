import { useState, useRef, useEffect } from 'react';
import { AppProvider } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Dashboard } from '@/components/Dashboard';
import { ProjectView } from '@/components/ProjectView';
import { SettingsView } from '@/components/SettingsView';
import { AnalyticsView } from '@/components/AnalyticsView';
import { LogsView } from '@/components/LogsView';
import { MeetingsView } from '@/components/MeetingsView';
import { NotificationPanel } from '@/components/NotificationPanel';
import { TeamChat } from '@/components/TeamChat';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';

const Index = () => {
  const [currentView, setCurrentView] = useState<'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings'>('dashboard');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const handleNavigate = (view: 'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings') => {
    setCurrentView(view);
    setMobileMenuOpen(false);
  };

  // Scroll to top when view changes
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [currentView]);

  return (
    <AppProvider>
      <div className="flex h-screen bg-background overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block">
          <Sidebar 
            onNavigate={handleNavigate} 
            onOpenNotifications={() => setNotificationsOpen(true)}
            currentView={currentView} 
          />
        </div>

        {/* Mobile Sidebar */}
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetContent side="left" className="p-0 w-72">
            <Sidebar 
              onNavigate={handleNavigate} 
              onOpenNotifications={() => {
                setNotificationsOpen(true);
                setMobileMenuOpen(false);
              }}
              currentView={currentView}
              isMobile
            />
          </SheetContent>
        </Sheet>

        <div className="flex-1 flex flex-col overflow-hidden">
          <Header 
            onMenuClick={() => setMobileMenuOpen(true)}
          />
          <main ref={mainRef} className="flex-1 overflow-y-auto">
            {currentView === 'dashboard' && <Dashboard />}
            {currentView === 'project' && <ProjectView />}
            {currentView === 'settings' && <SettingsView onBack={() => setCurrentView('dashboard')} />}
            {currentView === 'analytics' && <AnalyticsView />}
            {currentView === 'logs' && <LogsView />}
            {currentView === 'meetings' && <MeetingsView />}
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
