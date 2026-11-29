import { CODE_PATTERN } from '@selfroll/shared';
import { describe, expect, it } from 'vitest';
import { galleryToken, hashPin, randomCode, sha512Hex, verifyPin } from '../src/lib/crypto';

describe('gallery codes', () => {
  it('uses only the look-alike-free alphabet', () => {
    for (let i = 0; i < 200; i += 1) expect(randomCode()).toMatch(CODE_PATTERN);
  });
});

describe('PIN hashes', () => {
  it('verifies the right PIN and rejects others', async () => {
    const stored = await hashPin('2468');
    expect(await verifyPin('2468', stored)).toBe(true);
    expect(await verifyPin('2469', stored)).toBe(false);
    expect(await verifyPin('2468', 'garbage')).toBe(false);
  });
});

describe('gallery tokens', () => {
  it('change when the PIN changes', async () => {
    const a = await galleryToken('secret', 'abcdefgh', null);
    const b = await galleryToken('secret', 'abcdefgh', 'pbkdf2$1$x$y');
    expect(a).not.toBe(b);
    expect(a).toHaveLength(22);
  });
});

describe('sha512Hex', () => {
  it('matches a known digest', async () => {
    expect((await sha512Hex('abc')).slice(0, 16)).toBe('ddaf35a193617aba');
  });
});
