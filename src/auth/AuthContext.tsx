import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiRequest, clearSession, storeSession, TOKEN_KEYS } from '../api/client';
import type { AuthResult, SafeUser } from '../types';

interface AuthContextValue {
  user: SafeUser | null;
  loading: boolean;
  signIn: (email: string, password: string, organizationCode?: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: SafeUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // Guest flows must not race a stale /auth/me 401 against a fresh sign-in.
    if (!localStorage.getItem(TOKEN_KEYS.access) && !localStorage.getItem(TOKEN_KEYS.refresh)) {
      setUser(null);
      setLoading(false);
      return;
    }
    apiRequest<SafeUser>('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active && !localStorage.getItem(TOKEN_KEYS.access)) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string, organizationCode?: string) => {
    const { data } = await apiRequest<AuthResult>('/auth/login', {
      method: 'POST',
      body: { email, password, ...(organizationCode ? { organizationCode } : {}) },
      skipAuth: true,
    });
    storeSession(data.accessToken, data.refreshToken);
    setUser(data.user);
    return data;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: {} });
    } catch {
      // Ignore network errors; local state is cleared regardless.
    }
    clearSession();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await apiRequest<SafeUser>('/auth/me');
    setUser(data);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, refreshUser, setUser }),
    [user, loading, signIn, signOut, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
