/**
 * Selfroll schema (Cloudflare D1, SQLite).
 *
 * Four Better Auth tables (users, auth_sessions, accounts, verifications) and
 * the studio domain. Instants are integer epoch milliseconds; prices are
 * whole rupiah. A photo session is called a "session" in the API and the
 * interface; the table is `photo_sessions` so it never collides with the
 * sign-in sessions Better Auth keeps.
 */
import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const ts = (name: string) => integer(name, { mode: 'timestamp_ms' });
const NOW_MS = sql`(CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER))`;
const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

// ─── Better Auth ──────────────────────────────────────────────────────────

export const users = sqliteTable('users', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  createdAt: ts('created_at').notNull().default(NOW_MS),
  updatedAt: ts('updated_at').notNull().default(NOW_MS),
});

export const authSessions = sqliteTable(
  'auth_sessions',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    expiresAt: ts('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: ts('created_at').notNull().default(NOW_MS),
    updatedAt: ts('updated_at').notNull().default(NOW_MS),
  },
  (t) => [index('auth_sessions_user_idx').on(t.userId)],
);

export const accounts = sqliteTable(
  'accounts',
  {
    id: id(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: ts('access_token_expires_at'),
    refreshTokenExpiresAt: ts('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: ts('created_at').notNull().default(NOW_MS),
    updatedAt: ts('updated_at').notNull().default(NOW_MS),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
);

export const verifications = sqliteTable(
  'verifications',
  {
    id: id(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: ts('expires_at').notNull(),
    createdAt: ts('created_at').notNull().default(NOW_MS),
    updatedAt: ts('updated_at').notNull().default(NOW_MS),
  },
  (t) => [index('verifications_identifier_idx').on(t.identifier)],
);

// ─── Studios ──────────────────────────────────────────────────────────────

export const studios = sqliteTable(
  'studios',
  {
    id: id(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    city: text('city'),
    address: text('address'),
    whatsapp: text('whatsapp'),
    instagram: text('instagram'),
    retentionDays: integer('retention_days').notNull().default(14),
    galleryNote: text('gallery_note'),
    bookingEnabled: integer('booking_enabled', { mode: 'boolean' }).notNull().default(true),
    openMinute: integer('open_minute').notNull().default(600),
    closeMinute: integer('close_minute').notNull().default(1260),
    slotMinutes: integer('slot_minutes').notNull().default(20),
    capacity: integer('capacity').notNull().default(1),
    plan: text('plan', { enum: ['trial', 'starter', 'studio', 'cabang'] })
      .notNull()
      .default('trial'),
    planExpiresAt: ts('plan_expires_at').notNull(),
    /** Original bytes of every photo still in storage. */
    storageBytes: integer('storage_bytes').notNull().default(0),
    createdAt: ts('created_at').notNull().default(NOW_MS),
    updatedAt: ts('updated_at').notNull().default(NOW_MS),
  },
  (t) => [
    uniqueIndex('studios_slug_unique').on(t.slug),
    uniqueIndex('studios_owner_unique').on(t.ownerId),
  ],
);

export const packages = sqliteTable(
  'packages',
  {
    id: id(),
    studioId: text('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    price: integer('price').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    maxPeople: integer('max_people').notNull().default(4),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    sort: integer('sort').notNull().default(0),
    createdAt: ts('created_at').notNull().default(NOW_MS),
  },
  (t) => [index('packages_studio_idx').on(t.studioId)],
);

export const photoSessions = sqliteTable(
  'photo_sessions',
  {
    id: id(),
    studioId: text('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    packageId: text('package_id').references(() => packages.id, { onDelete: 'set null' }),
    /** Public gallery code, also the booking reference. */
    code: text('code').notNull(),
    customerName: text('customer_name').notNull(),
    customerWhatsapp: text('customer_whatsapp'),
    people: integer('people').notNull().default(1),
    status: text('status', {
      enum: ['booked', 'shooting', 'delivered', 'expired', 'cancelled'],
    }).notNull(),
    source: text('source', { enum: ['walkin', 'booking'] }).notNull(),
    /** Booked slot start. Null for a walk-in. */
    startsAt: ts('starts_at'),
    /** PBKDF2 hash of the optional gallery PIN. */
    pinHash: text('pin_hash'),
    notes: text('notes'),
    deliveredAt: ts('delivered_at'),
    expiresAt: ts('expires_at'),
    photoCount: integer('photo_count').notNull().default(0),
    bytes: integer('bytes').notNull().default(0),
    viewCount: integer('view_count').notNull().default(0),
    downloadCount: integer('download_count').notNull().default(0),
    createdAt: ts('created_at').notNull().default(NOW_MS),
    updatedAt: ts('updated_at').notNull().default(NOW_MS),
  },
  (t) => [
    uniqueIndex('photo_sessions_code_unique').on(t.code),
    index('photo_sessions_studio_created_idx').on(t.studioId, t.createdAt),
    index('photo_sessions_studio_starts_idx').on(t.studioId, t.startsAt),
    index('photo_sessions_expiry_idx').on(t.status, t.expiresAt),
  ],
);

export const photos = sqliteTable(
  'photos',
  {
    id: id(),
    sessionId: text('session_id')
      .notNull()
      .references(() => photoSessions.id, { onDelete: 'cascade' }),
    studioId: text('studio_id').notNull(),
    filename: text('filename').notNull(),
    contentType: text('content_type').notNull(),
    thumbType: text('thumb_type').notNull(),
    bytes: integer('bytes').notNull(),
    thumbBytes: integer('thumb_bytes').notNull(),
    width: integer('width'),
    height: integer('height'),
    createdAt: ts('created_at').notNull().default(NOW_MS),
  },
  (t) => [index('photos_session_idx').on(t.sessionId, t.createdAt)],
);

/** Daily counters for the dashboard, one row per studio per WIB day. */
export const dailyStats = sqliteTable(
  'daily_stats',
  {
    studioId: text('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    sessions: integer('sessions').notNull().default(0),
    photos: integer('photos').notNull().default(0),
    views: integer('views').notNull().default(0),
    downloads: integer('downloads').notNull().default(0),
  },
  (t) => [uniqueIndex('daily_stats_studio_date').on(t.studioId, t.date)],
);

export const payments = sqliteTable(
  'payments',
  {
    orderId: text('order_id').primaryKey(),
    studioId: text('studio_id')
      .notNull()
      .references(() => studios.id, { onDelete: 'cascade' }),
    plan: text('plan', { enum: ['starter', 'studio', 'cabang'] }).notNull(),
    cycle: text('cycle', { enum: ['monthly', 'yearly'] }).notNull(),
    amount: integer('amount').notNull(),
    status: text('status', { enum: ['pending', 'paid', 'failed', 'expired'] })
      .notNull()
      .default('pending'),
    provider: text('provider').notNull().default('midtrans'),
    paymentType: text('payment_type'),
    transactionId: text('transaction_id'),
    createdAt: ts('created_at').notNull().default(NOW_MS),
    paidAt: ts('paid_at'),
  },
  (t) => [index('payments_studio_idx').on(t.studioId, t.createdAt)],
);
