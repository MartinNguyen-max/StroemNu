import { useEffect, useState, type ReactNode } from 'react';
import { findGridCompany, type UserSettings } from '@stroemnu/core';
import { useAuth } from '../state/auth';
import { useSettings } from '../state/settings';
import { LocationSetup } from '../components/LocationSetup';
import { LockIcon } from '../components/icons';
import { Link, useRouter } from '../lib/router';
import { ApiError } from '../lib/api';

const PASSWORD_ERRORS: Record<string, string> = {
  invalid_email: 'Skriv en gyldig e-mail.',
  invalid_password: 'Adgangskoden skal være mindst 8 tegn.',
  email_taken: 'Der findes allerede en konto med den e-mail. Log ind i stedet.',
  already_has_password: 'Din konto har allerede e-mail-login.',
  wrong_credentials: 'Forkert e-mail eller adgangskode.',
  locked: 'For mange forsøg. Prøv igen om 15 minutter.',
};

const LOGIN_MESSAGES: Record<string, string> = {
  ok: 'Du er logget ind.',
  google_not_configured: 'Google-login er ikke slået til endnu.',
  cancelled: 'Login blev afbrudt.',
  expired: 'Login tog for lang tid. Prøv igen.',
};

export function SettingsPage() {
  const { search, navigate } = useRouter();
  const loginResult = search.get('login');
  const [message, setMessage] = useState<string | null>(
    loginResult ? (LOGIN_MESSAGES[loginResult] ?? 'Login mislykkedes. Prøv igen.') : null,
  );

  useEffect(() => {
    if (loginResult) navigate('/indstillinger', { replace: true });
  }, [loginResult, navigate]);

  return (
    <>
      <h1 style={{ fontSize: 'var(--step-2)' }}>Indstillinger</h1>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <AccountSection onMessage={setMessage} />
      <LocationSection />
      <DisplaySection />
      <section className="section">
        <p>
          <Link to="/om">Om StrømNu, datakilder og privatliv</Link>
        </p>
      </section>
    </>
  );
}

function AccountSection({ onMessage }: { onMessage: (m: string | null) => void }) {
  const {
    user,
    providers,
    registerPasskey,
    loginWithPasskey,
    loginWithGoogle,
    registerPassword,
    loginWithPassword,
    logout,
    deleteAccount,
  } = useAuth();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    onMessage(null);
    try {
      await fn();
      onMessage(ok);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const code = err instanceof ApiError ? err.code : '';
      onMessage(
        PASSWORD_ERRORS[code] ??
          (name === 'NotAllowedError'
            ? 'Handlingen blev afbrudt.'
            : 'Det lykkedes ikke. Prøv igen.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section" id="konto" aria-labelledby="konto-titel">
      <h2 id="konto-titel">Konto</h2>
      {!user ? (
        <>
          <p className="muted">Log ind for at gemme dine indstillinger og få påmindelser.</p>
          <PasswordForm
            busy={busy}
            onLogin={(e, p) => run(() => loginWithPassword(e, p), 'Du er logget ind.')}
            onRegister={(e, p) => run(() => registerPassword(e, p), 'Din konto er oprettet.')}
          />
          <p className="divider small muted">eller</p>
          <div className="stack" style={{ gap: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => run(loginWithPasskey, 'Du er logget ind.')}
            >
              Log ind med passkey
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => run(registerPasskey, 'Din konto er oprettet.')}
            >
              Opret konto med passkey
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy || !providers.google}
              onClick={loginWithGoogle}
            >
              Fortsæt med Google
            </button>
            {!providers.google && (
              <p className="small muted">Google-login er ikke slået til endnu.</p>
            )}
          </div>
          <p className="small muted">
            En passkey er login med fingeraftryk, ansigt eller skærmlås – uden adgangskode og uden
            e-mail. Vælger du e-mail, gemmer vi din e-mail og en hash af adgangskoden – aldrig selve
            koden.
          </p>
        </>
      ) : (
        <>
          <p>
            Du er logget ind
            {user.email ? (
              <>
                {' '}
                som <strong>{user.email}</strong>
              </>
            ) : null}
            .{' '}
            <span className="small muted">
              Login:{' '}
              {[user.email && 'e-mail', user.passkeys > 0 && 'passkey', user.google && 'Google']
                .filter(Boolean)
                .join(', ')}
            </span>
          </p>
          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => run(registerPasskey, 'Passkey tilføjet.')}
            >
              Tilføj passkey
            </button>
            {!user.google && providers.google && (
              <button type="button" className="btn" onClick={loginWithGoogle}>
                Forbind Google
              </button>
            )}
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => run(logout, 'Du er logget ud.')}
            >
              Log ud
            </button>
          </div>
          {!user.email && (
            <details>
              <summary>Tilføj login med e-mail</summary>
              <div style={{ marginTop: '0.75rem' }}>
                <PasswordForm
                  busy={busy}
                  registerOnly
                  onRegister={(e, p) =>
                    run(() => registerPassword(e, p), 'E-mail-login er tilføjet.')
                  }
                />
              </div>
            </details>
          )}
          <details>
            <summary>Slet konto</summary>
            <div className="stack" style={{ marginTop: '0.75rem' }}>
              <p className="small">
                Sletter din konto, dine indstillinger og påmindelser permanent.
              </p>
              <div>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => run(deleteAccount, 'Din konto er slettet.')}
                >
                  Slet min konto
                </button>
              </div>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

function PasswordForm({
  busy,
  registerOnly = false,
  onLogin,
  onRegister,
}: {
  busy: boolean;
  registerOnly?: boolean;
  onLogin?: (email: string, password: string) => Promise<void>;
  onRegister: (email: string, password: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'login' | 'register'>(registerOnly ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const register = mode === 'register';

  return (
    <form
      className="stack"
      style={{ gap: '0.625rem' }}
      onSubmit={(e) => {
        e.preventDefault();
        void (register ? onRegister : onLogin!)(email, password);
      }}
    >
      <label className="field">
        <span className="field-label">E-mail</span>
        <input
          className="input"
          type="email"
          autoComplete={register ? 'email' : 'username'}
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="field">
        <span className="field-label">Adgangskode</span>
        <input
          className="input"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          required
          minLength={register ? 8 : undefined}
          maxLength={200}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {register && <span className="hint">Mindst 8 tegn.</span>}
      </label>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {register ? (registerOnly ? 'Tilføj e-mail-login' : 'Opret konto') : 'Log ind'}
      </button>
      {!registerOnly && (
        <p className="small">
          {register ? 'Har du allerede en konto?' : 'Ingen konto endnu?'}{' '}
          <button
            type="button"
            className="link-button"
            onClick={() => setMode(register ? 'login' : 'register')}
          >
            {register ? 'Log ind' : 'Opret konto med e-mail'}
          </button>
        </p>
      )}
    </form>
  );
}

function LocationSection() {
  const { location, setLocation } = useSettings();
  const [editing, setEditing] = useState(false);
  const company = location?.gridCompanyId ? findGridCompany(location.gridCompanyId) : undefined;

  return (
    <section className="section" id="placering" aria-labelledby="placering-titel">
      <h2 id="placering-titel">Placering</h2>
      {editing || !location ? (
        <LocationSetup
          initial={location}
          onDone={(l) => {
            setLocation(l);
            setEditing(false);
          }}
          onCancel={location ? () => setEditing(false) : undefined}
        />
      ) : (
        <div className="setting-row">
          <p>
            {location.postalCode}, {company?.name ?? 'netselskab ukendt'}
            <br />
            <span className="small muted">
              {location.area === 'DK1' ? 'Vestdanmark (DK1)' : 'Østdanmark (DK2)'}
            </span>
          </p>
          <button type="button" className="btn" onClick={() => setEditing(true)}>
            Skift
          </button>
        </div>
      )}
      <p className="small muted">
        Placeringen gemmes på denne enhed{location ? '' : ''}. Er du logget ind, følger den med til
        dine andre enheder.
      </p>
    </section>
  );
}

function DisplaySection() {
  const { settings, canSave, saveSettings } = useSettings();
  const [error, setError] = useState<string | null>(null);

  const set = (patch: Partial<UserSettings>) => {
    setError(null);
    saveSettings(patch).catch(() =>
      setError('Indstillingen kunne ikke gemmes. Tjek din forbindelse.'),
    );
  };

  return (
    <section className="section" aria-labelledby="visning-titel">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 id="visning-titel">Visning</h2>
        {!canSave && (
          <span className="row small muted" style={{ gap: '0.375rem' }}>
            <span style={{ width: 18, height: 18, display: 'inline-flex' }}>
              <LockIcon />
            </span>
            Kræver login
          </span>
        )}
      </div>
      {!canSave && (
        <p className="small muted">Log ind for at tilpasse og gemme, hvordan priserne vises.</p>
      )}

      <Setting label="Sammenlign med" disabled={!canSave}>
        <Segmented
          disabled={!canSave}
          value={settings.comparePeriod}
          options={[
            [7, '7 dage'],
            [30, '30 dage'],
          ]}
          onChange={(v) => set({ comparePeriod: v })}
        />
      </Setting>
      <Setting label="Tema" disabled={!canSave}>
        <Segmented
          disabled={!canSave}
          value={settings.theme}
          options={[
            ['system', 'Som enheden'],
            ['light', 'Lyst'],
            ['dark', 'Mørkt'],
          ]}
          onChange={(v) => set({ theme: v })}
        />
      </Setting>
      <Setting label="Vis hvad prisen består af" disabled={!canSave}>
        <Switch
          disabled={!canSave}
          checked={settings.showBreakdown}
          label="Vis hvad prisen består af"
          onChange={(v) => set({ showBreakdown: v })}
        />
      </Setting>
      <Setting label="Skjul timer der er gået" disabled={!canSave}>
        <Switch
          disabled={!canSave}
          checked={settings.hidePastHours}
          label="Skjul timer der er gået"
          onChange={(v) => set({ hidePastHours: v })}
        />
      </Setting>
      <Setting label="Standard for påmindelser" disabled={!canSave}>
        <select
          className="input"
          style={{ width: 'auto' }}
          disabled={!canSave}
          value={settings.defaultNotifyBefore}
          onChange={(e) => set({ defaultNotifyBefore: Number(e.target.value) })}
          aria-label="Standard for påmindelser"
        >
          {[0, 5, 10, 15, 30, 60].map((m) => (
            <option key={m} value={m}>
              {m === 0 ? 'Når det er tid' : `${m} min før`}
            </option>
          ))}
        </select>
      </Setting>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

function Setting({
  label,
  disabled,
  children,
}: {
  label: string;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <div className="setting-row" aria-disabled={disabled}>
      <span>{label}</span>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  disabled: boolean;
}) {
  return (
    <div className="segmented" role="group">
      {options.map(([v, label]) => (
        <button
          key={String(v)}
          type="button"
          disabled={disabled}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}
