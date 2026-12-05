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
  /** E-mail hvis brugeren har e-mail-login. */
  email: string | null;
}

interface Providers {
  passkey: boolean;
  password: boolean;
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
  /** Opretter konto med e-mail – eller tilføjer e-mail-login hvis man er logget ind. */
  registerPassword: (email: string, password: string) => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [providers, setProviders] = useState<Providers>({
    passkey: true,
    password: true,
    google: false,
  });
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

  const registerPassword = useCallback(
    async (email: string, password: string) => {
      await api('/auth/password/register', { method: 'POST', json: { email, password } });
      await refresh();
    },
    [refresh],
  );

  const loginWithPassword = useCallback(
    async (email: string, password: string) => {
      await api('/auth/password/login', { method: 'POST', json: { email, password } });
      await refresh();
    },
    [refresh],
  );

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
        registerPassword,
        loginWithPassword,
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
