import { validate } from '../lib/validate';
import { CODE_PATTERN, type GalleryResponse } from '@selfroll/shared';
import { and, asc, eq, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { schema } from '../db';
import { galleryToken, timingSafeEqual, verifyPin } from '../lib/crypto';
import { planOf } from '../lib/entitlements';
import { fail, ok } from '../lib/http';
import { rateLimit } from '../lib/middleware';
import { photoKey, serveObject, thumbKey } from '../lib/r2';
import { toPhoto } from '../lib/serialize';
import { bumpDaily } from '../lib/stats';
import type { AppEnv } from '../types';

const ps = schema.photoSessions;

/** The live gallery behind a code, or the reason it is not available. */
async function liveSession(c: Context<AppEnv>) {
  const code = (c.req.param('code') ?? '').toLowerCase();
  if (!CODE_PATTERN.test(code)) return fail(404, 'not_found');
  const [row] = await c.var.db
    .select({ s: ps, studio: schema.studios })
    .from(ps)
    .innerJoin(schema.studios, eq(schema.studios.id, ps.studioId))
    .where(eq(ps.code, code))
    .limit(1);
  if (!row) return fail(404, 'not_found');
  const { s } = row;
  if (
    s.status === 'expired' ||
    (s.status === 'delivered' && s.expiresAt && s.expiresAt.getTime() <= Date.now())
  ) {
    return fail(410, 'expired', row.studio.whatsapp ?? undefined);
  }
  if (s.status !== 'delivered') return fail(404, 'not_found');
  return row;
}

async function requireToken(c: Context<AppEnv>, code: string, pinHash: string | null) {
  const expected = await galleryToken(c.env.GALLERY_TOKEN_SECRET, code, pinHash);
  if (!timingSafeEqual(c.req.query('t') ?? '', expected)) fail(403, 'forbidden');
}

const gallery = new Hono<AppEnv>();

gallery.get('/:code', rateLimit('gallery', 60, 60), async (c) => {
  const { s, studio } = await liveSession(c);
  if (s.pinHash) {
    const pin = c.req.query('pin') ?? '';
    if (!/^\d{4,6}$/.test(pin) || !(await verifyPin(pin, s.pinHash))) {
      return c.json<GalleryResponse>({ locked: true, studioName: studio.name });
    }
  }
  const token = await galleryToken(c.env.GALLERY_TOKEN_SECRET, s.code, s.pinHash);
  const rows = await c.var.db
    .select()
    .from(schema.photos)
    .where(eq(schema.photos.sessionId, s.id))
    .orderBy(asc(schema.photos.createdAt), asc(schema.photos.filename));

  const db = c.var.db;
  c.executionCtx.waitUntil(
    db
      .batch([
        db
          .update(ps)
          .set({ viewCount: sql`${ps.viewCount} + 1` })
          .where(eq(ps.id, s.id)),
        bumpDaily(db, s.studioId, 'views'),
      ])
      .then(() => undefined),
  );

  c.header('cache-control', 'private, no-store');
  return c.json<GalleryResponse>({
    locked: false,
    code: s.code,
    customerName: s.customerName,
    deliveredAt: s.deliveredAt!.getTime(),
    expiresAt: s.expiresAt!.getTime(),
    studio: {
      name: studio.name,
      slug: studio.slug,
      whatsapp: studio.whatsapp,
      instagram: studio.instagram,
      note: studio.galleryNote,
    },
    poweredBy: planOf(studio).poweredBy,
    photos: rows.map((p) => toPhoto(p, `/api/g/${s.code}/photos`, `t=${token}`)),
    bytes: s.bytes,
  });
});

gallery.get('/:code/photos/:photoId/:variant{thumb|original}', async (c) => {
  const { s } = await liveSession(c);
  await requireToken(c, s.code, s.pinHash);
  const [photo] = await c.var.db
    .select({ id: schema.photos.id, filename: schema.photos.filename })
    .from(schema.photos)
    .where(and(eq(schema.photos.id, c.req.param('photoId')), eq(schema.photos.sessionId, s.id)))
    .limit(1);
  if (!photo) return fail(404, 'not_found');
  const thumb = c.req.param('variant') === 'thumb';
  return serveObject(
    c.env.PHOTOS,
    thumb ? thumbKey(s.studioId, s.id, photo.id) : photoKey(s.studioId, s.id, photo.id),
    {
      cache: 'private',
      request: c.req.raw,
      download: c.req.query('download') ? photo.filename : undefined,
    },
  );
});

gallery.post(
  '/:code/downloaded',
  rateLimit('downloaded', 30, 60),
  validate('json', z.object({ count: z.number().int().min(1).max(1000) })),
  async (c) => {
    const { s } = await liveSession(c);
    const { count } = c.req.valid('json');
    const db = c.var.db;
    await db.batch([
      db
        .update(ps)
        .set({ downloadCount: sql`${ps.downloadCount} + ${count}` })
        .where(eq(ps.id, s.id)),
      bumpDaily(db, s.studioId, 'downloads', count),
    ]);
    return ok(c);
  },
);

export default gallery;
