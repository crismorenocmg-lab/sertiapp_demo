import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Smartphone,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { SessionUser, UserRole } from '../storage/offline-session';
import { useTheme } from '../theme/theme.context';

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface AppShellProps {
  navItems: NavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  user: SessionUser;
  isOnline: boolean;
  isOfflineSession: boolean;
  pendingSyncCount: number;
  onLogout: () => void;
  children: ReactNode;
}

const CHROME_INSECURE_ORIGIN_FLAG =
  'chrome://flags/#unsafely-treat-insecure-origin-as-secure';

function getRoleSubtitle(user: SessionUser): string {
  const map: Record<UserRole, string> = {
    ADMIN: 'Administrador',
    LIDER_OPERATIVO: 'Líder Operativo',
    TECNICO: 'Técnico de campo',
    CLIENTE: user.client ? `Cliente · ${user.client.name}` : 'Cliente',
  };
  return map[user.role];
}

export function AppShell({
  navItems,
  activeNavId,
  onSelectNav,
  user,
  isOnline,
  isOfflineSession,
  pendingSyncCount,
  onLogout,
  children,
}: AppShellProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isSecureContext, setIsSecureContext] = useState(true);
  const [swActive, setSwActive] = useState(false);
  const [showPwaModal, setShowPwaModal] = useState(false);
  const [copiedFlag, setCopiedFlag] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standaloneMatch =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setIsStandalone(Boolean(standaloneMatch));
    setIsSecureContext(window.isSecureContext);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          setSwActive(Boolean(reg));
        })
        .catch(() => {
          setSwActive(false);
        });
    } else {
      setSwActive(false);
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) {
      setShowPwaModal(true);
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleCopyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedFlag(true);
      window.setTimeout(() => setCopiedFlag(false), 2000);
    } catch {
      setCopiedFlag(false);
    }
  };

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://192.168.1.14:5173';
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="app-shell">
      {/* Menú lateral en web (>= 900px) */}
      <aside className="side" aria-label="Navegación principal">
        <div className="brand">
          <i className="brand-mark" aria-hidden="true" />
          <span>SERTIAPP</span>
        </div>

        <div className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const isActive = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="side-btn"
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onSelectNav(item.id)}
              >
                <span className="shrink-0 inline-flex items-center">{item.icon}</span>
                <span className="flex-1 truncate">{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      background: isActive ? 'rgba(16,48,59,.16)' : 'rgba(255,255,255,.12)',
                      color: isActive ? 'var(--accent-ink)' : 'var(--side-ink)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="me">
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5 text-[11px] font-semibold">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
              style={{
                background: isOnline ? 'rgba(46, 158, 107, 0.22)' : 'rgba(255, 201, 60, 0.2)',
                color: isOnline ? '#7AE2B3' : '#FFC93C',
              }}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? 'En línea' : 'Sin conexión'}
            </span>

            {pendingSyncCount > 0 && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                style={{
                  background: 'rgba(255, 255, 255, 0.1)',
                  color: 'var(--side-ink)',
                }}
              >
                <RefreshCw className="w-3 h-3" />
                {pendingSyncCount} pend.
              </span>
            )}

            {isOfflineSession && (
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full"
                style={{
                  background: 'rgba(255, 201, 60, 0.2)',
                  color: '#FFC93C',
                }}
              >
                Caché
              </span>
            )}
          </div>

          <p className="font-semibold text-[var(--side-ink)] truncate">{user.fullName}</p>
          <span className="me-role truncate">{getRoleSubtitle(user)}</span>

          <div className="flex items-center gap-1.5 mt-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="side-util-btn"
              title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => (installPrompt && !isStandalone ? void handleInstallApp() : setShowPwaModal(true))}
              className="side-util-btn flex-1"
              title="Estado e instalación PWA"
            >
              {installPrompt && !isStandalone ? (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Instalar</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{isStandalone ? 'PWA' : 'App'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="side-util-btn"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex flex-col">
        {/* Cabecera compacta en celular (< 900px) */}
        <header className="mobile-top">
          <div className="brand" style={{ fontSize: '20px' }}>
            <i className="brand-mark sm" aria-hidden="true" />
            <span>SERTIAPP</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold"
              style={{
                background: isOnline ? 'rgba(46, 158, 107, 0.22)' : 'rgba(255, 201, 60, 0.2)',
                color: isOnline ? '#7AE2B3' : '#FFC93C',
              }}
              title={isOnline ? 'Conectado al servidor' : 'Trabajando sin conexión'}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span className="hidden xs:inline">{isOnline ? 'En línea' : 'Offline'}</span>
              {pendingSyncCount > 0 ? ` · ${pendingSyncCount}` : ''}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="side-util-btn"
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => (installPrompt && !isStandalone ? void handleInstallApp() : setShowPwaModal(true))}
              className="side-util-btn"
              aria-label="Estado PWA"
              title="Estado PWA"
            >
              {installPrompt && !isStandalone ? (
                <Download className="w-3.5 h-3.5" />
              ) : (
                <Smartphone className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="side-util-btn"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        <main className="app-main">{children}</main>
      </div>

      {/* Barra inferior en celular (< 900px) */}
      <nav className="bottom-nav" aria-label="Módulos">
        {navItems.map((item) => {
          const isActive = activeNavId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'true' : undefined}
              onClick={() => onSelectNav(item.id)}
            >
              <span className="nav-ic">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal de Diagnóstico PWA */}
      {showPwaModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Estado PWA">
          <div className="modal-box">
            <div className="modal-head">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5" style={{ color: 'var(--blue)' }} />
                <h2 className="text-base font-bold">Estado de la PWA</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPwaModal(false)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="modal-body space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="panel" style={{ padding: '12px' }}>
                  <p className="font-semibold text-xs uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    Contexto Seguro
                  </p>
                  <p
                    className="mt-1 font-semibold"
                    style={{ color: isSecureContext ? 'var(--green)' : 'var(--accent)' }}
                  >
                    {isSecureContext ? 'Habilitado (HTTPS/Local)' : 'HTTP en IP LAN'}
                  </p>
                </div>

                <div className="panel" style={{ padding: '12px' }}>
                  <p className="font-semibold text-xs uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
                    Service Worker
                  </p>
                  <p
                    className="mt-1 font-semibold"
                    style={{ color: swActive ? 'var(--green)' : 'var(--muted)' }}
                  >
                    {swActive ? 'Registrado y activo' : 'Inactivo en este navegador'}
                  </p>
                </div>
              </div>

              {isStandalone ? (
                <div className="banner success flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--green)' }} />
                  <div>
                    <p className="font-semibold">App instalada (Modo Standalone)</p>
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                      La aplicación se está ejecutando como PWA instalada en este dispositivo.
                    </p>
                  </div>
                </div>
              ) : !isSecureContext ? (
                <div className="banner warn space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Origen HTTP detectado ({currentOrigin})</p>
                      <p className="mt-1 text-xs leading-relaxed">
                        Los navegadores bloquean el Service Worker en direcciones IP por HTTP plano.
                        Para instalarla en Chrome o Edge sin esperar a HTTPS:
                      </p>
                    </div>
                  </div>
                  <p className="text-xs">
                    1. Abre esta ruta en Chrome/Edge (en Edge usa <code>edge://flags</code>):
                  </p>
                  <div className="flex items-center gap-2 p-2 rounded-lg border border-[var(--line)] bg-[var(--bg)]">
                    <code className="flex-1 text-[11px] break-all">{CHROME_INSECURE_ORIGIN_FLAG}</code>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(CHROME_INSECURE_ORIGIN_FLAG)}
                      className="btn sm"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedFlag ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed">
                    2. Agrega <code>{currentOrigin}</code>, selecciona <strong>Enabled</strong> y reinicia el navegador.
                  </p>
                </div>
              ) : (
                <div className="banner info flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">Contexto listo para PWA</p>
                    <p className="mt-1 text-xs">
                      {installPrompt
                        ? 'El navegador permite instalar SERTIAPP ahora mismo.'
                        : 'Puedes instalar desde el menú del navegador ("Instalar SERTIAPP" / "Añadir a pantalla de inicio").'}
                    </p>
                  </div>
                  {installPrompt && (
                    <button
                      type="button"
                      onClick={() => void handleInstallApp()}
                      className="btn sm shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Instalar
                    </button>
                  )}
                </div>
              )}

              <div className="panel" style={{ padding: '12px' }}>
                <p className="font-semibold text-sm">Cuenta activa</p>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  {user.fullName} · {user.email} ({user.role})
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
