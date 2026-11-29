/** Small formatting helpers the shared package does not carry. Dates are on the Jakarta clock. */
import { DAY_MS, PLANS, WIB_OFFSET_MS, wibDayStart, type PlanId } from '@selfroll/shared';
import { isApiError } from './api';

const TZ = 'Asia/Jakarta';

/** `Saturday, 29 November 2026`. */
export function longDate(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TZ,
  }).format(ms);
}

/** `29 Nov`, for lists where the year is obvious. */
export function dayMonth(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: TZ }).format(
    ms,
  );
}

/** `Sat`, `Sun`. */
export function weekdayShort(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: TZ }).format(ms);
}

/** Noon WIB of a `YYYY-MM-DD` day, safe to format in any field. */
export function wibNoon(date: string): number {
  return wibDayStart(date) + 12 * 60 * 60 * 1000;
}

/** The hour on the WIB clock. */
export function wibHour(ms: number): number {
  return new Date(ms + WIB_OFFSET_MS).getUTCHours();
}

export function greeting(now = Date.now()): string {
  const h = wibHour(now);
  if (h < 11) return 'Good morning';
  if (h < 15) return 'Good afternoon';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** `1,250,000`. */
export function thousands(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function plural(n: number, word: string): string {
  return `${n.toLocaleString('en-US')} ${word}`;
}

export type PlanState = {
  plan: PlanId;
  name: string;
  kind: 'trial' | 'active' | 'expired';
  expiresAt: number;
  daysLeft: number;
};

export function planState(plan: PlanId, expiresAt: number, now = Date.now()): PlanState {
  const daysLeft = Math.max(0, Math.ceil((expiresAt - now) / DAY_MS));
  const kind = expiresAt <= now ? 'expired' : plan === 'trial' ? 'trial' : 'active';
  return { plan, name: PLANS[plan].name, kind, expiresAt, daysLeft };
}

/** One line for whatever went wrong talking to the API. */
export function errorText(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!isApiError(error)) return fallback;
  switch (error.code) {
    case 'network':
      return 'You seem to be offline. Check your connection and try again.';
    case 'unauthorized':
      return 'You have been signed out. Please log in again.';
    case 'plan_expired':
      return 'Your plan has ended. Renew it to keep going.';
    case 'session_limit':
      return 'You have used every session in your plan this month.';
    case 'storage_full':
      return 'Storage is full. Delete old galleries or upgrade your plan.';
    case 'slug_taken':
      return 'Another studio already uses this address.';
    case 'not_found':
      return 'We could not find that. It may have been deleted.';
    case 'payments_unavailable':
      return 'Payments are unavailable right now. Please try again later.';
    case 'no_photos':
      return 'Upload some photos before you send the gallery.';
    case 'has_photos':
      return 'A session with photos cannot be cancelled. Delete it instead.';
    case 'status_invalid':
      return 'This session changed in the meantime. Reload the page.';
    case 'hours_invalid':
      return 'Closing time must be after opening time.';
    case 'too_many_packages':
      return 'A studio can have up to 30 packages.';
    case 'package_not_found':
      return 'That package no longer exists. Pick another one.';
    case 'rate_limited':
      return 'Too many attempts. Wait a moment and try again.';
    case 'whatsapp_invalid':
      return 'That WhatsApp number does not look right. Example: 0812 3456 7890.';
    case 'pin_invalid':
      return 'The PIN must be 4 to 6 digits.';
    case 'slug_invalid':
      return 'Use only lowercase letters, numbers and hyphens.';
    case 'slug_reserved':
      return 'This address is not available. Try another one.';
    case 'slot_full':
      return 'That time just filled up. Please pick another.';
    case 'slot_invalid':
      return 'That time is no longer available. Please pick another.';
    case 'too_many_people':
      return 'That is more people than this package allows.';
    case 'booking_disabled':
      return 'This studio is not taking online bookings right now.';
    case 'invalid_input':
      return 'Some details need another look.';
    default:
      if (error.status === 429) return 'Too many requests. Wait a moment and try again.';
      if (error.status >= 500) return 'Our server hit a problem. Please try again shortly.';
      return fallback;
  }
}

/** Copy to the clipboard, falling back to a hidden field on old browsers. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}
