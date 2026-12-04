/** Bindings og konfiguration for Workeren. Se wrangler.jsonc. */
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Appens adresse, fx https://stroemnu.example. Bruges til CSRF-tjek, WebAuthn og Google-redirect. */
  APP_ORIGIN: string;
  /** WebAuthn relying party id (domænet uden protokol). */
  RP_ID: string;
  RP_NAME: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  DATAFORSYNINGEN_TOKEN?: string;
  STROMLIGNING_API_KEY?: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { userId: string | null };
}
