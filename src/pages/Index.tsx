import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppProvider } from '@/context/AppContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { Dashboard } from '@/components/Dashboard';
import { ProjectView } from '@/components/ProjectView';
import { SettingsView } from '@/components/SettingsView';
import { AnalyticsView } from '@/components/AnalyticsView';
import { LogsView } from '@/components/LogsView';
import { MeetingsView } from '@/components/MeetingsView';
import { TeamMembersView } from '@/components/TeamMembersView';
import { NotesView } from '@/components/NotesView';
import { NotificationPanel } from '@/components/NotificationPanel';
import { TeamChat } from '@/components/TeamChat';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu } from 'lucide-react';

const Index = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const viewParam = searchParams.get('view');
  const initialView = (viewParam && ['dashboard', 'project', 'settings', 'analytics', 'logs', 'meetings', 'team', 'notes'].includes(viewParam)) 
    ? viewParam as 'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings' | 'team' | 'notes'
    : 'dashboard';
  const [currentView, setCurrentView] = useState<'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings' | 'team' | 'notes'>(initialView);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const handleNavigate = (view: 'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings' | 'team' | 'notes') => {
    setCurrentView(view);
    setMobileMenuOpen(false);
    // Update URL without adding to history
    setSearchParams({ view }, { replace: true });
  };

  // Update view when URL parameter changes
  useEffect(() => {
    if (viewParam && ['dashboard', 'project', 'settings', 'analytics', 'logs', 'meetings', 'team', 'notes'].includes(viewParam)) {
      setCurrentView(viewParam as 'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings' | 'team' | 'notes');
    }
  }, [viewParam]);

  // Scroll to top when view changes
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [currentView]);

  // Resume audio context on first user interaction to enable notification sounds
  useEffect(() => {
    const handleFirstInteraction = () => {
      import('@/lib/sound').then(({ resumeAudioContext }) => {
        resumeAudioContext();
      });
      // Remove listeners after first interaction
      document.removeEventListener('click', handleFirstInteraction);
      document.removeEventListener('touchstart', handleFirstInteraction);
      document.removeEventListener('keydown', handleFirstInteraction);
    };

    document.addEventListener('click', handleFirstInteraction, { once: true });
    document.addEventListener('touchstart', handleFirstInteraction, { once: true });
    document.addEventListener('keydown', handleFirstInteraction, { once: true });

    return () => {
      document.removeEventListener('click', handleFirstInteraction);
      document.removeEventListener('touchstart', handleFirstInteraction);
      document.removeEventListener('keydown', handleFirstInteraction);
    };
  }, []);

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
            {currentView === 'team' && <TeamMembersView />}
            {currentView === 'notes' && <NotesView />}
          </main>
        </div>
        <NotificationPanel 
          isOpen={notificationsOpen} 
          onClose={() => setNotificationsOpen(false)}
          onNavigate={(view) => {
            if (view === 'project') {
              handleNavigate('project');
            }
          }}
        />
        <TeamChat />
      </div>
    </AppProvider>
  );
};

export default Index;
