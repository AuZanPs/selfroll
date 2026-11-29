import { validate } from '../lib/validate';
import {
  cycleMonths,
  DAY_MS,
  PAID_PLANS,
  PLANS,
  planPrice,
  type CheckoutResult,
  type Payment,
} from '@selfroll/shared';
import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { schema, type Db } from '../db';
import { fail, ms, msRequired, ok } from '../lib/http';
import { loadUser, requireStudio, requireUser } from '../lib/middleware';
import {
  createSnap,
  getStatus,
  midtransConfigured,
  outcome,
  verifySignature,
  type MidtransTransaction,
} from '../lib/midtrans';
import type { AppEnv, Bindings } from '../types';

type PaymentRow = typeof schema.payments.$inferSelect;

const toPayment = (p: PaymentRow): Payment => ({
  orderId: p.orderId,
  plan: p.plan,
  cycle: p.cycle,
  amount: p.amount,
  status: p.status,
  createdAt: msRequired(p.createdAt),
  paidAt: ms(p.paidAt),
});

/** A month is 30 days here, so renewals never depend on calendar length. */
const MONTH_MS = 30 * DAY_MS;

/**
 * Apply a Midtrans transaction to its payment. Idempotent: a payment that is
 * already paid never extends the plan twice, whatever arrives later.
 */
export async function applyTransaction(db: Db, t: MidtransTransaction): Promise<PaymentRow | null> {
  const [payment] = await db
    .select()
    .from(schema.payments)
    .where(eq(schema.payments.orderId, t.order_id))
    .limit(1);
  if (!payment) return null;
  if (payment.status === 'paid') return payment;
  if (t.gross_amount && Math.round(Number(t.gross_amount)) !== payment.amount) {
    throw new Error('amount_mismatch');
  }
  const result = outcome(t);
  if (result === 'pending') return payment;
  if (result !== 'paid') {
    const [row] = await db
      .update(schema.payments)
      .set({ status: result, paymentType: t.payment_type ?? null })
      .where(
        and(eq(schema.payments.orderId, payment.orderId), eq(schema.payments.status, 'pending')),
      )
      .returning();
    return row ?? payment;
  }

  const now = Date.now();
  // Mark paid only from pending, so two notifications cannot both extend.
  const [marked] = await db
    .update(schema.payments)
    .set({
      status: 'paid',
      paidAt: new Date(now),
      paymentType: t.payment_type ?? null,
      transactionId: t.transaction_id ?? null,
    })
    .where(and(eq(schema.payments.orderId, payment.orderId), eq(schema.payments.status, 'pending')))
    .returning();
  if (!marked) return payment;

  const [studio] = await db
    .select()
    .from(schema.studios)
    .where(eq(schema.studios.id, payment.studioId))
    .limit(1);
  if (studio) {
    // Same plan: add time to what is left. A new plan starts today, and any
    // time left on a paid plan carries over; trial days do not.
    const left = Math.max(0, studio.planExpiresAt.getTime() - now);
    const carry = studio.plan === 'trial' ? 0 : left;
    const base = now + carry;
    await db
      .update(schema.studios)
      .set({
        plan: payment.plan,
        planExpiresAt: new Date(base + cycleMonths(payment.cycle) * MONTH_MS),
        updatedAt: new Date(now),
      })
      .where(eq(schema.studios.id, studio.id));
  }
  return marked;
}

async function refresh(env: Bindings, db: Db, payment: PaymentRow): Promise<PaymentRow> {
  if (payment.status !== 'pending' || !midtransConfigured(env)) return payment;
  const status = await getStatus(env, payment.orderId).catch(() => null);
  if (!status || status.status_code === '404') return payment;
  return (await applyTransaction(db, status)) ?? payment;
}

const checkoutInput = z.object({
  plan: z
    .enum(PAID_PLANS as [string, ...string[]])
    .transform((p) => p as (typeof PAID_PLANS)[number]),
  cycle: z.enum(['monthly', 'yearly']),
});

const billing = new Hono<AppEnv>();

billing.post(
  '/checkout',
  loadUser,
  requireUser,
  requireStudio,
  validate('json', checkoutInput),
  async (c) => {
    if (!midtransConfigured(c.env)) return fail(503, 'payments_unavailable');
    const studio = c.var.studio!;
    const user = c.var.user!;
    const { plan, cycle } = c.req.valid('json');
    const amount = planPrice(plan, cycle);
    const orderId = `SFR-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomUUID()
      .slice(0, 6)
      .toUpperCase()}`;
    await c.var.db
      .insert(schema.payments)
      .values({ orderId, studioId: studio.id, plan, cycle, amount });
    const snap = await createSnap(c.env, {
      orderId,
      amount,
      itemName: `Selfroll ${PLANS[plan].name} ${cycle === 'yearly' ? '12 months' : '1 month'}`,
      finishUrl: `${c.env.PUBLIC_URL}/studio/billing?order=${encodeURIComponent(orderId)}`,
      customer: { name: user.name, email: user.email },
    }).catch(async (err) => {
      await c.var.db
        .update(schema.payments)
        .set({ status: 'failed' })
        .where(eq(schema.payments.orderId, orderId));
      throw err;
    });
    return c.json<CheckoutResult>({ orderId, redirectUrl: snap.redirect_url, token: snap.token });
  },
);

billing.get('/payments', loadUser, requireUser, requireStudio, async (c) => {
  const rows = await c.var.db
    .select()
    .from(schema.payments)
    .where(eq(schema.payments.studioId, c.var.studio!.id))
    .orderBy(desc(schema.payments.createdAt))
    .limit(50);
  return c.json({ payments: rows.map(toPayment) });
});

billing.get('/orders/:id', loadUser, requireUser, requireStudio, async (c) => {
  const [row] = await c.var.db
    .select()
    .from(schema.payments)
    .where(
      and(
        eq(schema.payments.orderId, c.req.param('id')),
        eq(schema.payments.studioId, c.var.studio!.id),
      ),
    )
    .limit(1);
  if (!row) return fail(404, 'not_found');
  return c.json(toPayment(await refresh(c.env, c.var.db, row)));
});

/**
 * Midtrans HTTP notification. The body is trusted only after its signature
 * checks out, and the outcome is then read back from the status API, so a
 * replayed or forged body cannot extend a plan.
 */
billing.post('/midtrans/notify', async (c) => {
  const body = (await c.req.json().catch(() => null)) as MidtransTransaction | null;
  if (!body?.order_id) return fail(400, 'invalid_body');
  if (!(await verifySignature(c.env, body))) return fail(401, 'invalid_signature');
  const confirmed = await getStatus(c.env, body.order_id);
  await applyTransaction(c.var.db, confirmed);
  return ok(c);
});

export default billing;
