import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../auth.context';
import type { UserRole } from '../auth.types';

interface RequireRoleProps {
  roles: UserRole[];
  children: ReactNode;
  fallback?: ReactNode;
}

export function RequireRole({ roles, children, fallback }: RequireRoleProps) {
  const { user, hasRole } = useAuth();

  if (!user || !hasRole(...roles)) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="banner error flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--red)' }} />
        <div>
          <h3 className="text-sm font-bold">Acceso restringido</h3>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            Tu rol actual ({user?.role ?? 'SIN SESIÓN'}) no tiene permisos para visualizar esta
            sección.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
