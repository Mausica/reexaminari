import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { TopBar, type NavItem } from './components/TopBar.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ReexamStudentPortal } from './pages/ReexamStudentPortal.tsx';
import { ReexamWorkflowConsole } from './pages/ReexamWorkflowConsole.tsx';
import { StudentPortal } from './pages/StudentPortal.tsx';
import { VerifyPage } from './pages/VerifyPage.tsx';

function useSpaPath(): [string, (to: string) => void] {
  const [path, setPath] = useState<string>(
    () => window.location.pathname || '/'
  );

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return [path, navigate];
}

function AppShell() {
  const { user, authReady, logout } = useAuth();
  const [path, navigate] = useSpaPath();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  let navItems: NavItem[] = [];
  if (!user) {
    navItems = [{ id: 'auth', label: 'Conectare', href: '/' }];
  } else if (user.role === 'student') {
    navItems = [
      { id: 'reexaminare', label: 'Reexaminare (Anexa 1)', href: '/reexaminare' },
      { id: 'profil', label: 'Profil', href: '/student/profil' },
    ];
  } else if (user.role === 'dean') {
    navItems = [
      { id: 'reexam_flux', label: 'Reexaminare (Anexa 1)', href: '/reexaminare/flux' },
    ];
  } else {
    navItems = [
      { id: 'reexam_flux', label: 'Flux Reexaminare', href: '/reexaminare/flux' },
      { id: 'reexam_std', label: 'Depune Anexa 1 (test)', href: '/reexaminare' },
    ];
  }

  const handleNav = (href: string) => {
    navigate(href);
  };

  if (path.startsWith('/verifica')) {
    const code = path.replace(/^\/verifica\/?/, '').trim();
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <TopBar
          user={user}
          navItems={navItems}
          activeRoute="/verifica"
          onNavigate={handleNav}
          onLogout={() => void handleLogout()}
        />
        <div className="flex-1">
          <VerifyPage initialCode={decodeURIComponent(code)} />
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Se încarcă...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <TopBar
          user={null}
          navItems={navItems}
          activeRoute="/"
          onNavigate={handleNav}
          onLogout={() => void handleLogout()}
        />
        <div className="flex-1">
          <AuthPage />
        </div>
      </div>
    );
  }

  if (user.role === 'student') {
    const isProfile = path === '/student/profil';
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <TopBar
          user={user}
          navItems={navItems}
          activeRoute={isProfile ? '/student/profil' : '/reexaminare'}
          onNavigate={handleNav}
          onLogout={() => void handleLogout()}
        />
        <div className="flex-1">
          {isProfile ? (
            <StudentPortal
              section="profil"
              onSectionChange={() => navigate('/reexaminare')}
            />
          ) : (
            <ReexamStudentPortal />
          )}
        </div>
      </div>
    );
  }

  if (user.role === 'dean') {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <TopBar
          user={user}
          navItems={navItems}
          activeRoute="/reexaminare/flux"
          onNavigate={handleNav}
          onLogout={() => void handleLogout()}
        />
        <div className="flex-1">
          <ReexamWorkflowConsole />
        </div>
      </div>
    );
  }

  const isReexamStd = path === '/reexaminare';
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <TopBar
        user={user}
        navItems={navItems}
        activeRoute={isReexamStd ? '/reexaminare' : '/reexaminare/flux'}
        onNavigate={handleNav}
        onLogout={() => void handleLogout()}
      />
      <div className="flex-1">
        {isReexamStd ? <ReexamStudentPortal /> : <ReexamWorkflowConsole />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}

