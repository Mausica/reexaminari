import { Archive, FileText, Inbox, Settings, UserRound } from 'lucide-react';
import { AppShell, type NavItem } from './components/AppShell.tsx';
import { DataGate } from './components/DataGate.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Loading, ToastProvider } from './components/ui.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import {
  ReexamDataProvider,
  useReexamData,
} from './context/ReexamDataContext.tsx';
import { RouterProvider, useRouter } from './lib/router.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { StaffReports } from './pages/StaffReports.tsx';
import { StaffSettings } from './pages/StaffSettings.tsx';
import { StudentArea } from './pages/StudentArea.tsx';
import { VerifyPage } from './pages/VerifyPage.tsx';
import { isReexamOpenStatus } from './shared/reexamTemplate.ts';

/** Pages where a student fills in or reads their own report. */
const isReportPath = (path: string) =>
  path === '/reexaminare' ||
  path.startsWith('/reexaminare/nou') ||
  path.startsWith('/reexaminare/raport/');

function Routes() {
  const { user, authReady } = useAuth();
  const { path } = useRouter();

  if (path.startsWith('/verifica')) {
    const code = path.replace(/^\/verifica\/?/, '').trim();
    return (
      <AppShell>
        <VerifyPage initialCode={decodeURIComponent(code)} />
      </AppShell>
    );
  }
  if (!authReady) return <Loading />;
  if (!user) return <AuthPage />;

  // The secretariat can also submit a test report, as a student would.
  const asStudent =
    user.role === 'student' ||
    (user.role === 'secretary' && isReportPath(path));

  return asStudent ? (
    <ReexamDataProvider key="mine" scope="mine">
      <StudentPages path={path} />
    </ReexamDataProvider>
  ) : (
    <ReexamDataProvider key="all" scope="all">
      <StaffPages path={path} />
    </ReexamDataProvider>
  );
}

function useLogout() {
  const { logout } = useAuth();
  const { navigate } = useRouter();
  return () => {
    void logout().then(() => navigate('/'));
  };
}

function StudentPages({ path }: { path: string }) {
  const { user } = useAuth();
  const onLogout = useLogout();
  const isProfile = path === '/student/profil';
  const isStudent = user?.role === 'student';

  const navItems: NavItem[] = isStudent
    ? [
        {
          label: 'Rapoarte',
          href: '/reexaminare',
          Icon: FileText,
          active: !isProfile,
        },
        {
          label: 'Profil',
          href: '/student/profil',
          Icon: UserRound,
          active: isProfile,
        },
      ]
    : [];

  return (
    <AppShell
      navItems={navItems}
      homeHref={isStudent ? '/reexaminare' : '/reexaminare/flux'}
      focused={
        path.startsWith('/reexaminare/nou') ||
        path.startsWith('/reexaminare/raport/')
      }
      onLogout={onLogout}
    >
      <DataGate>
        {/* StudentArea stays mounted so a started draft survives a visit to the profile. */}
        <div hidden={isStudent && isProfile}>
          <StudentArea path={path} />
        </div>
        {isStudent && isProfile && <ProfilePage />}
      </DataGate>
    </AppShell>
  );
}

function StaffPages({ path }: { path: string }) {
  const { user } = useAuth();
  const { reports } = useReexamData();
  const onLogout = useLogout();

  const [, , area = 'flux', detail] = path.split('/');
  const isRegistry = area === 'registru';
  const isSettings = area === 'setari';
  const waiting = reports.filter((r) =>
    user?.role === 'dean'
      ? r.status === 'la_decan'
      : isReexamOpenStatus(r.status)
  ).length;

  const navItems: NavItem[] = [
    {
      label: 'De rezolvat',
      href: '/reexaminare/flux',
      Icon: Inbox,
      active: !isRegistry && !isSettings,
      count: waiting,
    },
    {
      label: 'Registru',
      href: '/reexaminare/registru',
      Icon: Archive,
      active: isRegistry,
    },
    {
      label: 'Setări',
      href: '/reexaminare/setari',
      Icon: Settings,
      active: isSettings,
    },
  ];

  return (
    <AppShell
      navItems={navItems}
      homeHref="/reexaminare/flux"
      focused={Boolean(detail)}
      onLogout={onLogout}
    >
      <DataGate>
        {isSettings ? (
          <StaffSettings section={detail} />
        ) : isRegistry ? (
          <StaffReports key="registru" mode="registru" reportId={detail} />
        ) : (
          <StaffReports
            key="flux"
            mode="flux"
            reportId={area === 'flux' ? detail : undefined}
          />
        )}
      </DataGate>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RouterProvider>
        <ToastProvider>
          <AuthProvider>
            <Routes />
          </AuthProvider>
        </ToastProvider>
      </RouterProvider>
    </ErrorBoundary>
  );
}
