import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setInMemoryToken } from '../lib/api.ts';
import type { AuthUser, StudentProfile } from '../types/nexora.ts';

interface AuthRouterContextValue {
  user: AuthUser | null;
  profile: StudentProfile | null;
  isAuthenticated: boolean;
  currentPath: string;
  navigate: (path: string, replace?: boolean) => void;
  login: (email: string, password: string) => Promise<StudentProfile>;
  register: (email: string, password: string, fullName: string) => Promise<StudentProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfile: React.Dispatch<React.SetStateAction<StudentProfile | null>>;
}

const AuthRouterContext = createContext<AuthRouterContextValue | null>(null);

export const AuthRouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string, replace = false) => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (replace) {
      window.history.replaceState({}, '', cleanPath);
    } else {
      window.history.pushState({}, '', cleanPath);
    }
    const pathnameOnly = cleanPath.split('?')[0].split('#')[0] || '/';
    setCurrentPath(pathnameOnly);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setInMemoryToken(res.token);
    setUser(res.user);
    setProfile(res.profile);
    return res.profile;
  }, []);

  const register = useCallback(async (email: string, password: string, fullName: string) => {
    const res = await api.register({ email, password, fullName });
    setInMemoryToken(res.token);
    setUser(res.user);
    setProfile(res.profile);
    return res.profile;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Clear local memory session regardless
    }
    setInMemoryToken(null);
    setUser(null);
    setProfile(null);
    navigate('/login', true);
  }, [navigate]);

  const refreshProfile = useCallback(async () => {
    const res = await api.getProfile();
    setProfile(res.profile);
  }, []);

  return (
    <AuthRouterContext.Provider
      value={{
        user,
        profile,
        isAuthenticated: Boolean(user),
        currentPath,
        navigate,
        login,
        register,
        logout,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthRouterContext.Provider>
  );
};

export function useAuthRouter(): AuthRouterContextValue {
  const ctx = useContext(AuthRouterContext);
  if (!ctx) {
    throw new Error('useAuthRouter must be used inside AuthRouterProvider');
  }
  return ctx;
}
