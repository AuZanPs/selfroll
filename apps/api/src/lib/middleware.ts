import { eq } from 'drizzle-orm';
import { createMiddleware } from 'hono/factory';
import { schema } from '../db';
import type { AppEnv } from '../types';
import { createAuth } from './auth';
import { fail } from './http';

/** Resolve the signed-in user, if any. Never fails. */
export const loadUser = createMiddleware<AppEnv>(async (c, next) => {
  const auth = createAuth(c.var.db, c.env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  c.set(
    'user',
    session ? { id: session.user.id, name: session.user.name, email: session.user.email } : null,
  );
  c.set('studio', null);
  await next();
});

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.var.user) fail(401, 'unauthorized');
  await next();
});

/** The signed-in owner's studio. 409 `no_studio` until onboarding made one. */
export const requireStudio = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.var.user;
  if (!user) return fail(401, 'unauthorized');
  const [studio] = await c.var.db
    .select()
    .from(schema.studios)
    .where(eq(schema.studios.ownerId, user.id))
    .limit(1);
  if (!studio) return fail(409, 'no_studio');
  c.set('studio', studio);
  await next();
});

/**
 * A tiny fixed-window limiter in the Cache API, per colo. It is a speed bump
 * for code and PIN guessing, not an accounting system.
 */
export function rateLimit(name: string, max: number, windowSeconds: number) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const ip = c.req.header('cf-connecting-ip') ?? 'local';
    const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
    const key = new Request(`https://rate.klise.internal/${name}/${ip}/${bucket}`);
    const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
    if (cache) {
      const hit = await cache.match(key);
      const count = hit ? Number(await hit.text()) : 0;
      if (count >= max)
        return fail(429, 'rate_limited', 'Terlalu banyak percobaan. Coba lagi sebentar.');
      c.executionCtx.waitUntil(
        cache.put(
          key,
          new Response(String(count + 1), {
            headers: { 'cache-control': `max-age=${windowSeconds}` },
          }),
        ),
      );
    }
    await next();
  });
}
