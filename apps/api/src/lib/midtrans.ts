/**
 * Midtrans Snap over `fetch`. Sandbox unless MIDTRANS_IS_PRODUCTION is
 * "true". Every HTTP notification is verified by its signature and then
 * re-checked against the status API before a plan is extended.
 */
import type { Bindings } from '../types';
import { sha512Hex, timingSafeEqual } from './crypto';

const live = (env: Bindings) => String(env.MIDTRANS_IS_PRODUCTION) === 'true';
const snapBase = (env: Bindings) =>
  live(env) ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
const coreBase = (env: Bindings) =>
  live(env) ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';

export const midtransConfigured = (env: Bindings) => Boolean(env.MIDTRANS_SERVER_KEY);

async function call<T>(env: Bindings, url: string, method: 'GET' | 'POST', body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Basic ${btoa(`${env.MIDTRANS_SERVER_KEY ?? ''}:`)}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => null)) as T | null;
  if (!res.ok || json === null) throw new Error(`midtrans_${res.status}`);
  return json;
}

export function createSnap(
  env: Bindings,
  input: {
    orderId: string;
    amount: number;
    itemName: string;
    finishUrl: string;
    customer: { name: string; email: string };
  },
) {
  return call<{ token: string; redirect_url: string }>(
    env,
    `${snapBase(env)}/snap/v1/transactions`,
    'POST',
    {
      transaction_details: { order_id: input.orderId, gross_amount: input.amount },
      item_details: [
        { id: input.orderId, price: input.amount, quantity: 1, name: input.itemName.slice(0, 50) },
      ],
      customer_details: {
        first_name: input.customer.name.slice(0, 40),
        email: input.customer.email,
      },
      callbacks: { finish: input.finishUrl },
      expiry: { unit: 'hours', duration: 24 },
      credit_card: { secure: true },
    },
  );
}

export type MidtransTransaction = {
  order_id: string;
  status_code?: string;
  gross_amount?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
  signature_key?: string;
};

export async function getStatus(env: Bindings, orderId: string) {
  return call<MidtransTransaction>(
    env,
    `${coreBase(env)}/v2/${encodeURIComponent(orderId)}/status`,
    'GET',
  );
}

/** signature_key = SHA512(order_id + status_code + gross_amount + server_key) */
export async function verifySignature(env: Bindings, n: MidtransTransaction): Promise<boolean> {
  if (!env.MIDTRANS_SERVER_KEY || !n.signature_key || !n.status_code || !n.gross_amount) {
    return false;
  }
  const expected = await sha512Hex(
    `${n.order_id}${n.status_code}${n.gross_amount}${env.MIDTRANS_SERVER_KEY}`,
  );
  return timingSafeEqual(expected, n.signature_key);
}

/** What a Midtrans transaction means for a Selfroll payment. */
export function outcome(t: MidtransTransaction): 'paid' | 'pending' | 'failed' | 'expired' {
  const status = t.transaction_status;
  if (status === 'settlement') return 'paid';
  if (status === 'capture') return t.fraud_status === 'accept' ? 'paid' : 'pending';
  if (status === 'pending') return 'pending';
  if (status === 'expire') return 'expired';
  return 'failed';
}
