-- StrømNu database (Cloudflare D1 / SQLite). Se docs/04-arkitektur.md.
-- Tider gemmes som UTC i millisekunder siden epoch.

-- Spotpriser fra Energi Data Service (DayAheadPrices). Pris i DKK/MWh ekskl. moms.
CREATE TABLE spot_prices (
  area TEXT NOT NULL,
  ts INTEGER NOT NULL,
  price REAL NOT NULL,
  PRIMARY KEY (area, ts)
) WITHOUT ROWID;

-- Tarifrækker fra DatahubPricelist (kun de koder vi bruger). Priser i kr/kWh ekskl. moms.
CREATE TABLE tariff_rows (
  gln TEXT NOT NULL,
  code TEXT NOT NULL,
  valid_from INTEGER NOT NULL,
  valid_to INTEGER,
  note TEXT NOT NULL,
  resolution TEXT NOT NULL,
  prices TEXT NOT NULL, -- JSON-array med 24 værdier (null hvis ubrugt)
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (gln, code, valid_from)
) WITHOUT ROWID;

-- Cache af postnummer -> netselskaber (Strømligning).
CREATE TABLE postal_lookup (
  postal_code TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);

-- Nøgle/værdi til jobstatus.
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Brugere. Vi gemmer ingen navne, e-mails eller adresser.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE passkeys (
  id TEXT PRIMARY KEY, -- credential id (base64url)
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL, -- base64url
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT, -- JSON-array
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
);
CREATE INDEX passkeys_user ON passkeys(user_id);

-- Eksterne logins (Google). subject = Googles bruger-id (sub), ikke e-mail.
CREATE TABLE oauth_accounts (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX oauth_user ON oauth_accounts(user_id);

-- Sessioner. Kun en hash af session-token gemmes.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Kortlivede udfordringer til passkey- og Google-login.
CREATE TABLE auth_challenges (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  value TEXT NOT NULL,
  user_id TEXT,
  expires_at INTEGER NOT NULL
);

CREATE TABLE settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX push_user ON push_subscriptions(user_id);

-- Påmindelser.
-- mode 'fixed': brugeren har valgt starttidspunkt.
-- mode 'auto':  serveren vælger billigste start i [window_start, window_end] når priserne kendes.
CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('fixed', 'auto')),
  start_at INTEGER,
  window_start INTEGER,
  window_end INTEGER,
  notify_before_min INTEGER NOT NULL,
  notify_at INTEGER,
  area TEXT NOT NULL,
  grid_company_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('awaiting_prices', 'scheduled', 'sent', 'failed')),
  created_at INTEGER NOT NULL,
  sent_at INTEGER
);
CREATE INDEX reminders_due ON reminders(status, notify_at);
CREATE INDEX reminders_user ON reminders(user_id);
