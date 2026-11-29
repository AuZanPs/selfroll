import { validate } from '../lib/validate';
import {
  DATE_RE,
  DAY_MS,
  normalizeWhatsapp,
  wibDayStart,
  wibMonthStart,
  type DeliverResult,
  type SessionDetail,
  type SessionStatus,
} from '@selfroll/shared';
import { and, asc, desc, eq, like, ne, or, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { isUniqueViolation, schema, type Db } from '../db';
import { hashPin, randomCode } from '../lib/crypto';
import {
  effectiveRetentionDays,
  planOf,
  requireActivePlan,
  requireStorageFor,
} from '../lib/entitlements';
import { fail, ok } from '../lib/http';
import { requireStudio, requireUser } from '../lib/middleware';
import { deleteSessionObjects, photoKey, serveObject, thumbKey } from '../lib/r2';
import { sniffFile } from '../lib/sniff';
import { toPhoto, toSessionSummary } from '../lib/serialize';
import { bumpDaily } from '../lib/stats';
import type { AppEnv, StudioRow } from '../types';

export const MAX_PHOTO_BYTES = 40 * 1024 * 1024;
const MAX_THUMB_BYTES = 3 * 1024 * 1024;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const THUMB_TYPES = new Set(['image/webp', 'image/jpeg', 'image/png', 'image/heic', 'image/heif']);
const MAX_PHOTOS_PER_SESSION = 500;

const ps = schema.photoSessions;

const pin = z
  .string()
  .trim()
  .regex(/^\d{4,6}$/, 'pin_invalid')
  .nullable();

const whatsapp = z
  .string()
  .trim()
  .max(24)
  .nullable()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = normalizeWhatsapp(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'whatsapp_invalid' });
      return z.NEVER;
    }
    return n;
  });

const notes = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .transform((v) => (v ? v : null));

const createInput = z.object({
  customerName: z.string().trim().min(1).max(80),
  customerWhatsapp: whatsapp.optional(),
  packageId: z.string().max(64).nullable().optional(),
  people: z.number().int().min(1).max(100).optional(),
  pin: pin.optional(),
  notes: notes.optional(),
});

const updateInput = z
  .object({
    customerName: z.string().trim().min(1).max(80),
    customerWhatsapp: whatsapp,
    packageId: z.string().max(64).nullable(),
    people: z.number().int().min(1).max(100),
    pin,
    notes,
    status: z.enum(['shooting', 'cancelled']),
  })
  .partial();

const listQuery = z.object({
  status: z.enum(['booked', 'shooting', 'delivered', 'expired', 'cancelled']).optional(),
  date: z.string().regex(DATE_RE).optional(),
  q: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

/** A fresh code, retried on the rare collision. */
export async function insertWithCode<T>(insert: (code: string) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await insert(randomCode());
    } catch (err) {
      if (!isUniqueViolation(err, 'photo_sessions.code')) throw err;
    }
  }
  throw new Error('code_collision');
}

/** Sessions started this WIB month, against the plan's monthly cap. */
export async function requireSessionAllowance(db: Db, studio: StudioRow) {
  const cap = planOf(studio).monthlySessions;
  if (cap === null) return;
  const [row] = await db
    .select({ n: sql<number>`count(*)` })
    .from(ps)
    .where(
      and(
        eq(ps.studioId, studio.id),
        ne(ps.status, 'cancelled'),
        sql`${ps.createdAt} >= ${wibMonthStart(Date.now())}`,
      ),
    );
  if (Number(row?.n ?? 0) >= cap) {
    fail(402, 'session_limit', `You have used all ${cap} sessions for this month.`);
  }
}

export function galleryUrl(publicUrl: string, code: string) {
  return `${publicUrl.replace(/\/$/, '')}/g/${code}`;
}

async function findPackage(db: Db, studioId: string, packageId: string | null | undefined) {
  if (!packageId) return null;
  const [row] = await db
    .select()
    .from(schema.packages)
    .where(and(eq(schema.packages.id, packageId), eq(schema.packages.studioId, studioId)))
    .limit(1);
  if (!row) fail(400, 'package_not_found');
  return row!;
}

async function loadSession(c: Context<AppEnv>) {
  const [row] = await c.var.db
    .select()
    .from(ps)
    .where(and(eq(ps.id, c.req.param('id') ?? ''), eq(ps.studioId, c.var.studio!.id)))
    .limit(1);
  if (!row) return fail(404, 'not_found');
  return row;
}

async function detail(c: Context<AppEnv>, sessionId: string): Promise<SessionDetail> {
  const db = c.var.db;
  const [row] = await db
    .select({ s: ps, packageName: schema.packages.name })
    .from(ps)
    .leftJoin(schema.packages, eq(schema.packages.id, ps.packageId))
    .where(and(eq(ps.id, sessionId), eq(ps.studioId, c.var.studio!.id)))
    .limit(1);
  if (!row) return fail(404, 'not_found');
  const photoRows = await db
    .select()
    .from(schema.photos)
    .where(eq(schema.photos.sessionId, sessionId))
    .orderBy(asc(schema.photos.createdAt), asc(schema.photos.filename));
  const base = `/api/sessions/${sessionId}/photos`;
  return {
    ...toSessionSummary(row.s, row.packageName),
    notes: row.s.notes,
    photos: photoRows.map((p) => toPhoto(p, base)),
    galleryUrl: galleryUrl(c.env.PUBLIC_URL, row.s.code),
  };
}

const sessions = new Hono<AppEnv>();
sessions.use('*', requireUser, requireStudio);

sessions.get('/', validate('query', listQuery), async (c) => {
  const { status, date, q, limit } = c.req.valid('query');
  const studioId = c.var.studio!.id;
  const when = sql`coalesce(${ps.startsAt}, ${ps.createdAt})`;
  const filters = [eq(ps.studioId, studioId)];
  if (status) filters.push(eq(ps.status, status));
  else filters.push(ne(ps.status, 'cancelled'));
  if (date) {
    const start = wibDayStart(date);
    filters.push(sql`${when} >= ${start}`, sql`${when} < ${start + DAY_MS}`);
  }
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, '')}%`;
    filters.push(or(like(ps.customerName, pattern), like(ps.code, pattern))!);
  }
  const rows = await c.var.db
    .select({ s: ps, packageName: schema.packages.name })
    .from(ps)
    .leftJoin(schema.packages, eq(schema.packages.id, ps.packageId))
    .where(and(...filters))
    .orderBy(date ? asc(when) : desc(when))
    .limit(limit ?? 100);
  return c.json({ sessions: rows.map((r) => toSessionSummary(r.s, r.packageName)) });
});

sessions.post('/', validate('json', createInput), async (c) => {
  const studio = c.var.studio!;
  const db = c.var.db;
  const body = c.req.valid('json');
  requireActivePlan(studio);
  await requireSessionAllowance(db, studio);
  const pkg = await findPackage(db, studio.id, body.packageId);
  const pinHash = body.pin ? await hashPin(body.pin) : null;
  const row = await insertWithCode(async (code) => {
    const [inserted] = await db
      .insert(ps)
      .values({
        studioId: studio.id,
        packageId: pkg?.id ?? null,
        code,
        customerName: body.customerName,
        customerWhatsapp: body.customerWhatsapp ?? null,
        people: body.people ?? 1,
        status: 'shooting',
        source: 'walkin',
        pinHash,
        notes: body.notes ?? null,
      })
      .returning();
    return inserted!;
  });
  c.executionCtx.waitUntil(bumpDaily(db, studio.id, 'sessions').then(() => undefined));
  return c.json(await detail(c, row.id), 201);
});

const csvCell = (v: unknown) => {
  const text = v === null || v === undefined ? '' : String(v);
  // A leading = + - @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Every session as CSV, for the studio's own books. */
sessions.get('/export.csv', async (c) => {
  const rows = await c.var.db
    .select({ s: ps, packageName: schema.packages.name, price: schema.packages.price })
    .from(ps)
    .leftJoin(schema.packages, eq(schema.packages.id, ps.packageId))
    .where(eq(ps.studioId, c.var.studio!.id))
    .orderBy(desc(ps.createdAt))
    .limit(20_000);
  const iso = (d: Date | null) =>
    d ? new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 16).replace('T', ' ') : '';
  const header = [
    'code',
    'customer',
    'whatsapp',
    'people',
    'package',
    'price',
    'status',
    'source',
    'booked_for_wib',
    'created_wib',
    'delivered_wib',
    'photos',
    'views',
    'downloads',
  ];
  const lines = rows.map(({ s, packageName, price }) =>
    [
      s.code,
      s.customerName,
      s.customerWhatsapp,
      s.people,
      packageName,
      price,
      s.status,
      s.source,
      iso(s.startsAt),
      iso(s.createdAt),
      iso(s.deliveredAt),
      s.photoCount,
      s.viewCount,
      s.downloadCount,
    ]
      .map(csvCell)
      .join(','),
  );
  const date = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  return new Response([header.join(','), ...lines].join('\r\n') + '\r\n', {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="selfroll-sessions-${date}.csv"`,
      'cache-control': 'no-store',
    },
  });
});

sessions.get('/:id', async (c) => c.json(await detail(c, (await loadSession(c)).id)));

sessions.patch('/:id', validate('json', updateInput), async (c) => {
  const db = c.var.db;
  const current = await loadSession(c);
  const body = c.req.valid('json');
  const patch: Partial<typeof ps.$inferInsert> = { updatedAt: new Date() };

  if (body.customerName !== undefined) patch.customerName = body.customerName;
  if (body.customerWhatsapp !== undefined) patch.customerWhatsapp = body.customerWhatsapp;
  if (body.people !== undefined) patch.people = body.people;
  if (body.notes !== undefined) patch.notes = body.notes;
  if (body.packageId !== undefined) {
    patch.packageId = (await findPackage(db, current.studioId, body.packageId))?.id ?? null;
  }
  if (body.pin !== undefined) patch.pinHash = body.pin ? await hashPin(body.pin) : null;

  if (body.status) {
    const allowed: Record<SessionStatus, SessionStatus[]> = {
      booked: ['shooting', 'cancelled'],
      shooting: ['cancelled'],
      delivered: ['shooting'],
      expired: [],
      cancelled: [],
    };
    if (!allowed[current.status].includes(body.status)) return fail(409, 'status_invalid');
    if (body.status === 'cancelled' && current.photoCount > 0) {
      return fail(409, 'has_photos', 'Delete the photos first, or delete the session.');
    }
    patch.status = body.status;
    if (current.status === 'booked' && body.status === 'shooting') {
      requireActivePlan(c.var.studio!);
      c.executionCtx.waitUntil(bumpDaily(db, current.studioId, 'sessions').then(() => undefined));
    }
    if (current.status === 'delivered' && body.status === 'shooting') {
      // Taking a gallery offline keeps the code, so the same link works again.
      patch.expiresAt = null;
    }
  }

  await db.update(ps).set(patch).where(eq(ps.id, current.id));
  return c.json(await detail(c, current.id));
});

sessions.delete('/:id', async (c) => {
  const db = c.var.db;
  const current = await loadSession(c);
  await deleteSessionObjects(c.env.PHOTOS, current.studioId, current.id);
  await db.batch([
    db.delete(ps).where(eq(ps.id, current.id)),
    db
      .update(schema.studios)
      .set({ storageBytes: sql`max(0, ${schema.studios.storageBytes} - ${current.bytes})` })
      .where(eq(schema.studios.id, current.studioId)),
  ]);
  return ok(c);
});

sessions.post('/:id/photos', async (c) => {
  const db = c.var.db;
  const studio = c.var.studio!;
  const current = await loadSession(c);
  requireActivePlan(studio);
  if (current.status === 'cancelled' || current.status === 'expired') {
    return fail(409, 'status_invalid');
  }
  if (current.photoCount >= MAX_PHOTOS_PER_SESSION) return fail(400, 'too_many_photos');

  const declared = Number(c.req.header('content-length') ?? 0);
  if (declared > MAX_PHOTO_BYTES + MAX_THUMB_BYTES + 64 * 1024) {
    return fail(413, 'file_too_large', 'Photos can be up to 40 MB each.');
  }
  const form = await c.req.formData().catch(() => null);
  const file = form?.get('file');
  const thumb = form?.get('thumb');
  if (!(file instanceof File) || !(thumb instanceof File)) return fail(400, 'file_required');
  if (!PHOTO_TYPES.has(file.type.toLowerCase())) return fail(415, 'unsupported_type');
  if (!THUMB_TYPES.has(thumb.type.toLowerCase())) return fail(415, 'unsupported_thumb');
  // Store the type the bytes prove, not the one the browser declared.
  const [fileType, thumbType] = await Promise.all([sniffFile(file), sniffFile(thumb)]);
  if (!fileType)
    return fail(415, 'unsupported_type', 'This file is not a JPEG, PNG, WebP or HEIC photo.');
  if (!thumbType) return fail(415, 'unsupported_thumb');
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) {
    return fail(413, 'file_too_large', 'Photos can be up to 40 MB each.');
  }
  if (thumb.size === 0 || thumb.size > MAX_THUMB_BYTES) return fail(413, 'thumb_too_large');
  requireStorageFor(studio, file.size);

  const dim = (v: File | string | null | undefined) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 && n < 100_000 ? n : null;
  };
  const photoId = crypto.randomUUID();
  const filename = (file.name || `${photoId}.jpg`).replace(/[/\\]/g, '_').slice(0, 160);
  const original = photoKey(studio.id, current.id, photoId);
  const preview = thumbKey(studio.id, current.id, photoId);

  await Promise.all([
    c.env.PHOTOS.put(original, file.stream(), {
      httpMetadata: { contentType: fileType },
      customMetadata: { filename },
    }),
    c.env.PHOTOS.put(preview, thumb.stream(), {
      httpMetadata: { contentType: thumbType },
    }),
  ]);

  try {
    const [inserted] = await db.batch([
      db
        .insert(schema.photos)
        .values({
          id: photoId,
          sessionId: current.id,
          studioId: studio.id,
          filename,
          contentType: fileType,
          thumbType,
          bytes: file.size,
          thumbBytes: thumb.size,
          width: dim(form?.get('width')),
          height: dim(form?.get('height')),
        })
        .returning(),
      db
        .update(ps)
        .set({
          photoCount: sql`${ps.photoCount} + 1`,
          bytes: sql`${ps.bytes} + ${file.size}`,
          status: current.status === 'booked' ? 'shooting' : current.status,
          updatedAt: new Date(),
        })
        .where(eq(ps.id, current.id)),
      db
        .update(schema.studios)
        .set({ storageBytes: sql`${schema.studios.storageBytes} + ${file.size}` })
        .where(eq(schema.studios.id, studio.id)),
      bumpDaily(db, studio.id, 'photos'),
    ]);
    return c.json(toPhoto(inserted[0]!, `/api/sessions/${current.id}/photos`), 201);
  } catch (err) {
    await c.env.PHOTOS.delete([original, preview]);
    throw err;
  }
});

sessions.delete('/:id/photos/:photoId', async (c) => {
  const db = c.var.db;
  const current = await loadSession(c);
  const [photo] = await db
    .select()
    .from(schema.photos)
    .where(
      and(eq(schema.photos.id, c.req.param('photoId')), eq(schema.photos.sessionId, current.id)),
    )
    .limit(1);
  if (!photo) return fail(404, 'not_found');
  await c.env.PHOTOS.delete([
    photoKey(current.studioId, current.id, photo.id),
    thumbKey(current.studioId, current.id, photo.id),
  ]);
  await db.batch([
    db.delete(schema.photos).where(eq(schema.photos.id, photo.id)),
    db
      .update(ps)
      .set({
        photoCount: sql`max(0, ${ps.photoCount} - 1)`,
        bytes: sql`max(0, ${ps.bytes} - ${photo.bytes})`,
        updatedAt: new Date(),
      })
      .where(eq(ps.id, current.id)),
    db
      .update(schema.studios)
      .set({ storageBytes: sql`max(0, ${schema.studios.storageBytes} - ${photo.bytes})` })
      .where(eq(schema.studios.id, current.studioId)),
  ]);
  return ok(c);
});

sessions.post('/:id/deliver', async (c) => {
  const db = c.var.db;
  const studio = c.var.studio!;
  const current = await loadSession(c);
  requireActivePlan(studio);
  if (current.photoCount === 0) return fail(409, 'no_photos', 'Upload photos before delivering.');
  if (!(['shooting', 'delivered'] as SessionStatus[]).includes(current.status)) {
    return fail(409, 'status_invalid');
  }
  const now = Date.now();
  const expiresAt = now + effectiveRetentionDays(studio) * DAY_MS;
  await db
    .update(ps)
    .set({
      status: 'delivered',
      deliveredAt: current.deliveredAt ?? new Date(now),
      expiresAt: new Date(expiresAt),
      updatedAt: new Date(now),
    })
    .where(eq(ps.id, current.id));
  return c.json<DeliverResult>({
    galleryUrl: galleryUrl(c.env.PUBLIC_URL, current.code),
    code: current.code,
    expiresAt,
  });
});

sessions.get('/:id/photos/:photoId/:variant{thumb|original}', async (c) => {
  const current = await loadSession(c);
  const [photo] = await c.var.db
    .select({ id: schema.photos.id, filename: schema.photos.filename })
    .from(schema.photos)
    .where(
      and(eq(schema.photos.id, c.req.param('photoId')), eq(schema.photos.sessionId, current.id)),
    )
    .limit(1);
  if (!photo) return fail(404, 'not_found');
  const thumb = c.req.param('variant') === 'thumb';
  const key = thumb
    ? thumbKey(current.studioId, current.id, photo.id)
    : photoKey(current.studioId, current.id, photo.id);
  return serveObject(c.env.PHOTOS, key, {
    cache: 'private',
    request: c.req.raw,
    download: c.req.query('download') ? photo.filename : undefined,
  });
});

export default sessions;
