/**
 * Better Auth's React client, on the page's own origin: the Worker serves the
 * app and /api/auth/* together, and the dev server proxies /api to it.
 */
import { createAuthClient } from 'better-auth/react';

const authClient = createAuthClient({ baseURL: window.location.origin });

export const { signIn, signUp, signOut, useSession, requestPasswordReset, resetPassword } =
  authClient;

/**
 * Only same-origin paths are honoured, so a crafted link cannot send someone
 * off-site after signing in. Browsers read `/\host` like `//host`, so both
 * are refused.
 */
export function safeNext(raw: string | null, fallback = '/studio'): string {
  return raw && /^\/(?![/\\])/.test(raw) ? raw : fallback;
}

/** Plain copy for the auth errors people actually hit. */
export function authErrorMessage(
  error: { code?: string; status?: number; message?: string } | null,
): string {
  const code = error?.code ?? '';
  if (
    code === 'INVALID_EMAIL_OR_PASSWORD' ||
    code === 'INVALID_PASSWORD' ||
    code === 'USER_NOT_FOUND'
  )
    return 'That email and password do not match.';
  if (code === 'USER_ALREADY_EXISTS' || code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
    return 'This email already has an account. Log in instead.';
  if (code === 'PASSWORD_TOO_SHORT') return 'Use at least 8 characters for your password.';
  if (code === 'INVALID_EMAIL') return 'That email address does not look right.';
  if (code === 'INVALID_TOKEN') return 'This reset link has expired. Ask for a new one.';
  if (error?.status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (error?.status === 0 || !error?.status)
    return 'Could not connect. Check your internet connection.';
  return 'Our server hit a problem. Please try again shortly.';
}
