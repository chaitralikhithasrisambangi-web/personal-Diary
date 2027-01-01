import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../services/api';
import type { AppSettings, Owner } from '../types';

interface AuthContextValue {
  owner: Owner | null;
  settings: AppSettings | null;
  needsSetup: boolean;
  loading: boolean;
  setupPasscode: (passcode: string, confirmPasscode: string) => Promise<Owner>;
  login: (passcode: string) => Promise<Owner>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  updateSettingsState: (settings: AppSettings) => void;
  updateOwnerState: (owner: Owner) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [owner, setOwner] = useState<Owner | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loading, setLoading] = useState(true);

  const applyTheme = useCallback((nextSettings: AppSettings | null) => {
    const theme = nextSettings?.themeVariant || 'vintage-mocha';
    document.documentElement.setAttribute('data-theme', theme);
    const scaleMap: Record<string, string> = {
      compact: '14px',
      comfortable: '15.5px',
      spacious: '17px',
    };
    document.documentElement.style.fontSize =
      scaleMap[nextSettings?.fontScale || 'comfortable'] || '15.5px';
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiFetch<{ owner: Owner; settings: AppSettings | null }>('/auth/me');
      setOwner(data.owner);
      setSettings(data.settings);
      setNeedsSetup(false);
      applyTheme(data.settings);
    } catch (err) {
      // Only clear the session when the backend explicitly confirms unauthorized (401).
      // Do NOT log the owner out on transient network/5xx errors.
      if (err instanceof ApiError && err.status === 401) {
        setOwner(null);
        setSettings(null);
        applyTheme(null);
        try {
          const status = await apiFetch<{ needsSetup: boolean }>('/auth/status');
          setNeedsSetup(Boolean(status.needsSetup));
        } catch {
          setNeedsSetup(false);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const setupPasscode = useCallback(
    async (passcode: string, confirmPasscode: string) => {
      const data = await apiFetch<{ owner: Owner }>('/auth/setup-passcode', {
        method: 'POST',
        body: { passcode, confirmPasscode },
      });
      setOwner(data.owner);
      setNeedsSetup(false);
      await refreshSession();
      return data.owner;
    },
    [refreshSession]
  );

  const login = useCallback(
    async (passcode: string) => {
      const data = await apiFetch<{ owner: Owner }>('/auth/login', {
        method: 'POST',
        body: { passcode },
      });
      setOwner(data.owner);
      setNeedsSetup(false);
      await refreshSession();
      return data.owner;
    },
    [refreshSession]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      setOwner(null);
      setSettings(null);
      applyTheme(null);
    }
  }, [applyTheme]);

  const updateSettingsState = useCallback(
    (next: AppSettings) => {
      setSettings(next);
      applyTheme(next);
    },
    [applyTheme]
  );

  const updateOwnerState = useCallback((next: Owner) => {
    setOwner(next);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        owner,
        settings,
        needsSetup,
        loading,
        setupPasscode,
        login,
        logout,
        refreshSession,
        updateSettingsState,
        updateOwnerState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
