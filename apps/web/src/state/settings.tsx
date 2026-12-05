/**
 * Indstillinger og placering.
 * - Placering (postnummer + netselskab) gemmes altid lokalt, så prisen kan vises uden login.
 * - Personlige indstillinger gemmes kun for indloggede brugere (på serveren). Se docs/beslutninger.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  DEFAULT_SETTINGS,
  parseLocation,
  parseSettings,
  type UserLocation,
  type UserSettings,
} from '@stroemnu/core';
import { api } from '../lib/api';
import { readLocal, writeLocal } from '../lib/storage';
import { useAuth } from './auth';

const LOCATION_KEY = 'stroemnu.location';
const SETTINGS_CACHE_KEY = 'stroemnu.settings';

interface SettingsValue {
  settings: UserSettings;
  /** Gemmes indstillingerne? (kræver login). Uden login gælder ændringer kun, til siden lukkes. */
  canSave: boolean;
  saveSettings: (patch: Partial<UserSettings>) => Promise<void>;
  location: UserLocation | null;
  setLocation: (location: UserLocation | null) => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [location, setLocationState] = useState<UserLocation | null>(() =>
    readLocal(LOCATION_KEY, parseLocation, null),
  );

  // Hent gemte indstillinger når brugeren er logget ind; nulstil ved log ud.
  useEffect(() => {
    if (!user) {
      setSettings(DEFAULT_SETTINGS);
      writeLocal(SETTINGS_CACHE_KEY, null);
      return;
    }
    setSettings(readLocal(SETTINGS_CACHE_KEY, parseSettings, DEFAULT_SETTINGS));
    let cancelled = false;
    api<{ settings: UserSettings | null }>('/settings')
      .then(({ settings: remote }) => {
        if (cancelled) return;
        if (remote) {
          setSettings(remote);
          writeLocal(SETTINGS_CACHE_KEY, remote);
          // Ny enhed: brug den gemte placering hvis der ikke er en lokal.
          if (remote.location && !readLocal(LOCATION_KEY, parseLocation, null)) {
            setLocationState(remote.location);
            writeLocal(LOCATION_KEY, remote.location);
          }
        } else {
          // Ny konto: gem den placering brugeren allerede har valgt på enheden.
          const local = readLocal(LOCATION_KEY, parseLocation, null);
          if (local) {
            const initial = { ...DEFAULT_SETTINGS, location: local };
            setSettings(initial);
            void api('/settings', { method: 'PUT', json: initial }).catch(() => undefined);
          }
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  const saveSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const next = parseSettings({ ...settings, ...patch });
      setSettings(next);
      // Uden login: ændringen gælder kun her og nu – intet gemmes.
      if (!user) return;
      writeLocal(SETTINGS_CACHE_KEY, next);
      await api('/settings', { method: 'PUT', json: next });
    },
    [user, settings],
  );

  const setLocation = useCallback(
    (next: UserLocation | null) => {
      setLocationState(next);
      writeLocal(LOCATION_KEY, next);
      if (user) void saveSettings({ location: next }).catch(() => undefined);
    },
    [user, saveSettings],
  );

  // Anvend tema.
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  return (
    <SettingsContext.Provider
      value={{ settings, canSave: Boolean(user), saveSettings, location, setLocation }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsValue {
  const v = useContext(SettingsContext);
  if (!v) throw new Error('useSettings skal bruges inden i SettingsProvider');
  return v;
}
