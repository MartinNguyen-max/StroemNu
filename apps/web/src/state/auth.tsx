import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { api } from '../lib/api';

export interface User {
  createdAt: number;
  passkeys: number;
  google: boolean;
}

interface Providers {
  passkey: boolean;
  google: boolean;
}

interface AuthValue {
  user: User | null;
  providers: Providers;
  loading: boolean;
  /** Opretter en ny konto med passkey – eller tilføjer en passkey hvis man er logget ind. */
  registerPasskey: () => Promise<void>;
  loginWithPasskey: () => Promise<void>;
  loginWithGoogle: () => void;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<Providers>({ passkey: true, google: false });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api<{ user: User | null; providers: Providers }>('/auth/me');
      setUser(me.user);
      setProviders(me.providers);
    } catch {
      // Offline: behold det vi har.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const registerPasskey = useCallback(async () => {
    const { challengeId, options } = await api<{
      challengeId: string;
      options: PublicKeyCredentialCreationOptionsJSON;
    }>('/auth/passkey/register/options', { method: 'POST', json: {} });
    // Indlæses først når der skal bruges passkey, så forsiden starter hurtigere.
    const { startRegistration } = await import('@simplewebauthn/browser');
    const response = await startRegistration({ optionsJSON: options });
    await api('/auth/passkey/register/verify', { method: 'POST', json: { challengeId, response } });
    await refresh();
  }, [refresh]);

  const loginWithPasskey = useCallback(async () => {
    const { challengeId, options } = await api<{
      challengeId: string;
      options: PublicKeyCredentialRequestOptionsJSON;
    }>('/auth/passkey/login/options', { method: 'POST', json: {} });
    const { startAuthentication } = await import('@simplewebauthn/browser');
    const response = await startAuthentication({ optionsJSON: options });
    await api('/auth/passkey/login/verify', { method: 'POST', json: { challengeId, response } });
    await refresh();
  }, [refresh]);

  const loginWithGoogle = useCallback(() => {
    window.location.href = '/api/auth/google/start';
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/logout', { method: 'POST', json: {} });
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await api('/account', { method: 'DELETE' });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        providers,
        loading,
        registerPasskey,
        loginWithPasskey,
        loginWithGoogle,
        logout,
        deleteAccount,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth skal bruges inden i AuthProvider');
  return v;
}
