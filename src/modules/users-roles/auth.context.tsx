import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, setAuthToken } from '../../core/api/http-client';
import {
  clearOfflineSession,
  loadOfflineSession,
  saveOfflineSession,
  type SessionUser,
  type UserRole,
} from '../../core/storage/offline-session';
import { usersRolesApi } from './auth.service';

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  isOnline: boolean;
  isOfflineSession: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [isOfflineSession, setIsOfflineSession] = useState(false);

  const applyLogout = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    setIsOfflineSession(false);
    await clearOfflineSession();
  }, []);

  const verifyWithServer = useCallback(async () => {
    const cached = await loadOfflineSession();
    if (!cached) return;

    setAuthToken(cached.accessToken);

    try {
      const response = await usersRolesApi.verifyOfflineSession();
      const refreshedUser = response.user;
      const nextExpiresAt = response.expiresAt || cached.expiresAt;
      await saveOfflineSession({
        accessToken: cached.accessToken,
        expiresAt: nextExpiresAt,
        user: refreshedUser,
        lastVerifiedAt: response.verifiedAt,
      });
      setUser(refreshedUser);
      setIsOfflineSession(false);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        await applyLogout();
      } else {
        setUser(cached.user);
        setIsOfflineSession(true);
      }
    }
  }, [applyLogout]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const cached = await loadOfflineSession();
      if (!active) return;

      if (!cached) {
        setIsLoading(false);
        return;
      }

      setAuthToken(cached.accessToken);
      setUser(cached.user);

      if (navigator.onLine) {
        await verifyWithServer();
      } else {
        setIsOfflineSession(true);
      }

      if (active) {
        setIsLoading(false);
      }
    }

    void bootstrapSession();

    return () => {
      active = false;
    };
  }, [verifyWithServer]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void verifyWithServer();
    };

    const handleOffline = () => {
      setIsOnline(false);
      if (user) {
        setIsOfflineSession(true);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, verifyWithServer]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await usersRolesApi.login(email, password);
    setAuthToken(response.accessToken);
    await saveOfflineSession({
      accessToken: response.accessToken,
      expiresAt: response.expiresAt,
      user: response.user,
      lastVerifiedAt: new Date().toISOString(),
    });
    setUser(response.user);
    setIsOfflineSession(false);
  }, []);

  const logout = useCallback(async () => {
    await applyLogout();
  }, [applyLogout]);

  const refreshProfile = useCallback(async () => {
    if (!navigator.onLine) return;
    await verifyWithServer();
  }, [verifyWithServer]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isOnline,
      isOfflineSession,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshProfile,
      hasRole,
    }),
    [user, isLoading, isOnline, isOfflineSession, login, logout, refreshProfile, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
