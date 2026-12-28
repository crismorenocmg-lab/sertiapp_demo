import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  ClipboardList,
  FileText,
  ListChecks,
  Server,
  Users,
  Wrench,
} from 'lucide-react';
import { AppShell, type NavItem } from './core/layout/AppShell';
import type { SessionUser } from './core/storage/offline-session';
import { ThemeProvider } from './core/theme/theme.context';
import { ToastProvider } from './core/ui/toast.context';
import { ActivitiesView } from './modules/activities';
import { CalendarView } from './modules/calendar';
import { EquipmentView } from './modules/equipment';
import { RequestsView } from './modules/requests';
import { ServiceReportsView } from './modules/service-reports';
import { TasksView } from './modules/tasks';
import { RackMapWorkspace, ToolsHubView, type ActiveToolId } from './modules/tools';
import {
  AuthProvider,
  LoginView,
  RequireRole,
  UsersManagementView,
  useAuth,
} from './modules/users-roles';

type WorkspaceTab = 'pend' | 'tasks' | 'cal' | 'eq' | 'acta' | 'req' | 'tools' | 'users';

function RoleWorkspace({
  user,
  isOnline,
  isOfflineSession,
  onLogout,
}: {
  user: SessionUser;
  isOnline: boolean;
  isOfflineSession: boolean;
  onLogout: () => void;
}) {
  const defaultTab: WorkspaceTab = user.role === 'CLIENTE' ? 'req' : 'pend';
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(defaultTab);
  const [preselectedActivityId, setPreselectedActivityId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveToolId | null>(null);

  const navItems: NavItem[] = useMemo(() => {
    if (user.role === 'CLIENTE') {
      return [
        {
          id: 'req',
          label: 'Solicitudes',
          icon: <ClipboardList className="w-[22px] h-[22px]" strokeWidth={1.8} />,
        },
        {
          id: 'cal',
          label: 'Calendario',
          icon: <Calendar className="w-[22px] h-[22px]" strokeWidth={1.8} />,
        },
        {
          id: 'eq',
          label: 'Equipos',
          icon: <Server className="w-[22px] h-[22px]" strokeWidth={1.8} />,
        },
        {
          id: 'acta',
          label: 'Actas',
          icon: <FileText className="w-[22px] h-[22px]" strokeWidth={1.8} />,
        },
      ];
    }

    const base: NavItem[] = [
      {
        id: 'pend',
        label: 'Pendientes',
        icon: <ListChecks className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
      {
        id: 'tasks',
        label: 'Tareas',
        icon: <CheckSquare className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
      {
        id: 'cal',
        label: 'Calendario',
        icon: <Calendar className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
      {
        id: 'eq',
        label: 'Equipos',
        icon: <Server className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
      {
        id: 'acta',
        label: 'Actas',
        icon: <FileText className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
      {
        id: 'req',
        label: 'Solicitudes',
        icon: <ClipboardList className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
      {
        id: 'tools',
        label: 'Herramientas',
        icon: <Wrench className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      },
    ];

    if (user.role === 'ADMIN') {
      base.push({
        id: 'users',
        label: 'Usuarios',
        icon: <Users className="w-[22px] h-[22px]" strokeWidth={1.8} />,
      });
    }

    return base;
  }, [user.role]);

  const handleSelectNav = (id: string) => {
    const next = id as WorkspaceTab;
    if (next !== 'acta') {
      setPreselectedActivityId(null);
    }
    setActiveTool(null);
    setActiveTab(next);
  };

  const handleCreateReport = (activityId: string) => {
    setPreselectedActivityId(activityId);
    setActiveTab('acta');
  };

  const isOpsLeader = user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO';
  const canUseOpsTools = isOpsLeader || user.role === 'TECNICO';

  if (
    activeTab === 'tools' &&
    activeTool === 'rackmap' &&
    canUseOpsTools
  ) {
    return (
      <RackMapWorkspace
        user={user}
        isOnline={isOnline}
        onBack={() => setActiveTool(null)}
      />
    );
  }

  return (
    <AppShell
      navItems={navItems}
      activeNavId={activeTab}
      onSelectNav={handleSelectNav}
      user={user}
      isOnline={isOnline}
      isOfflineSession={isOfflineSession}
      pendingSyncCount={0}
      onLogout={onLogout}
    >
      {activeTab === 'pend' && canUseOpsTools && (
        <ActivitiesView
          user={user}
          isOnline={isOnline}
          onCreateReport={handleCreateReport}
          onNavigateToCalendar={isOpsLeader ? () => setActiveTab('cal') : undefined}
        />
      )}

      {activeTab === 'tasks' && canUseOpsTools && (
        <TasksView user={user} isOnline={isOnline} />
      )}

      {activeTab === 'cal' && (
        <CalendarView
          user={user}
          isOnline={isOnline}
          onCreateReport={user.role !== 'CLIENTE' ? handleCreateReport : undefined}
          onNavigateToTasks={canUseOpsTools ? () => setActiveTab('tasks') : undefined}
        />
      )}

      {activeTab === 'eq' && <EquipmentView user={user} isOnline={isOnline} />}

      {activeTab === 'acta' && (
        <ServiceReportsView
          user={user}
          isOnline={isOnline}
          preselectedActivityId={preselectedActivityId}
          onClearPreselected={() => setPreselectedActivityId(null)}
        />
      )}

      {activeTab === 'req' && (
        <RequestsView
          user={user}
          isOnline={isOnline}
          onNavigateToCalendar={() => setActiveTab('cal')}
        />
      )}

      {activeTab === 'tools' && canUseOpsTools && (
        <ToolsHubView onOpenTool={(tool) => setActiveTool(tool)} />
      )}

      {activeTab === 'users' && user.role === 'ADMIN' && (
        <RequireRole roles={['ADMIN']}>
          <UsersManagementView />
        </RequireRole>
      )}
    </AppShell>
  );
}

function AuthenticatedWorkspace() {
  const { user, isLoading, isOnline, isOfflineSession, logout } = useAuth();

  if (isLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center text-sm"
        style={{ background: 'var(--bg)', color: 'var(--muted)' }}
      >
        Cargando sesión de SERTIAPP...
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  return (
    <RoleWorkspace
      key={user.id}
      user={user}
      isOnline={isOnline}
      isOfflineSession={isOfflineSession}
      onLogout={() => void logout()}
    />
  );
}

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AuthenticatedWorkspace />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
