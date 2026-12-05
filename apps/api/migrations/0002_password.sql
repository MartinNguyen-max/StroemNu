-- Login med e-mail og adgangskode. Se docs/11-login.md.
-- Adgangskoden gemmes kun som PBKDF2-SHA256-hash med tilfældigt salt.
CREATE TABLE password_accounts (
  email TEXT PRIMARY KEY, -- små bogstaver, trimmet
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL, -- base64url
  salt TEXT NOT NULL, -- base64url
  iterations INTEGER NOT NULL,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,
  created_at INTEGER NOT NULL
);
