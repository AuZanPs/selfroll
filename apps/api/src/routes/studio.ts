import { validate } from '../lib/validate';
import {
  DAY_MS,
  normalizeWhatsapp,
  PLANS,
  SLUG_PATTERN,
  TRIAL_DAYS,
  wibDate,
  wibDayStart,
  wibMonthStart,
  type Me,
  type StudioStats,
} from '@selfroll/shared';
import { and, eq, gte, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { isUniqueViolation, schema } from '../db';
import { planOf, storageLimitBytes } from '../lib/entitlements';
import { fail, ok } from '../lib/http';
import { deletePrefix } from '../lib/r2';
import { requireStudio, requireUser } from '../lib/middleware';
import { toStudio } from '../lib/serialize';
import type { AppEnv } from '../types';

/** Addresses that would shadow app pages or look official. */
const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'studio',
  'selfroll',
  'login',
  'signup',
  'start',
  'example',
  'help',
  'pricing',
  'settings',
  'support',
  'billing',
  'www',
  'g',
  'b',
]);

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_PATTERN, 'slug_invalid')
  .refine((s) => !RESERVED_SLUGS.has(s), 'slug_reserved');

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

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v ? v : null));

const createStudio = z.object({
  name: z.string().trim().min(2).max(60),
  slug,
  city: optionalText(60).optional(),
  whatsapp: whatsapp.optional(),
});

const updateStudio = z
  .object({
    name: z.string().trim().min(2).max(60),
    slug,
    city: optionalText(60),
    address: optionalText(200),
    whatsapp,
    instagram: optionalText(40).transform((v) => (v ? v.replace(/^@/, '') : null)),
    retentionDays: z.number().int().min(1).max(365),
    galleryNote: optionalText(280),
    bookingEnabled: z.boolean(),
    openMinute: z.number().int().min(0).max(1439),
    closeMinute: z.number().int().min(1).max(1440),
    slotMinutes: z.number().int().min(5).max(240),
    capacity: z.number().int().min(1).max(20),
  })
  .partial();

const studio = new Hono<AppEnv>();

studio.get('/me', requireUser, async (c) => {
  const user = c.var.user!;
  const [row] = await c.var.db
    .select()
    .from(schema.studios)
    .where(eq(schema.studios.ownerId, user.id))
    .limit(1);
  return c.json<Me>({ user, studio: row ? toStudio(row) : null });
});

studio.get('/slug-available', async (c) => {
  const parsed = slug.safeParse(c.req.query('slug') ?? '');
  if (!parsed.success) return c.json({ available: false, reason: parsed.error.issues[0]?.message });
  const [row] = await c.var.db
    .select({ id: schema.studios.id, ownerId: schema.studios.ownerId })
    .from(schema.studios)
    .where(eq(schema.studios.slug, parsed.data))
    .limit(1);
  const mine = row && c.var.user && row.ownerId === c.var.user.id;
  return c.json({ available: !row || Boolean(mine) });
});

studio.post('/studio', requireUser, validate('json', createStudio), async (c) => {
  const user = c.var.user!;
  const body = c.req.valid('json');
  const now = Date.now();
  try {
    const [row] = await c.var.db
      .insert(schema.studios)
      .values({
        ownerId: user.id,
        name: body.name,
        slug: body.slug,
        city: body.city ?? null,
        whatsapp: body.whatsapp ?? null,
        plan: 'trial',
        retentionDays: PLANS.trial.maxRetentionDays,
        planExpiresAt: new Date(now + TRIAL_DAYS * DAY_MS),
      })
      .returning();
    return c.json(toStudio(row!), 201);
  } catch (err) {
    if (isUniqueViolation(err, 'studios.owner_id')) return fail(409, 'studio_exists');
    if (isUniqueViolation(err, 'studios.slug')) return fail(409, 'slug_taken');
    throw err;
  }
});

studio.patch('/studio', requireUser, requireStudio, validate('json', updateStudio), async (c) => {
  const current = c.var.studio!;
  const body = c.req.valid('json');
  const open = body.openMinute ?? current.openMinute;
  const close = body.closeMinute ?? current.closeMinute;
  if (close <= open) return fail(400, 'hours_invalid', 'Closing time must be after opening time.');
  const patch = { ...body, updatedAt: new Date() };
  if (body.retentionDays !== undefined) {
    patch.retentionDays = Math.min(body.retentionDays, planOf(current).maxRetentionDays);
  }
  try {
    const [row] = await c.var.db
      .update(schema.studios)
      .set(patch)
      .where(eq(schema.studios.id, current.id))
      .returning();
    return c.json(toStudio(row!));
  } catch (err) {
    if (isUniqueViolation(err, 'studios.slug')) return fail(409, 'slug_taken');
    throw err;
  }
});

studio.get('/studio/stats', requireUser, requireStudio, async (c) => {
  const s = c.var.studio!;
  const db = c.var.db;
  const now = Date.now();
  const today = wibDate(now);
  const todayStart = wibDayStart(today);
  const tomorrowStart = todayStart + DAY_MS;
  const monthStart = wibMonthStart(now);
  const fourteenAgo = wibDate(todayStart - 13 * DAY_MS);
  const ps = schema.photoSessions;

  const [todayRows, monthRow, liveRow, dailyRows] = await Promise.all([
    db
      .select({ status: ps.status, source: ps.source, n: sql<number>`count(*)` })
      .from(ps)
      .where(
        and(
          eq(ps.studioId, s.id),
          sql`coalesce(${ps.startsAt}, ${ps.createdAt}) >= ${todayStart}`,
          sql`coalesce(${ps.startsAt}, ${ps.createdAt}) < ${tomorrowStart}`,
        ),
      )
      .groupBy(ps.status, ps.source),
    db
      .select({
        sessions: sql<number>`coalesce(sum(${schema.dailyStats.sessions}), 0)`,
        photos: sql<number>`coalesce(sum(${schema.dailyStats.photos}), 0)`,
        views: sql<number>`coalesce(sum(${schema.dailyStats.views}), 0)`,
        downloads: sql<number>`coalesce(sum(${schema.dailyStats.downloads}), 0)`,
      })
      .from(schema.dailyStats)
      .where(
        and(eq(schema.dailyStats.studioId, s.id), gte(schema.dailyStats.date, wibDate(monthStart))),
      ),
    db
      .select({ n: sql<number>`count(*)` })
      .from(ps)
      .where(and(eq(ps.studioId, s.id), eq(ps.status, 'delivered'))),
    db
      .select({
        date: schema.dailyStats.date,
        sessions: schema.dailyStats.sessions,
        downloads: schema.dailyStats.downloads,
      })
      .from(schema.dailyStats)
      .where(and(eq(schema.dailyStats.studioId, s.id), gte(schema.dailyStats.date, fourteenAgo))),
  ]);

  const count = (pred: (r: (typeof todayRows)[number]) => boolean) =>
    todayRows.filter(pred).reduce((sum, r) => sum + Number(r.n), 0);
  const byDate = new Map(dailyRows.map((r) => [r.date, r]));
  const daily = Array.from({ length: 14 }, (_, i) => {
    const date = wibDate(todayStart - (13 - i) * DAY_MS);
    const row = byDate.get(date);
    return { date, sessions: row?.sessions ?? 0, downloads: row?.downloads ?? 0 };
  });

  const body: StudioStats = {
    today: {
      sessions: count((r) => r.status !== 'cancelled' && r.status !== 'booked'),
      delivered: count((r) => r.status === 'delivered' || r.status === 'expired'),
      booked: count((r) => r.status === 'booked'),
    },
    month: {
      sessions: Number(monthRow[0]?.sessions ?? 0),
      photos: Number(monthRow[0]?.photos ?? 0),
      views: Number(monthRow[0]?.views ?? 0),
      downloads: Number(monthRow[0]?.downloads ?? 0),
    },
    storageBytes: s.storageBytes,
    storageLimitBytes: storageLimitBytes(s),
    monthlySessionLimit: planOf(s).monthlySessions,
    liveGalleries: Number(liveRow[0]?.n ?? 0),
    plan: s.plan,
    planExpiresAt: s.planExpiresAt.getTime(),
    daily,
  };
  return c.json(body);
});

/**
 * Delete the account: every photo in R2, the studio and its data, and the
 * user. The body must repeat the studio's address, so a stray request
 * cannot do it.
 */
studio.delete(
  '/account',
  requireUser,
  validate('json', z.object({ confirm: z.string().trim().toLowerCase() })),
  async (c) => {
    const user = c.var.user!;
    const db = c.var.db;
    const [row] = await db
      .select()
      .from(schema.studios)
      .where(eq(schema.studios.ownerId, user.id))
      .limit(1);
    const expected = row ? row.slug : user.email.toLowerCase();
    if (c.req.valid('json').confirm !== expected) return fail(400, 'confirm_mismatch');
    if (row) {
      await deletePrefix(c.env.PHOTOS, `s/${row.id}/`);
      await db.batch([
        db.delete(schema.photos).where(eq(schema.photos.studioId, row.id)),
        db.delete(schema.photoSessions).where(eq(schema.photoSessions.studioId, row.id)),
        db.delete(schema.packages).where(eq(schema.packages.studioId, row.id)),
        db.delete(schema.dailyStats).where(eq(schema.dailyStats.studioId, row.id)),
        db.delete(schema.payments).where(eq(schema.payments.studioId, row.id)),
        db.delete(schema.studios).where(eq(schema.studios.id, row.id)),
      ]);
    }
    await db.batch([
      db.delete(schema.authSessions).where(eq(schema.authSessions.userId, user.id)),
      db.delete(schema.accounts).where(eq(schema.accounts.userId, user.id)),
      db.delete(schema.users).where(eq(schema.users.id, user.id)),
    ]);
    return ok(c);
  },
);

export default studio;
