import { useRef, useState, type FormEvent } from 'react';
import { Lock, Mail, Moon, RotateCcw, Sun, Wifi, WifiOff } from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import { resetDemoDb } from '../../../core/api/mock-db';
import { useTheme } from '../../../core/theme/theme.context';
import { useToast } from '../../../core/ui/toast.context';
import { useAuth } from '../auth.context';

const DEV_QUICK_ACCOUNTS = [
  { label: 'Admin', email: 'admin@sertic.lan', role: 'ADMIN' },
  { label: 'Líder Operativo', email: 'lider@sertic.demo', role: 'LIDER_OPERATIVO' },
  { label: 'Técnico', email: 'tecnico@sertic.lan', role: 'TECNICO' },
  { label: 'Cliente', email: 'cliente@sertic.lan', role: 'CLIENTE' },
] as const;

export function LoginView() {
  const { login, isOnline } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [email, setEmail] = useState('admin@sertic.lan');
  const [password, setPassword] = useState('demo1234');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    setSubmitting(true);
    try {
      await login(email.trim(), password || 'demo1234');
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('No fue posible iniciar la sesión demo.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFillAndLogin = async (accountEmail: string) => {
    setEmail(accountEmail);
    setPassword('demo1234');
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await login(accountEmail, 'demo1234');
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetDemo = () => {
    resetDemoDb();
    showToast('Datos demo restaurados en LocalStorage');
  };

  const isDark = resolvedTheme === 'dark';

  return (
    <div
      className="min-h-screen flex flex-col justify-center px-4 py-8"
      style={{ background: 'var(--bg)', color: 'var(--ink)' }}
    >
      <div className="max-w-md w-full mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="brand">
            <i className="brand-mark" aria-hidden="true" />
            <span>SERTIAPP</span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="tag"
              style={{
                background: 'rgba(46, 158, 107, 0.16)',
                color: 'var(--green)',
                borderColor: 'var(--green)',
              }}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              Modo Demo LocalStorage
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              className="btn-icon"
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={isDark ? 'Modo claro' : 'Modo oscuro'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="panel overflow-hidden" style={{ padding: 0 }}>
          <div
            style={{
              height: '6px',
              background:
                'repeating-linear-gradient(-45deg, var(--accent) 0 8px, var(--stripe-dark) 8px 16px)',
            }}
          />

          <div className="p-6 sm:p-7">
            <h1 className="text-2xl font-extrabold tracking-tight">Iniciar sesión</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
              Explora SERTIAPP. Todos los cambios que realices se guardan automáticamente en el LocalStorage de tu navegador.
            </p>

            {errorMessage && <div className="banner error mt-4">{errorMessage}</div>}

            <div className="mt-5 pb-4 border-b border-[var(--line)]">
              <div className="flex items-center justify-between mb-2.5">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--muted)' }}
                >
                  Ingresar en 1 clic como:
                </p>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--blue)' }}
                  title="Restablecer todos los datos de prueba en LocalStorage"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reiniciar datos
                </button>
              </div>
              <div className="chips" style={{ marginBottom: 0 }}>
                {DEV_QUICK_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    disabled={submitting}
                    aria-pressed={email === acc.email}
                    onClick={() => void handleQuickFillAndLogin(acc.email)}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="form-grid mt-5">
              <label htmlFor="login-email" className="field-label">
                <span>Correo electrónico</span>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--muted)' }}
                  />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@sertic.lan"
                    className="field-input"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>
              </label>

              <label htmlFor="login-password" className="field-label">
                <span>Contraseña (cualquiera en modo demo)</span>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--muted)' }}
                  />
                  <input
                    ref={passwordInputRef}
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="field-input"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>
              </label>

              <button type="submit" disabled={submitting} className="btn w-full">
                {submitting ? 'Ingresando...' : 'Ingresar a SERTIAPP'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
