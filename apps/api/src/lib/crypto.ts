/**
 * Small Web Crypto helpers: gallery PIN hashes, signed photo tokens, the
 * Midtrans signature, and gallery codes.
 */
import { CODE_ALPHABET, CODE_LENGTH } from '@selfroll/shared';

const enc = new TextEncoder();

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * A gallery code from the look-alike-free alphabet. Rejection sampling keeps
 * every character equally likely.
 */
export function randomCode(length = CODE_LENGTH): string {
  const size = CODE_ALPHABET.length;
  const limit = 256 - (256 % size);
  let out = '';
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (b < limit && out.length < length) out += CODE_ALPHABET[b % size];
    }
  }
  return out;
}

export async function sha512Hex(input: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-512', enc.encode(input)));
}

export async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}

/**
 * The token on a gallery's photo URLs. It binds the gallery code and the PIN
 * hash, so changing or removing the PIN invalidates links already handed out.
 */
export async function galleryToken(secret: string, code: string, pinHash: string | null) {
  return (await hmac(secret, `gallery:${code}:${pinHash ?? ''}`)).slice(0, 22);
}

const PIN_ITERATIONS = 100_000;

export async function hashPin(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(pin, salt);
  return ['pbkdf2', PIN_ITERATIONS, b64url(salt), b64url(bits)].join('$');
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [scheme, iterations, saltB64, hashB64] = stored.split('$');
  if (scheme !== 'pbkdf2' || !saltB64 || !hashB64 || Number(iterations) !== PIN_ITERATIONS) {
    return false;
  }
  return timingSafeEqual(b64url(await derive(pin, fromB64url(saltB64))), hashB64);
}

async function derive(pin: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PIN_ITERATIONS },
    key,
    256,
  );
}
