/**
 * Better Auth's React client, on the page's own origin: the Worker serves the
 * app and /api/auth/* together, and the dev server proxies /api to it.
 */
import { createAuthClient } from 'better-auth/react';

const authClient = createAuthClient({ baseURL: window.location.origin });

export const { signIn, signUp, signOut, useSession } = authClient;

/**
 * Only same-origin paths are honoured, so a crafted link cannot send someone
 * off-site after signing in. Browsers read `/\host` like `//host`, so both
 * are refused.
 */
export function safeNext(raw: string | null, fallback = '/studio'): string {
  return raw && /^\/(?![/\\])/.test(raw) ? raw : fallback;
}

/** Indonesian copy for the auth errors people actually hit. */
export function authErrorMessage(
  error: { code?: string; status?: number; message?: string } | null,
): string {
  const code = error?.code ?? '';
  if (
    code === 'INVALID_EMAIL_OR_PASSWORD' ||
    code === 'INVALID_PASSWORD' ||
    code === 'USER_NOT_FOUND'
  )
    return 'Email atau kata sandi salah. Coba cek lagi ya.';
  if (code === 'USER_ALREADY_EXISTS' || code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
    return 'Email ini sudah terdaftar. Silakan masuk.';
  if (code === 'PASSWORD_TOO_SHORT') return 'Kata sandi minimal 8 karakter.';
  if (code === 'INVALID_EMAIL') return 'Format email belum benar.';
  if (error?.status === 429) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  if (error?.status === 0 || !error?.status)
    return 'Tidak bisa terhubung. Cek koneksi internet kamu.';
  return 'Ada yang tidak beres di server. Coba lagi sebentar lagi.';
}
