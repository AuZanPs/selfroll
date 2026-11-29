import { validate } from '../lib/validate';
import {
  DATE_RE,
  DAY_MS,
  daySlots,
  normalizeWhatsapp,
  shortDate,
  wibDate,
  wibDayStart,
  wibTime,
  whatsappLink,
  type BookingConfirmation,
  type PublicStudio,
  type SlotList,
} from '@selfroll/shared';
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { schema, type Db } from '../db';
import { planActive, planOf } from '../lib/entitlements';
import { fail } from '../lib/http';
import { rateLimit } from '../lib/middleware';
import { toPackage } from '../lib/serialize';
import type { AppEnv, StudioRow } from '../types';
import { insertWithCode, requireSessionAllowance } from './sessions';
import { sendMail } from '../lib/mailer';

/** Tell the studio owner about a new booking. Best effort: a failure never blocks it. */
async function notifyOwner(
  env: AppEnv['Bindings'],
  db: Db,
  studio: StudioRow,
  b: { customer: string; people: number; packageName: string; when: string; code: string },
) {
  try {
    const [owner] = await db
      .select({ email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.id, studio.ownerId))
      .limit(1);
    if (!owner) return;
    await sendMail(env, {
      to: owner.email,
      subject: `New booking: ${b.customer}, ${b.when}`,
      heading: 'New booking',
      lines: [
        `${b.customer} booked ${b.packageName} for ${b.people} at ${studio.name}.`,
        `Time: ${b.when}. Booking code: ${b.code.toUpperCase()}.`,
      ],
      action: { label: 'Open your sessions', url: `${env.PUBLIC_URL}/studio/sessions` },
    });
  } catch (err) {
    console.error(
      JSON.stringify({ level: 'error', event: 'booking.notify_failed', message: String(err) }),
    );
  }
}

const ps = schema.photoSessions;
/** How far ahead a customer can book. */
const BOOKING_WINDOW_DAYS = 30;

async function studioBySlug(c: Context<AppEnv>) {
  const [row] = await c.var.db
    .select()
    .from(schema.studios)
    .where(eq(schema.studios.slug, (c.req.param('slug') ?? '').toLowerCase()))
    .limit(1);
  if (!row) return fail(404, 'not_found');
  return row;
}

const bookingOpen = (s: StudioRow) => s.bookingEnabled && planOf(s).bookingPage && planActive(s);

async function activePackages(db: Db, studioId: string) {
  return db
    .select()
    .from(schema.packages)
    .where(and(eq(schema.packages.studioId, studioId), eq(schema.packages.active, true)))
    .orderBy(asc(schema.packages.sort), asc(schema.packages.createdAt));
}

/** Start times already holding a booking on one WIB day. */
async function takenStarts(db: Db, studioId: string, date: string) {
  const start = wibDayStart(date);
  const rows = await db
    .select({ startsAt: ps.startsAt })
    .from(ps)
    .where(
      and(
        eq(ps.studioId, studioId),
        ne(ps.status, 'cancelled'),
        sql`${ps.startsAt} >= ${start}`,
        sql`${ps.startsAt} < ${start + DAY_MS}`,
      ),
    );
  return rows.flatMap((r) => (r.startsAt ? [r.startsAt.getTime()] : []));
}

function rulesOf(s: StudioRow) {
  return {
    openMinute: s.openMinute,
    closeMinute: s.closeMinute,
    slotMinutes: s.slotMinutes,
    capacity: s.capacity,
  };
}

function checkDate(date: string) {
  if (!DATE_RE.test(date)) return fail(400, 'date_invalid');
  const today = wibDate(Date.now());
  const last = wibDate(wibDayStart(today) + BOOKING_WINDOW_DAYS * DAY_MS);
  if (date < today || date > last) return fail(400, 'date_out_of_range');
  return date;
}

const bookingInput = z.object({
  packageId: z.string().min(1).max(64),
  startsAt: z.number().int().positive(),
  customerName: z.string().trim().min(1).max(80),
  customerWhatsapp: z.string().trim().min(8).max(24),
  people: z.number().int().min(1).max(100),
});

const pub = new Hono<AppEnv>();

pub.get('/studios/:slug', async (c) => {
  const s = await studioBySlug(c);
  const pkgs = await activePackages(c.var.db, s.id);
  c.header('cache-control', 'public, max-age=60');
  return c.json<PublicStudio>({
    name: s.name,
    slug: s.slug,
    city: s.city,
    address: s.address,
    whatsapp: s.whatsapp,
    instagram: s.instagram,
    bookingEnabled: bookingOpen(s),
    packages: pkgs.map(toPackage),
    poweredBy: planOf(s).poweredBy,
  });
});

pub.get('/studios/:slug/slots', async (c) => {
  const s = await studioBySlug(c);
  if (!bookingOpen(s)) return fail(403, 'booking_disabled');
  const date = checkDate(c.req.query('date') ?? '');
  const [pkg] = await c.var.db
    .select()
    .from(schema.packages)
    .where(
      and(
        eq(schema.packages.id, c.req.query('packageId') ?? ''),
        eq(schema.packages.studioId, s.id),
        eq(schema.packages.active, true),
      ),
    )
    .limit(1);
  if (!pkg) return fail(404, 'package_not_found');
  const taken = await takenStarts(c.var.db, s.id, date);
  const slots = daySlots(date, rulesOf(s), pkg.durationMinutes, taken, Date.now());
  return c.json<SlotList>({ date, slots });
});

pub.post(
  '/studios/:slug/bookings',
  rateLimit('booking', 10, 600),
  validate('json', bookingInput),
  async (c) => {
    const db = c.var.db;
    const s = await studioBySlug(c);
    if (!bookingOpen(s)) return fail(403, 'booking_disabled');
    const body = c.req.valid('json');
    const wa = normalizeWhatsapp(body.customerWhatsapp);
    if (!wa) return fail(400, 'whatsapp_invalid');

    const pkgs = await activePackages(db, s.id);
    const pkg = pkgs.find((p) => p.id === body.packageId);
    if (!pkg) return fail(404, 'package_not_found');
    if (body.people > pkg.maxPeople) return fail(400, 'too_many_people');

    const date = checkDate(wibDate(body.startsAt));
    const slot = daySlots(
      date,
      rulesOf(s),
      pkg.durationMinutes,
      await takenStarts(db, s.id, date),
      Date.now(),
    ).find((x) => x.startsAt === body.startsAt);
    if (!slot) return fail(400, 'slot_invalid');
    if (slot.left <= 0) return fail(409, 'slot_full');
    await requireSessionAllowance(db, s);

    const row = await insertWithCode(async (code) => {
      const [inserted] = await db
        .insert(ps)
        .values({
          studioId: s.id,
          packageId: pkg.id,
          code,
          customerName: body.customerName,
          customerWhatsapp: wa,
          people: body.people,
          status: 'booked',
          source: 'booking',
          startsAt: new Date(body.startsAt),
        })
        .returning();
      return inserted!;
    });

    // Two customers can pass the check at once; the later insert backs out.
    const holders = await db
      .select({ id: ps.id })
      .from(ps)
      .where(
        and(
          eq(ps.studioId, s.id),
          ne(ps.status, 'cancelled'),
          sql`${ps.startsAt} = ${body.startsAt}`,
        ),
      )
      .orderBy(asc(ps.createdAt), asc(ps.id));
    const position = holders.findIndex((h) => h.id === row.id);
    if (position >= s.capacity) {
      await db.delete(ps).where(inArray(ps.id, [row.id]));
      return fail(409, 'slot_full');
    }

    const when = `${shortDate(body.startsAt)} at ${wibTime(body.startsAt)} WIB`;
    const text = [
      `Hi ${s.name}, this is ${body.customerName}. I booked ${pkg.name} for ${body.people}.`,
      `Time: ${when}. Booking code: ${row.code.toUpperCase()}.`,
    ].join('\n');
    c.executionCtx.waitUntil(
      notifyOwner(c.env, db, s, {
        customer: body.customerName,
        people: body.people,
        packageName: pkg.name,
        when,
        code: row.code,
      }),
    );
    return c.json<BookingConfirmation>(
      {
        code: row.code,
        studioName: s.name,
        packageName: pkg.name,
        startsAt: body.startsAt,
        price: pkg.price,
        whatsappUrl: s.whatsapp ? whatsappLink(s.whatsapp, text) : null,
      },
      201,
    );
  },
);

export default pub;
