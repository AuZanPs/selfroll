import { describe, expect, it } from 'vitest';
import { sha512Hex } from '../src/lib/crypto';
import { outcome, verifySignature } from '../src/lib/midtrans';
import type { Bindings } from '../src/types';

const env = { MIDTRANS_SERVER_KEY: 'SB-Mid-server-test' } as Bindings;

describe('Midtrans notifications', () => {
  it('accepts only a correctly signed body', async () => {
    const body = { order_id: 'SFR-1', status_code: '200', gross_amount: '149000.00' };
    const signature_key = await sha512Hex(`SFR-1200149000.00${env.MIDTRANS_SERVER_KEY}`);
    expect(await verifySignature(env, { ...body, signature_key })).toBe(true);
    expect(await verifySignature(env, { ...body, gross_amount: '1.00', signature_key })).toBe(
      false,
    );
    expect(await verifySignature(env, body)).toBe(false);
  });

  it('maps transaction states to payment outcomes', () => {
    expect(outcome({ order_id: 'x', transaction_status: 'settlement' })).toBe('paid');
    expect(outcome({ order_id: 'x', transaction_status: 'capture', fraud_status: 'accept' })).toBe(
      'paid',
    );
    expect(
      outcome({ order_id: 'x', transaction_status: 'capture', fraud_status: 'challenge' }),
    ).toBe('pending');
    expect(outcome({ order_id: 'x', transaction_status: 'pending' })).toBe('pending');
    expect(outcome({ order_id: 'x', transaction_status: 'expire' })).toBe('expired');
    expect(outcome({ order_id: 'x', transaction_status: 'deny' })).toBe('failed');
  });
});
