/**
 * Selfroll API: Hono on Cloudflare Workers, D1 for data, R2 for photos.
 *
 *   /api/auth/*        Better Auth (email and password)
 *   /api/me, /studio   the signed-in owner and their studio
 *   /api/packages/*    session packages and prices
 *   /api/sessions/*    photo sessions, uploads, delivery
 *   /api/public/*      the public booking page
 *   /api/g/*           customer galleries
 *   /api/billing/*     Midtrans Snap checkout and notifications
 *
 * Everything else is the web app, served from the static assets binding;
 * /g/:code and /b/:slug get per-page link previews (lib/share-meta.ts).
 */
import { wibDate } from '@selfroll/shared';
import { and, eq, lte, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { createDb, schema } from './db';
import { createAuth } from './lib/auth';
import { ApiFailure } from './lib/http';
import { loadUser } from './lib/middleware';
import { deleteSessionObjects } from './lib/r2';
import { serveShell } from './lib/share-meta';
import billing from './routes/billing';
import gallery from './routes/gallery';
import packages from './routes/packages';
import pub from './routes/public';
import sessions from './routes/sessions';
import studio from './routes/studio';
import type { AppEnv, Bindings } from './types';

const app = new Hono<AppEnv>().basePath('/api');

app.use('*', secureHeaders({ crossOriginResourcePolicy: 'same-origin' }));
app.use('*', async (c, next) => {
  c.set('db', createDb(c.env.DB));
  await next();
});

app.get('/health', (c) => c.json({ ok: true, date: wibDate(Date.now()) }));

app.on(['GET', 'POST'], '/auth/*', (c) => createAuth(c.var.db, c.env).handler(c.req.raw));

// Customer pages and Midtrans notifications need no account; billing loads
// the user itself for its signed-in routes.
app.route('/billing', billing);
app.route('/g', gallery);
app.route('/public', pub);

app.use('*', loadUser);
app.route('/', studio);
app.route('/packages', packages);
app.route('/sessions', sessions);

app.notFound((c) => c.json({ error: 'not_found' }, 404));

app.onError((err, c) => {
  if (err instanceof ApiFailure) {
    return c.json({ error: err.code, ...(err.detail ? { message: err.detail } : {}) }, err.status);
  }
  if ('status' in err && typeof err.status === 'number' && err.status < 500) {
    return c.json({ error: 'bad_request', message: err.message }, err.status as 400);
  }
  console.error(JSON.stringify({ level: 'error', path: c.req.path, message: String(err) }));
  return c.json({ error: 'internal_error' }, 500);
});

/**
 * Take expired galleries offline: delete their photos from R2, give the
 * storage back to the studio, and mark the session expired. Runs hourly; a
 * batch of 50 keeps each run well inside the CPU limit.
 */
export async function purgeExpired(env: Bindings, now = Date.now()) {
  const db = createDb(env.DB);
  const ps = schema.photoSessions;
  const due = await db
    .select({ id: ps.id, studioId: ps.studioId, bytes: ps.bytes })
    .from(ps)
    .where(and(eq(ps.status, 'delivered'), lte(ps.expiresAt, new Date(now))))
    .limit(50);
  for (const s of due) {
    await deleteSessionObjects(env.PHOTOS, s.studioId, s.id);
    await db.batch([
      db.delete(schema.photos).where(eq(schema.photos.sessionId, s.id)),
      db
        .update(ps)
        .set({ status: 'expired', photoCount: 0, bytes: 0, updatedAt: new Date(now) })
        .where(eq(ps.id, s.id)),
      db
        .update(schema.studios)
        .set({ storageBytes: sql`max(0, ${schema.studios.storageBytes} - ${s.bytes})` })
        .where(eq(schema.studios.id, s.studioId)),
    ]);
  }
  return due.length;
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (request.method === 'GET' && /^\/(g|b)\/[^/]+\/?$/.test(pathname)) {
      return serveShell(request, env);
    }
    return app.fetch(request, env, ctx);
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(purgeExpired(env as Bindings).then(() => undefined));
  },
} satisfies ExportedHandler<Bindings>;

export type { AppEnv };
