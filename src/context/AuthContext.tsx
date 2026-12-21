import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearLegacyUserCache, isLoggedIn, loginUser, logoutUser as doLogout, registerSessionExpiredHandler, SESSION_DURATION, LOGIN_TIMESTAMP_KEY } from '../services/authService';
import { getProfile } from '../services/profileService';
import { logError } from '../services/logger';

export type User = {
  id: number;
  name: string;
  email: string;
  language?: string;
  preferred_language?: string;
  locale?: string;
  roles: string[];
  permissions?: string[];
} | null;

type AuthContextType = {
  user: User;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ token: string; user: User }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: string[]) => boolean;
  hasPermission: (permission: string) => boolean;
};

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const authRevision = useRef(0);

  const getUserRoles = useCallback((u: User): string[] => {
    if (!u?.roles) return [];
    return Array.isArray(u.roles) ? u.roles : [u.roles];
  }, []);

  const expiryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearExpiryTimer = () => {
    if (expiryTimer.current) {
      clearTimeout(expiryTimer.current);
      expiryTimer.current = null;
    }
  };

  const logout = useCallback(async () => {
    const revision = ++authRevision.current;
    clearExpiryTimer();
    setUser(null);
    setIsAuthenticated(false);
    await doLogout();
    if (authRevision.current === revision) setLoading(false);
  }, []);

  const scheduleExpiryFromStorage = useCallback(async () => {
    const revision = authRevision.current;
    clearExpiryTimer();
    const raw = await AsyncStorage.getItem(LOGIN_TIMESTAMP_KEY);
    if (revision !== authRevision.current) return;
    if (!raw) {
      logout();
      return;
    }
    const loginTimestamp = Number(raw);
    if (!Number.isFinite(loginTimestamp) || loginTimestamp <= 0 || loginTimestamp > Date.now() + 60_000) {
      logout();
      return;
    }
    const remaining = SESSION_DURATION - (Date.now() - loginTimestamp);
    if (remaining <= 0) {
      logout();
    } else {
      expiryTimer.current = setTimeout(() => {
        if (revision === authRevision.current) logout();
      }, remaining);
    }
  }, [logout]);

  useEffect(() => registerSessionExpiredHandler(logout), [logout]);

  useEffect(() => {
    const init = async () => {
      const revision = authRevision.current;
      try {
        const loggedIn = await isLoggedIn();
        if (revision !== authRevision.current) return;
        if (loggedIn) {
          await clearLegacyUserCache();
          const u = await getProfile();
          if (revision !== authRevision.current) return;
          if (!u?.id) {
            await logout();
            return;
          }
          setUser(u);
          setIsAuthenticated(true);
          scheduleExpiryFromStorage();
        }
      } catch (e) {
        if (e instanceof Error && e.message === 'Profil invalide ou introuvable') await logout();
        logError('Authentication initialization failed', e);
      } finally {
        if (revision === authRevision.current) setLoading(false);
      }
    };
    init();

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        scheduleExpiryFromStorage();
      }
    });

    return () => {
      clearExpiryTimer();
      subscription.remove();
    };
  }, [scheduleExpiryFromStorage]);

  const login = useCallback(async (email: string, password: string) => {
    const revision = ++authRevision.current;
    const result = await loginUser(email, password);
    if (revision !== authRevision.current) {
      throw new Error('Cette tentative de connexion a été annulée.');
    }
    setUser(result.user);
    setIsAuthenticated(true);
    setLoading(false);
    scheduleExpiryFromStorage();
    return result;
  }, [scheduleExpiryFromStorage]);

  const refreshUser = useCallback(async () => {
    const revision = authRevision.current;
    const currentUser = await getProfile();
    if (revision === authRevision.current && currentUser?.id) setUser(currentUser);
  }, []);

  const hasRole = useCallback((...roles: string[]) => {
    const ur = getUserRoles(user);
    return roles.some(r => ur.includes(r));
  }, [user, getUserRoles]);

  const hasPermission = useCallback((permission: string) => {
    const permissions = user?.permissions ?? [];
    if (permissions.includes('all')) return true;
    if (permissions.includes(permission)) return true;

    const candidates = [`${permission}.index`, permission];

    return candidates.some(n => permissions.includes(n));
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading, isAuthenticated, login, logout, refreshUser, hasRole, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
