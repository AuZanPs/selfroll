import type { Db } from './db';
import type { studios } from './db/schema';

/** Worker bindings plus the secrets set with `wrangler secret put`. */
export type Bindings = Env & {
  BETTER_AUTH_SECRET: string;
  GALLERY_TOKEN_SECRET: string;
  MIDTRANS_SERVER_KEY?: string;
  /** Cloudflare Email Service binding and sender, e.g. "Selfroll <hello@mail.selfroll.app>". Optional. */
  EMAIL?: SendEmail;
  EMAIL_FROM?: string;
  /** Comma-separated extra origins allowed to sign in (a separate dev web server). */
  CORS_ORIGINS?: string;
};

export type AuthUser = { id: string; name: string; email: string };

export type StudioRow = typeof studios.$inferSelect;

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    db: Db;
    user: AuthUser | null;
    studio: StudioRow | null;
  };
};
